// Catálogo de preços para os vendedores: a mesma tabela oficial que a HELENA usa
// (commandweb.net/precos.txt), organizada por página, com links da página e do quiz.
import {OFFICIAL_COMMAND_PAGES} from './official-commercial-pages.js';
import {slugOf,PAYMENT_OPTIONS} from './command-prices.js';
import {QUIZ_SEGMENTS,QUIZ_BLOCKED,CONTADOR_PACKS} from './quiz-segments.js';

export const CATALOG_GROUPS=[
 {id:'segmentos',label:'Segmentos',ids:['loja-de-celulares','loja-de-informatica','oficina','petshop','otica','material-de-construcao','loja-de-moveis','deposito-de-bebidas','agropecuaria','papelaria','loja-de-utilidades','perfumaria','distribuidora','prestacao-de-servicos','energia-solar','produtor-rural','loja-de-roupas','mercadinho','autopecas','industria']},
 {id:'notas',label:'Notas fiscais',ids:['nfe','nfse','nfce','cte','mdfe']},
 {id:'gestao',label:'Gestão',ids:['erp','pdv','estoque','financeiro']},
 {id:'especiais',label:'Contador e supermercado',ids:['contador','supermercado']},
];

const toNumber=text=>{const m=/R\$ ?([\d.]+,\d{2})/.exec(text||'');return m?Number(m[1].replace(/\./g,'').replace(',','.')):NaN;};
const brl=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}).replace(/ /g,' ');
// Economia no anual em reais: 12 mensalidades menos o valor do anual à vista.
export function annualSaving(plan){const m=toNumber(plan?.monthly),t=toNumber(plan?.annualTotal);if(!(m>0&&t>0)||m*12-t<0.5)return '';return brl(Math.round((m*12-t)*100)/100);}
const price=text=>{const m=/R\$ ?[\d.]+,\d{2}/.exec(text||'');return m?m[0].replace('R$','R$ ').replace('  ',' '):'';};

// Lê da seção o que não é plano: título e chamada, o que todos incluem, adicionais e observações.
export function describeSection(section){
 const lines=String(section?.details||'').split('\n').map(l=>l.trim());
 const [title,tagline]=String(section?.title||'').split(/\s+—\s+/);
 const included=(lines.find(l=>l.startsWith('Todos os planos incluem:'))||'').replace('Todos os planos incluem:','').trim().replace(/\.$/,'').split(/;\s*/).filter(Boolean);
 const addonsLine=lines.find(l=>/^Adicionais\b/.test(l))||'';
 const addons=addonsLine.replace(/^Adicionais[^:]*:/,'').trim().replace(/\.$/,'').split(/;\s*/).filter(Boolean).map(a=>{const p=price(a);return {name:a.replace(/\s*R\$ ?[\d.]+,\d{2}.*$/,'').trim(),price:p};}).filter(a=>a.name);
 const start=lines.indexOf(addonsLine);
 const notes=(start>=0?lines.slice(start+1):lines.filter(l=>/implanta|fidelidade|grátis em todos/i.test(l))).filter(l=>l&&!l.startsWith('•')&&!l.startsWith('Página:')&&!l.startsWith('Pagamentos no balcão')&&!l.startsWith('Integração com PIX')).flatMap(l=>l.split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚ])/)).filter(Boolean);
 return {title:title||'',tagline:tagline||'',included,addons,notes};
}

export function priceCatalog(prices,publicUrl){
 const cur=prices.current();
 const quiz=id=>QUIZ_SEGMENTS[id]?publicUrl.replace(/\/$/,'')+'/quiz/'+id:'';
 const items=[];
 for(const group of CATALOG_GROUPS)for(const id of group.ids){
  const page=OFFICIAL_COMMAND_PAGES[id];if(!page)continue;
  const base={id,group:group.id,name:QUIZ_SEGMENTS[id]?.name||id,salesUrl:page.salesUrl,quizUrl:quiz(id),purpose:page.purpose};
  if(id==='contador'){items.push({...base,kind:'contador',tagline:'Notas de todos os clientes num lugar só, com uma conta para o escritório todo.',plans:CONTADOR_PACKS.packs.map(p=>({name:p.name,monthly:p.monthly,limits:p.detail})),extra:{name:CONTADOR_PACKS.avulso.name,price:CONTADOR_PACKS.avulso.monthly,detail:CONTADOR_PACKS.avulso.detail},included:CONTADOR_PACKS.included,addons:[],notes:['Cadastro grátis: o escritório só paga as notas ou o pacote.','Valores da página commandweb.net/contador, conferidos em '+CONTADOR_PACKS.checked+'.']});continue;}
  if(id==='supermercado'){items.push({...base,kind:'consultor',tagline:'CDS Top: sistema desktop com retaguarda, implantado com consultor.',plans:[{name:'CDS Top',monthly:'A partir de R$ 299,90',limits:'Projeto de implantação a partir de R$ 999,90.'}],included:[],addons:[],notes:['Sem teste nem cadastro pelo site: encaminhe para o consultor.']});continue;}
  const section=cur?.sections?.[slugOf(page.salesUrl)];
  if(!section){items.push({...base,kind:'plans',plans:[],included:[],addons:[],notes:[],missing:true});continue;}
  const d=describeSection(section);
  items.push({...base,kind:'plans',title:d.title,tagline:d.tagline,plans:section.plans.map(p=>({...p,annualSaving:annualSaving(p)})),payments:section.payments==='caixa'?PAYMENT_OPTIONS:section.payments==='pix'?PAYMENT_OPTIONS.filter(o=>/PIX/.test(o.name)):[],included:d.included,addons:d.addons,notes:d.notes});
 }
 return {fetchedAt:cur?.fetchedAt?.toISOString?.()||null,stale:!cur,groups:CATALOG_GROUPS.map(({id,label})=>({id,label})),items,
  unavailable:Object.values(QUIZ_BLOCKED).map(b=>({name:b.name,reason:b.reason})),generalQuiz:publicUrl.replace(/\/$/,'')+'/quiz'};
}
