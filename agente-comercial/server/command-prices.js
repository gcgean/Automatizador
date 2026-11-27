// Tabela oficial de preços da Command, publicada em https://commandweb.net/precos.txt.
// O arquivo é gerado do cadastro dos planos; a HELENA só informa valores que vieram dele.
// Sem leitura válida nas últimas 24h, ela volta a não informar valores.
const REFRESH_MS=30*60000,STALE_MS=24*3600000;
const money='R\\$ ?[\\d.]+,\\d{2}';
const PLAN=new RegExp('^• \\*(.+?)\\*: ('+money+')/mês[^\\n]*\\n\\s*Anual: ('+money+') de uma vez \\(('+money+')/mês([^)]*)\\)[^\\n]*(?:\\n\\s*Limites: ([^\\n]+))?','gm');

// Pagamentos no balcão dos produtos com caixa (condições comerciais confirmadas pelo dono em 27/11/2026;
// a tabela oficial ainda dizia "PIX e maquininha integrados" como incluso em todos os planos).
// No anual, a primeira integração de cada tipo é grátis; as demais pagam o valor normal do adicional.
export const PAYMENT_OPTIONS=[
 {name:'Integração com PIX',monthly:'R$ 19,90/mês',annual:'1ª grátis; demais R$ 19,90/mês'},
 {name:'Integração com maquininha',monthly:'R$ 35,90/mês',annual:'1ª grátis; demais R$ 35,90/mês'},
 {name:'TEF',monthly:'R$ 99,90/mês',annual:'R$ 89,90/mês'}];
const EXTRA_COSTS_LINE='Migração de dados do sistema anterior é cobrada à parte. Implantação assistida presencial é cobrada à parte.';
const PIX_LINE='Integração com PIX (opcional): R$ 19,90/mês no plano mensal; no plano anual, a primeira é grátis e as demais R$ 19,90/mês.';
const PAYMENTS_LINE='Pagamentos no balcão (opcionais, cada integração por mês): integração com PIX R$ 19,90 e com maquininha R$ 35,90 no plano mensal; no plano anual, a primeira integração de cada tipo é grátis e as demais pagam o valor normal (PIX R$ 19,90, maquininha R$ 35,90). TEF R$ 99,90/mês no mensal ou R$ 89,90/mês no anual.';
export function parsePrices(text){
 // O assistente de IA é ilimitado em todos os planos (confirmado pelo dono em 27/11/2026); a tabela ainda mostra cota de mensagens.
 const s=String(text||'').replace(/\r\n/g,'\n').replace(/assistente de IA:\s*[0-9.]+\s*mensagens\/mês/gi,'assistente de IA ilimitado');
 if(!s.startsWith('Preços e links de cadastro'))throw new Error('Formato da tabela de preços não reconhecido.');
 const sections={};
 for(const block of s.split(/\n-{4,}\n/).slice(1)){
  const page=block.match(/^Página: https:\/\/commandweb\.net\/([a-z0-9-]+)\s*$/m);if(!page)continue;
  const title=(block.match(/^\*(.+?)\*\s*$/m)||[])[1]||page[1];
  const plans=[...block.matchAll(PLAN)].map(m=>({name:m[1].trim(),monthly:m[2],annualTotal:m[3],annualMonthly:m[4],saving:(m[5].match(/\d+% a menos/)||[''])[0],limits:(m[6]||'').trim()}));
  if(!plans.length)continue;
  // Os links de cadastro ficam fora: a HELENA envia a página pela ferramenta, que registra a origem.
  const details=block.split('\n').filter(l=>!/^\s*Assinar (mensal|anual):/.test(l)).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  // Produtos com caixa: PIX, maquininha e TEF. Sem caixa, mas com PIX na lista: só a integração PIX.
  const payments=/\d+ caixas?\b/.test(block)?'caixa':/PIX integrado/.test(block)?'pix':'';
  const included=details.replace(/;\s*PIX e maquininha integrados|PIX e maquininha integrados;\s*|;\s*PIX integrado( com QR Code)?|PIX integrado( com QR Code)?;\s*/g,'');
  sections[page[1]]={slug:page[1],title,plans,payments,details:(payments?included+'\n'+(payments==='caixa'?PAYMENTS_LINE:PIX_LINE):details)+'\n'+EXTRA_COSTS_LINE};
 }
 if(Object.keys(sections).length<5)throw new Error('Tabela de preços incompleta.');
 return sections;
}

export const slugOf=url=>{try{const u=new URL(url);return u.hostname==='commandweb.net'?u.pathname.replace(/^\/|\/$/g,''):'';}catch{return '';}};
const stamp=d=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(d);

export class CommandPrices{
 constructor(pool,{url='',fetchImpl=fetch,now=()=>new Date(),log=console}={}){this.url=url;this.pool=pool;this.fetch=fetchImpl;this.now=now;this.log=log;this.sections=null;this.fetchedAt=null;this.checkedAt=0;this.pending=null;}
 async init(){
  await this.pool.query('CREATE TABLE IF NOT EXISTS command_price_feed(id text PRIMARY KEY,body text NOT NULL,fetched_at timestamptz NOT NULL)');
  const row=(await this.pool.query("SELECT body,fetched_at FROM command_price_feed WHERE id='commandweb'")).rows[0];
  if(row)try{this.sections=parsePrices(row.body);this.fetchedAt=new Date(row.fetched_at);}catch{}
  // Sem esperar o site: a cópia gravada atende enquanto a leitura nova não chega.
  this.refresh();
 }
 async refresh(){
  if(!this.url)return;
  if(this.pending)return this.pending;
  this.checkedAt=this.now().getTime();
  this.pending=(async()=>{
   try{
    const r=await this.fetch(this.url,{signal:AbortSignal.timeout(10000),headers:{accept:'text/plain'}});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const body=await r.text(),sections=parsePrices(body),at=this.now();
    await this.pool.query("INSERT INTO command_price_feed(id,body,fetched_at) VALUES('commandweb',$1,$2) ON CONFLICT(id) DO UPDATE SET body=excluded.body,fetched_at=excluded.fetched_at",[body,at]);
    this.sections=sections;this.fetchedAt=at;
   }catch(e){this.log.error('[preços] Não foi possível atualizar a tabela oficial: '+e.message);}
   finally{this.pending=null;}
  })();
  return this.pending;
 }
 // Atualiza em segundo plano; a resposta ao cliente não espera o site.
 current(){
  if(this.now().getTime()-this.checkedAt>REFRESH_MS)this.refresh();
  const fresh=!!this.sections&&this.now().getTime()-this.fetchedAt.getTime()<STALE_MS;
  return fresh?{sections:this.sections,fetchedAt:this.fetchedAt}:null;
 }
 instructions(products){
  const linked=products.filter(p=>p.enabled!==false).map(p=>[p,slugOf(p.salesUrl)]).filter(([,s])=>s);
  if(!linked.length)return '';
  const cur=this.current();
  if(!cur)return '\nPREÇOS COMMAND: a tabela oficial não pôde ser atualizada agora. Não informe valores de plano; diga que a página mostra os planos atuais, envie-a com obter_link_produto e, se o cliente insistir, ofereça confirmar com a equipe.\n';
  const lines=linked.map(([p,s])=>{const sec=cur.sections[s];if(!sec)return null;return '- '+p.id+': '+sec.plans.map(x=>x.name+' '+x.monthly+'/mês ou '+x.annualMonthly+'/mês no anual').join('; ');}).filter(Boolean);
  return '\nTABELA OFICIAL DE PREÇOS COMMAND (fonte commandweb.net/precos.txt, lida em '+stamp(cur.fetchedAt)+'). Esta tabela é a fonte atual e substitui qualquer orientação anterior de que planos, preços ou teste grátis das páginas Command dependem de confirmação comercial. Quando o cliente perguntar preço, ou quando o valor ajudar a decidir, informe o plano de entrada da página certa e a opção anual; depois diga o que muda nos outros planos se fizer sentido. Use consultar_precos para limites, o que cada plano inclui, adicionais e implantação. Não ofereça desconto, condição ou recurso fora desta tabela e da página; não use preços de atendimentos antigos. Todos os planos destas páginas têm 7 dias grátis; o mensal é sem fidelidade e o anual é cobrado de uma vez, com certificado digital A1 grátis. Contadores seguem a oferta própria do roteiro; supermercado segue as condições do catálogo. Em texto para o cliente, escreva os valores como na tabela (R$ 99,90).\n'+lines.join('\n')+'\n';
 }
 details(products,productId){
  const p=products.find(x=>x.id===productId&&x.enabled!==false);if(!p)return 'Produto não encontrado no catálogo desta conexão. Use um id do catálogo.';
  const s=slugOf(p.salesUrl);if(!s)return 'Este produto não tem tabela de preços publicada. Não informe valores; ofereça confirmar com a equipe.';
  const cur=this.current();if(!cur)return 'Tabela oficial indisponível no momento. Não informe valores; envie a página, que mostra os planos atuais.';
  const sec=cur.sections[s];if(!sec)return 'A página '+p.name+' não tem preços na tabela oficial. Use as condições do catálogo e não invente valores.';
  return 'Tabela oficial (lida em '+stamp(cur.fetchedAt)+'), página https://commandweb.net/'+s+':\n'+sec.details;
 }
}

export const PRICES_TOOL={name:'consultar_precos',description:'Consulta a tabela oficial de preços de um produto do catálogo Command: planos, valores mensal e anual, limites, o que inclui, adicionais e implantação. Use quando o cliente perguntar por limites, diferenças entre planos, adicionais ou implantação. Os preços de entrada já estão nas instruções.',strict:true,input_schema:{type:'object',additionalProperties:false,required:['produto'],properties:{produto:{type:'string',description:'Identificador do produto no catálogo atual (ex.: oficina, nfe, loja-de-celulares).'}}}};
