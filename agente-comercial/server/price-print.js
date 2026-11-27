// Proposta e tabela de preços para imprimir ou salvar em PDF, no visual das páginas do commandweb.net
// (azul #0075fa, grafite #12171D, fontes Barlow). Os dados vêm do mesmo catálogo da aba Preços.
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ORIGIN='https://commandweb.net';
const SAFE_PATH=/^\/public\/[A-Za-z0-9/_.-]{1,200}\.(?:png|jpe?g|webp)$/;

// Logo e foto de capa de cada página, lidas da própria página (guardadas por 6 horas).
export class PagePictures{
 constructor(fetchImpl=fetch,{now=()=>Date.now()}={}){this.fetch=fetchImpl;this.now=now;this.cache=new Map();}
 async inline(url){
  try{
   const r=await this.fetch(url,{signal:AbortSignal.timeout(8000)});const type=(r.headers.get('content-type')||'').split(';')[0];
   if(!r.ok||!/^image\/(png|jpeg|webp)$/.test(type))return '';
   const bytes=Buffer.from(await r.arrayBuffer());return bytes.length<=2500000?'data:'+type+';base64,'+bytes.toString('base64'):'';
  }catch{return '';}
 }
 async get(salesUrl){
  if(!String(salesUrl||'').startsWith(ORIGIN+'/'))return {};
  const hit=this.cache.get(salesUrl);if(hit&&this.now()-hit.at<6*3600000)return hit.value;
  let value={};
  try{
   const r=await this.fetch(salesUrl,{signal:AbortSignal.timeout(6000),headers:{accept:'text/html'}});
   if(r.ok){
    const html=(await r.text()).slice(0,400000);
    const logo=/<img[^>]+src="([^"]+)"[^>]+alt="Command System"/.exec(html)?.[1]||/<img[^>]+alt="Command System"[^>]+src="([^"]+)"/.exec(html)?.[1];
    const cover=/src="(\/public\/[^"]+\/sales-page-images\/[a-f0-9]+\.jpe?g)"/.exec(html)?.[1];
    // O commandweb.net não deixa outro site exibir as imagens (CORP same-origin): vão embutidas no próprio PDF.
    value={logo:SAFE_PATH.test(logo||'')?await this.inline(ORIGIN+logo):'',cover:SAFE_PATH.test(cover||'')?await this.inline(ORIGIN+cover):''};
   }
  }catch{}
  this.cache.set(salesUrl,{at:this.now(),value});return value;
 }
}

const day=d=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'long',year:'numeric'}).format(d);
const limits=text=>String(text||'').replace(/\.$/,'').split(/;\s*|,\s+(?![^()]*\))/).filter(Boolean);
const perMonth=text=>/^A partir/.test(text||'')?'':'<small>/mês</small>';
const groupLabel=(catalog,id)=>catalog.groups.find(g=>g.id===id)?.label||'';

function planCards(item){
 // Destaque no anual (por mês); o mensal fica embaixo.
 const cards=item.plans.map(p=>`<article class="plan"><h3>${escape(p.name)}</h3>
  ${p.annualMonthly?`<p class="price">${escape(p.annualMonthly)}<small>/mês no anual</small></p>
  <p class="annual">${escape(p.annualTotal)} de uma vez<br>ou <strong>${escape(p.monthly)}/mês</strong> no plano mensal</p>
  <p class="cert">+ certificado digital A1 grátis no anual</p>`:`<p class="price">${escape(p.monthly)}${perMonth(p.monthly)}</p>`}
  ${p.annualSaving?`<p class="save">Economize <strong>${escape(p.annualSaving)}</strong> por ano</p>`:''}
  ${p.limits?`<ul>${limits(p.limits).map(l=>`<li>${escape(l)}</li>`).join('')}</ul>`:''}</article>`);
 if(item.extra)cards.push(`<article class="plan alt"><h3>${escape(item.extra.name)}</h3><p class="price small">${escape(item.extra.price)}</p><p class="annual">${escape(item.extra.detail)}</p></article>`);
 return cards.join('');
}

function productSheet(catalog,item,{pictures={},seller='',today}){
 const notes=(item.notes||[]).filter(n=>!/conferidos em|encaminhe/i.test(n));
 const trial=item.kind==='plans'?'7 dias grátis em todos os planos':item.kind==='contador'?'Cadastro grátis · pague só as notas ou o pacote':'Implantação com consultor';
 return `<section class="sheet">
 <header class="top">${pictures.logo?`<span class="brand"><img class="logo" src="${escape(pictures.logo)}" alt=""><b>Command System</b></span>`:'<strong class="wordmark">Command System</strong>'}<div><strong>Proposta comercial</strong><span>${escape(today)}</span></div></header>
 <div class="cover"${pictures.cover?` style="background-image:linear-gradient(100deg,rgba(18,23,29,.94) 0%,rgba(18,23,29,.82) 48%,rgba(18,23,29,.35) 100%),url('${escape(pictures.cover)}')"`:''}>
  <span class="eyebrow">${escape(groupLabel(catalog,item.group))} · ${escape(item.name)}</span>
  <h1>${escape(item.title||item.name)}</h1>${item.tagline?`<p>${escape(item.tagline)}</p>`:''}
  <span class="badge">${escape(trial)}</span>
 </div>
 <h2>${item.kind==='contador'?'Escolha o pacote':'Planos e valores'}</h2>
 ${item.missing?'<p class="warn">Valores atualizados na página abaixo.</p>':`<div class="plans n${Math.min(item.plans.length+(item.extra?1:0),4)}">${planCards(item)}</div>`}
 ${item.included?.length?`<div><h2>Todos os planos incluem</h2><ul class="tags">${item.included.map(i=>`<li>${escape(i)}</li>`).join('')}</ul></div>`:''}
 <div class="cols">
  ${item.payments?.length?`<div><h2>Pagamentos no balcão</h2><table class="addons pay"><tr><th></th><th>Mensal</th><th>Anual</th></tr>${item.payments.map(p=>`<tr><td>${escape(p.name)}</td><td>${escape(p.monthly)}</td><td class="gift">${escape(p.annual)}</td></tr>`).join('')}</table></div>`:''}
  ${item.addons?.length?`<div><h2>Adicionais por mês</h2><table class="addons">${item.addons.map(a=>`<tr><td>${escape(a.name)}</td><td>${escape(a.price)}</td></tr>`).join('')}</table></div>`:''}
 </div>
 ${notes.length?`<div><h2>Condições</h2><ul class="notes two">${notes.map(n=>`<li>${escape(n)}</li>`).join('')}</ul></div>`:''}
 <footer class="cta"><div><span>${item.kind==='plans'?'Comece seu teste grátis':item.kind==='contador'?'Crie a conta do escritório':'Fale com o consultor'}</span><strong>${escape(item.salesUrl.replace(/^https:\/\//,''))}</strong></div>${seller?`<div class="seller"><span>Seu consultor</span><strong>${escape(seller)}</strong></div>`:''}</footer>
</section>`;
}

function catalogSheets(catalog,{pictures={},seller='',today}){
 const cover=`<section class="sheet cover-sheet">
 <header class="top">${pictures.logo?`<span class="brand"><img class="logo" src="${escape(pictures.logo)}" alt=""><b>Command System</b></span>`:'<strong class="wordmark">Command System</strong>'}<div><strong>Tabela de preços</strong><span>${escape(today)}</span></div></header>
 <div class="cover big"${pictures.cover?` style="background-image:linear-gradient(100deg,rgba(18,23,29,.94) 0%,rgba(18,23,29,.8) 55%,rgba(18,23,29,.45) 100%),url('${escape(pictures.cover)}')"`:''}><span class="eyebrow">Sistemas de gestão e notas fiscais</span><h1>Tabela de preços Command</h1><p>Planos por segmento, notas fiscais e gestão. Mensal sem fidelidade; no anual, certificado digital A1 grátis.</p><span class="badge">7 dias grátis para testar</span></div>
 <div class="index">${catalog.groups.map(g=>`<div><h2>${escape(g.label)}</h2><ul>${catalog.items.filter(i=>i.group===g.id).map(i=>`<li><span>${escape(i.name)}</span><strong>${escape(i.plans[0]?.annualMonthly||i.plans[0]?.monthly||'—')}${i.plans[0]?.annualMonthly?'/mês no anual':i.plans[0]&&!/^A partir/.test(i.plans[0].monthly)?'/mês':''}</strong></li>`).join('')}</ul></div>`).join('')}</div>
 ${seller?`<footer class="cta"><div><span>Fale com o seu consultor</span><strong>${escape(seller)}</strong></div><div class="seller"><span>Conheça e teste</span><strong>commandweb.net/segmentos</strong></div></footer>`:''}
</section>`;
 const blocks=catalog.groups.map(g=>`<section class="flow"><h2 class="group">${escape(g.label)}</h2>${catalog.items.filter(i=>i.group===g.id).map(i=>`<article class="product">
  <div class="product-head"><div><h3>${escape(i.name)}</h3>${i.tagline?`<p>${escape(i.tagline)}</p>`:''}</div><span>${escape(i.salesUrl.replace(/^https:\/\//,''))}</span></div>
  ${i.missing?'<p class="warn">Valores na página.</p>':`<table class="rows"><thead><tr><th>${i.kind==='contador'?'Pacote':'Plano'}</th><th>No anual</th><th>Mensal</th><th>Inclui</th></tr></thead><tbody>${[...i.plans,...(i.extra?[{name:i.extra.name,monthly:i.extra.price,limits:i.extra.detail}]:[])].map(p=>`<tr><td>${escape(p.name)}</td><td class="num big">${p.annualMonthly?escape(p.annualMonthly)+'/mês'+(p.annualSaving?`<small>economia de ${escape(p.annualSaving)}/ano</small>`:''):escape(p.monthly)}</td><td class="num">${p.annualMonthly?escape(p.monthly):'—'}</td><td>${escape(limits(p.limits).slice(0,4).join(' · '))}</td></tr>`).join('')}</tbody></table>`}
  ${i.payments?.length?`<p class="mini">Pagamentos no balcão: ${i.payments.map(p=>escape(p.name)+' '+escape(p.monthly)+' (anual: '+escape(p.annual)+')').join(' · ')}</p>`:''}
  ${i.addons?.length?`<p class="mini">Adicionais: ${i.addons.map(a=>escape(a.name)+' '+escape(a.price)).join(' · ')}</p>`:''}
 </article>`).join('')}</section>`).join('');
 return cover+blocks;
}

export function printPage(catalog,{id='',pictures={},seller='',now=new Date()}={}){
 const today=day(now);
 const item=id?catalog.items.find(i=>i.id===id):null;
 if(id&&!item)return null;
 const title=item?'Proposta '+item.name+' · Command System':'Tabela de preços · Command System';
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700;800&family=Barlow+Condensed:wght@600;700;800&display=swap" rel="stylesheet">
<style>${PRINT_STYLES}</style><script src="/price-print.js" defer></script></head>
<body><div class="toolbar"><button type="button" id="print">Imprimir ou salvar em PDF</button><span>No destino da impressão, escolha <strong>Salvar como PDF</strong>. Ative “Gráficos de plano de fundo” para sair com as cores.</span></div>
${item?productSheet(catalog,item,{pictures,seller,today}):catalogSheets(catalog,{pictures,seller,today})}
${catalog.stale?'<p class="stale">Atenção: a tabela oficial não foi atualizada nas últimas 24 horas. Confira os valores na página.</p>':''}
</body></html>`;
}

const PRINT_STYLES=`
@page{size:A4;margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
:root{--blue:#0075fa;--ink:#12171D;--ink2:#16202A;--sky:#7CB8FF;--mist:#F1F3F5;--line:#E3E7EC;--muted:#5B6570}
html,body{margin:0;background:#dfe3e8;color:var(--ink);font:400 13px/1.45 Barlow,"Segoe UI",Arial,sans-serif}
.toolbar{position:sticky;top:0;z-index:5;display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap;padding:12px 16px;background:var(--ink);color:#fff;font-size:14px}
.toolbar button{font:700 15px Barlow,sans-serif;background:var(--blue);color:#fff;border:0;border-radius:10px;padding:10px 18px;cursor:pointer}.toolbar span{opacity:.85}
.sheet,.flow{width:210mm;margin:16px auto;background:#fff;box-shadow:0 8px 30px rgba(18,23,29,.18)}
.sheet{min-height:297mm;padding:11mm 13mm 10mm;display:flex;flex-direction:column;gap:4.2mm;page-break-after:always;break-after:page}
.flow{padding:12mm 14mm}
.top{display:flex;justify-content:space-between;align-items:center}.brand{display:flex;align-items:center;gap:2.5mm}.logo{height:10mm;width:auto}.brand b{font:800 17pt "Barlow Condensed",sans-serif;letter-spacing:.01em}.wordmark{font:800 22px "Barlow Condensed",sans-serif;letter-spacing:.02em}
.top div{text-align:right;display:grid}.top strong{font:700 15px "Barlow Condensed",sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--blue)}.top span{color:var(--muted);font-size:12px}
.cover{border-radius:5mm;padding:8mm 9mm;background:linear-gradient(110deg,var(--ink) 0%,var(--ink2) 60%,#0b3c7a 100%);background-size:cover;background-position:center right;color:#fff;display:grid;gap:3mm;align-content:end;min-height:40mm}
.cover.big{min-height:105mm}
.eyebrow{font:700 12px Barlow,sans-serif;text-transform:uppercase;letter-spacing:.12em;color:var(--sky)}
.cover h1{margin:0;font:800 30pt/1 "Barlow Condensed",sans-serif;text-transform:uppercase;letter-spacing:.01em;max-width:150mm}.cover.big h1{font-size:44pt}
.cover p{margin:0;font-size:15px;max-width:135mm;color:#dce6f2}
.badge{justify-self:start;margin-top:2mm;background:var(--blue);color:#fff;font:700 13px Barlow,sans-serif;padding:2mm 4mm;border-radius:999px}
h2{margin:0 0 2.5mm;font:800 15pt "Barlow Condensed",sans-serif;text-transform:uppercase;letter-spacing:.03em;color:var(--ink)}
.plans{display:grid;gap:4mm;grid-template-columns:repeat(3,1fr)}.plans.n1{grid-template-columns:1fr}.plans.n2{grid-template-columns:repeat(2,1fr)}.plans.n4{grid-template-columns:repeat(4,1fr)}
.plan{border:1px solid var(--line);border-top:4px solid var(--blue);border-radius:4mm;padding:4mm;display:grid;gap:1.6mm;align-content:start;break-inside:avoid;background:linear-gradient(180deg,#f3f8ff,#fff 30mm)}
.plan.alt{border-top-color:var(--ink);background:var(--mist)}
.plan h3{margin:0;font:700 14px Barlow,sans-serif}.price{margin:0;font:800 25pt/1 "Barlow Condensed",sans-serif;color:var(--ink)}.price small{font:600 12px Barlow,sans-serif;color:var(--muted);margin-left:1mm}.price.small{font-size:17pt}
.save{margin:0;justify-self:start;background:#e5f0ff;color:#0058c4;border-radius:999px;padding:1.2mm 3mm;font-size:12px}.save strong{font-weight:800}
.rows td.num small{display:block;font-weight:500;font-size:10.5px;color:#0058c4}
.cert{margin:0;font-size:11.5px;font-weight:700;color:var(--blue)}.rows td.num.big{font-size:13px}
.annual{margin:0;font-size:12px;color:var(--muted)}.annual strong{color:var(--blue)}.annual span{font-size:11px}
.plan ul,.checks,.notes{margin:0;padding:0;list-style:none;display:grid;gap:1mm}
.plan li,.checks li{padding-left:5mm;position:relative;font-size:11.5px}.plan li::before,.checks li::before{content:"";position:absolute;left:0;top:1.6mm;width:2.4mm;height:2.4mm;border-radius:50%;background:var(--blue)}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:8mm}.cols:empty{display:none}.notes.two{display:block;columns:2;column-gap:8mm}.notes.two li{break-inside:avoid;margin-bottom:1mm}
.tags{margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:1.6mm}.tags li{background:#eef5ff;color:var(--ink);border:1px solid #d6e6fb;border-radius:999px;padding:1mm 3mm;font-size:11.5px}
.checks li{font-size:12.5px}
.addons{width:100%;border-collapse:collapse;margin-bottom:4mm}.addons td{padding:1.6mm 0;border-bottom:1px solid var(--line);font-size:12.5px}.addons td:last-child{text-align:right;font-weight:700;white-space:nowrap;padding-left:4mm}
.pay th{text-align:right;font:700 10.5px Barlow,sans-serif;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);padding:0 0 1mm 3mm}.pay td:nth-child(2){text-align:right;font-weight:700;white-space:nowrap;padding-left:3mm}.pay td.gift{color:var(--blue)}
.notes li{font-size:12px;color:var(--muted);padding-left:4mm;position:relative}.notes li::before{content:"•";position:absolute;left:0;color:var(--blue)}
.cta{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:6mm;background:var(--blue);color:#fff;border-radius:4mm;padding:5mm 6mm}
.cta div{display:grid}.cta span{font-size:12px;text-transform:uppercase;letter-spacing:.08em;opacity:.85}.cta strong{font:800 19pt "Barlow Condensed",sans-serif}.cta .seller{text-align:right}
.index{display:grid;grid-template-columns:repeat(2,1fr);gap:6mm 10mm}.index ul{margin:0;padding:0;list-style:none}.index li{display:flex;justify-content:space-between;gap:4mm;padding:1.3mm 0;border-bottom:1px dotted var(--line);font-size:12.5px}.index li strong{white-space:nowrap}
.group{font-size:20pt;color:var(--blue);border-bottom:3px solid var(--blue);padding-bottom:2mm;margin:0 0 4mm}
.product{break-inside:avoid;page-break-inside:avoid;border:1px solid var(--line);border-radius:3mm;padding:4mm 4.5mm;margin-bottom:4mm}
.product-head{display:flex;justify-content:space-between;gap:4mm;align-items:baseline}.product-head h3{margin:0;font:800 15pt "Barlow Condensed",sans-serif;text-transform:uppercase}.product-head p{margin:0;color:var(--muted);font-size:12px}.product-head span{font-size:11px;color:var(--blue);white-space:nowrap}
.rows{width:100%;border-collapse:collapse;margin-top:2.5mm}.rows th{text-align:left;font:700 10.5px Barlow,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);border-bottom:2px solid var(--ink);padding:1mm 2mm 1mm 0}
.rows td{padding:1.4mm 2mm 1.4mm 0;border-bottom:1px solid var(--line);font-size:12px;vertical-align:top}.rows td.num{white-space:nowrap;font-weight:700}.rows td:first-child{font-weight:600}
.mini{margin:2mm 0 0;font-size:11px;color:var(--muted)}.warn,.stale{color:#9a5b00;background:#fff4dd;padding:3mm;border-radius:2mm}.stale{width:210mm;margin:0 auto 16px}
@media print{html,body{background:#fff}.toolbar,.stale{display:none}.sheet,.flow{margin:0;box-shadow:none;width:auto}.flow{page-break-before:always;break-before:page}}
@media screen and (max-width:820px){
 html:not(.measuring) .sheet,html:not(.measuring) .flow{width:auto;margin:10px;min-height:0;padding:16px 14px;gap:16px;border-radius:14px}
 html:not(.measuring) .plans,html:not(.measuring) .cols,html:not(.measuring) .index{grid-template-columns:1fr!important}
 html:not(.measuring) .notes.two{columns:1}
 html:not(.measuring) .cover{min-height:0;padding:22px 18px;border-radius:14px}html:not(.measuring) .cover h1{font-size:30px}html:not(.measuring) .cover p{font-size:14px}
 html:not(.measuring) .price{font-size:34px}html:not(.measuring) .plan{padding:16px}
 html:not(.measuring) .top{gap:10px}html:not(.measuring) .logo{height:30px}html:not(.measuring) .brand b{font-size:20px}
 html:not(.measuring) .cta{flex-direction:column;align-items:flex-start;padding:18px}html:not(.measuring) .cta .seller{text-align:left}html:not(.measuring) .cta strong{font-size:22px;word-break:break-word}
 html:not(.measuring) .product-head{flex-direction:column;gap:2px}html:not(.measuring) .rows th:last-child,html:not(.measuring) .rows td:last-child{display:none}
 html:not(.measuring) .pay td,html:not(.measuring) .pay th{white-space:normal;font-size:12px;padding-left:6px}html:not(.measuring) .pay td.gift{min-width:90px}
 .toolbar{gap:8px;padding:10px 12px}.toolbar span{font-size:12px;text-align:center}.toolbar button{width:100%}
}
.measuring .sheet,.measuring .flow{width:210mm!important}
`;
