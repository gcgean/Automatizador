import React,{useEffect,useMemo,useState} from 'react';
import {Search,ExternalLink,Copy,Check,X,Tags,Link2,MessageSquareText,ListChecks,AlertTriangle,Sparkles,FileDown,CreditCard} from 'lucide-react';
import {request} from './account.jsx';
import './price-catalog.css';

// Catálogo de preços dos vendedores: mesma tabela oficial que a HELENA usa (commandweb.net/precos.txt).
const stamp=iso=>iso?new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(iso)):'';
const normalize=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const shown=(plan,annual)=>annual&&plan.annualMonthly?plan.annualMonthly:plan.monthly;
const fromPrice=(item,annual)=>item.plans.length?shown(item.plans[0],annual):'';

async function copy(text){
 try{await navigator.clipboard.writeText(text);return true;}
 catch{const t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();return ok;}
}

// Texto pronto para mandar ao cliente por WhatsApp, e-mail ou mensagem.
export function clientMessage(item){
 const lines=['*'+item.name+'*'+(item.tagline?' — '+item.tagline:''),''];
 if(item.kind==='contador'){const bare=t=>String(t).replace(/\.$/,'');lines.push(...item.plans.map(p=>'• '+p.name+': '+p.monthly+'/mês ('+bare(p.limits)+')'));if(item.extra)lines.push('• '+item.extra.name+': '+item.extra.price+' ('+bare(item.extra.detail)+')');}
 else if(item.kind==='consultor')lines.push(...item.plans.map(p=>'• '+p.monthly+'/mês. '+p.limits),'Implantação feita com um consultor, que avalia a loja com você.');
 else lines.push(...item.plans.map(p=>'• '+p.name+': '+p.monthly+'/mês'+(p.annualMonthly?' ou '+p.annualMonthly+'/mês no anual'+(p.annualSaving?' (economia de '+p.annualSaving+' por ano)':''):'')));
 if(item.included?.length)lines.push('','Todos incluem: '+item.included.join('; ')+'.');
 if(item.payments?.length)lines.push('Pagamentos no balcão: '+item.payments.map(p=>p.name+' '+p.monthly+' no mensal (no anual: '+p.annual.replace('1ª','a 1ª sai')+')').join('; ')+'.');
 const notes=(item.notes||[]).filter(n=>!/conferidos em|encaminhe/i.test(n));if(notes.length)lines.push(notes.join(' '));
 lines.push('','Conheça'+(item.kind==='plans'?' e teste grátis':'')+': '+item.salesUrl);
 return lines.join('\n');
}

function CopyButton({text,label,icon:Icon=Copy,primary}){
 const [done,setDone]=useState(false);
 return <button type="button" className={'pc-action'+(primary?' primary':'')} onClick={async()=>{if(await copy(text)){setDone(true);setTimeout(()=>setDone(false),1600);}}}>{done?<Check size={15}/>:<Icon size={15}/>}{done?'Copiado':label}</button>;
}

function Detail({item,annual,onClose}){
 useEffect(()=>{const key=e=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',key);document.body.classList.add('pc-lock');return()=>{document.removeEventListener('keydown',key);document.body.classList.remove('pc-lock');};},[onClose]);
 return <div className="pc-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section className="pc-detail" role="dialog" aria-modal="true" aria-labelledby="pc-detail-title">
   <div className="pc-detail-head">
    <div>{item.title&&item.title!==item.name&&<span className="pc-eyebrow">{item.title}</span>}<h2 id="pc-detail-title">{item.name}</h2>{item.tagline&&<p>{item.tagline}</p>}</div>
    <button type="button" className="icon-button" aria-label="Fechar" onClick={onClose} autoFocus><X size={18}/></button>
   </div>
   <div className="pc-actions">
    <CopyButton primary text={clientMessage(item)} label="Copiar mensagem para o cliente" icon={MessageSquareText}/>
    <CopyButton text={item.salesUrl} label="Copiar link da página" icon={Link2}/>
    {item.quizUrl&&<CopyButton text={item.quizUrl} label="Copiar link do quiz" icon={Sparkles}/>}
    <a className="pc-action" href={'/price-catalog/print?id='+encodeURIComponent(item.id)} target="_blank" rel="noopener"><FileDown size={15}/>Gerar PDF</a>
    <a className="pc-action" href={item.salesUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>Abrir página</a>
   </div>
   {item.missing?<p className="pc-warn"><AlertTriangle size={16}/>Esta página não está na tabela de preços agora. Confira os valores na página antes de passar ao cliente.</p>:
   <div className="pc-plans">{item.plans.map(p=><article key={p.name} className="pc-plan">
    <h3>{p.name}</h3>
    <p className="pc-price">{shown(p,annual)}{/^A partir/.test(p.monthly)?'':<small>/mês</small>}</p>
    {p.annualMonthly&&<p className="pc-sub">{annual?'no anual · '+p.annualTotal+' de uma vez · ou '+p.monthly+'/mês no mensal':'ou '+p.annualMonthly+'/mês no anual'}</p>}
    {p.annualSaving&&<p className="pc-save">Economize <strong>{p.annualSaving}</strong> por ano no anual{p.saving?' ('+p.saving+')':''}</p>}
    {p.annualMonthly&&<p className="pc-cert">+ certificado digital A1 grátis no anual</p>}
    {p.limits&&<ul>{p.limits.replace(/\.$/,'').split(/;\s*|,\s+(?![^()]*\))/).map(l=><li key={l}>{l}</li>)}</ul>}
   </article>)}
   {item.extra&&<article className="pc-plan pc-plan-alt"><h3>{item.extra.name}</h3><p className="pc-price small">{item.extra.price}</p><p className="pc-sub">{item.extra.detail}</p></article>}
   </div>}
   {item.included?.length>0&&<div className="pc-block"><h4><ListChecks size={16}/>Todos os planos incluem</h4><ul className="pc-chips">{item.included.map(i=><li key={i}>{i}</li>)}</ul></div>}
   {item.payments?.length>0&&<div className="pc-block"><h4><CreditCard size={16}/>Pagamentos no balcão (opcionais)</h4><table className="pc-addons pc-pay"><thead><tr><th></th><th>Mensal</th><th>Anual</th></tr></thead><tbody>{item.payments.map(p=><tr key={p.name}><td>{p.name}</td><td>{p.monthly}</td><td className="pc-gift">{p.annual}</td></tr>)}</tbody></table></div>}
   {item.addons?.length>0&&<div className="pc-block"><h4><Tags size={16}/>Adicionais por mês, sem trocar de plano</h4><table className="pc-addons"><tbody>{item.addons.map(a=><tr key={a.name}><td>{a.name}</td><td>{a.price}</td></tr>)}</tbody></table></div>}
   {item.notes?.length>0&&<ul className="pc-notes">{item.notes.map(n=><li key={n}>{n}</li>)}</ul>}
   {item.purpose&&<p className="pc-purpose"><strong>Para quem é:</strong> {item.purpose}</p>}
  </section>
 </div>;
}

export function PriceCatalogPage(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[query,setQuery]=useState(''),[group,setGroup]=useState('all'),[annual,setAnnual]=useState(true),[open,setOpen]=useState(null);
 useEffect(()=>{request('/price-catalog').then(setData).catch(e=>setError(e.message));},[]);
 const items=useMemo(()=>{if(!data)return [];const q=normalize(query).trim();
  return data.items.filter(i=>(group==='all'||i.group===group)&&(!q||normalize([i.name,i.title,i.tagline,i.purpose,...(i.included||[]),...i.plans.map(p=>p.name)].join(' ')).includes(q)));},[data,query,group]);
 if(error)return <div className="pc-page"><p role="alert" className="banner error">{error}</p></div>;
 if(!data)return <div className="pc-page"><p className="muted">Carregando a tabela de preços…</p></div>;
 const current=data.items.find(i=>i.id===open);
 return <div className="pc-page">
  <div className="pc-head">
   <div><h1>Tabela de preços</h1><p>Valores oficiais das páginas do commandweb.net{data.fetchedAt?' · atualizados em '+stamp(data.fetchedAt):''}. A HELENA usa a mesma tabela.</p></div>
   <div className="pc-head-actions"><a className="pc-action" href="/price-catalog/print" target="_blank" rel="noopener"><FileDown size={15}/>Tabela completa em PDF</a><div className="pc-toggle" role="group" aria-label="Forma de pagamento"><button type="button" aria-pressed={annual} className={annual?'active':''} onClick={()=>setAnnual(true)}>Anual</button><button type="button" aria-pressed={!annual} className={!annual?'active':''} onClick={()=>setAnnual(false)}>Mensal</button></div></div>
  </div>
  {data.stale&&<p className="pc-warn"><AlertTriangle size={16}/>A tabela oficial não foi atualizada nas últimas 24 horas. Confira o valor na página antes de passar ao cliente.</p>}
  <div className="pc-toolbar">
   <label className="pc-search"><Search size={16}/><input type="search" placeholder="Buscar por ramo, produto ou recurso" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Buscar no catálogo"/></label>
   <div className="pc-groups">{[{id:'all',label:'Todos'},...data.groups].map(g=><button key={g.id} type="button" className={group===g.id?'active':''} aria-pressed={group===g.id} onClick={()=>setGroup(g.id)}>{g.label}</button>)}</div>
  </div>
  {items.length===0?<p className="muted pc-empty">Nada encontrado para “{query}”.</p>:
  <div className="pc-grid">{items.map(i=><button key={i.id} type="button" className={'pc-card g-'+i.group} onClick={()=>setOpen(i.id)}>
   <span className="pc-tag">{data.groups.find(g=>g.id===i.group)?.label}</span>
   <strong className="pc-name">{i.name}</strong>
   <span className="pc-tagline">{i.tagline||i.purpose}</span>
   <span className="pc-from">{i.missing?'Ver na página':<><small>{/^A partir/.test(fromPrice(i,annual))?'':'a partir de'}</small>{fromPrice(i,annual)}{/^A partir/.test(fromPrice(i,annual))?'':<small>/mês</small>}</>}</span>
   <span className="pc-more">{i.plans.length>1?i.plans.length+' '+(i.kind==='contador'?'pacotes':'planos'):'Ver detalhes'} →</span>
  </button>)}</div>}
  {data.unavailable?.length>0&&<section className="pc-unavailable"><h3><AlertTriangle size={16}/>Ainda sem solução: não ofereça</h3><ul>{data.unavailable.map(u=><li key={u.name}><strong>{u.name}</strong> — falta {u.reason}</li>)}</ul><p>Registre o interesse e encaminhe para a equipe. Quiz geral para qualquer ramo: <CopyButton text={data.generalQuiz} label="Copiar link" icon={Link2}/></p></section>}
  {current&&<Detail item={current} annual={annual} onClose={()=>setOpen(null)}/>}
 </div>;
}
