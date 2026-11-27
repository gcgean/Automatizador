import React,{useEffect,useState} from 'react';
import {Sun,Moon,UserPlus,CalendarClock,BadgeDollarSign,Clock,CheckCircle2,XCircle,MessageCircle,RefreshCw,Megaphone,HeartHandshake,Lightbulb,Copy,Check,TrendingUp} from 'lucide-react';
import {request} from './account.jsx';
import './daily-brief.css';

const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const ago=v=>{const h=Math.round((Date.now()-Date.parse(v))/3600000);return h<24?'há '+h+'h':'há '+Math.round(h/24)+' dia'+(Math.round(h/24)===1?'':'s');};
const KIND={resume_lead:['Retomar lead',RefreshCw,'Enviar retomada'],post_sale:['Pós-venda',HeartHandshake,'Marcar como feito'],content_week:['Conteúdo',Lightbulb,'Aprovar pautas']};
const STATUS={approved:'Aprovado',dismissed:'Dispensado',expired:'Expirado',sending:'Enviando'};

function Kpi({icon:Icon,label,value,hint,tone}){return <div className={'db-kpi'+(tone?' '+tone:'')}><Icon size={18} aria-hidden="true"/><div><span>{label}</span><strong>{value}</strong>{hint&&<small>{hint}</small>}</div></div>;}

function CopyButton({text}){const [ok,setOk]=useState(false);return <button type="button" className="secondary db-copy" onClick={()=>navigator.clipboard?.writeText(text).then(()=>{setOk(true);setTimeout(()=>setOk(false),1500);})}>{ok?<Check size={14}/>:<Copy size={14}/>}{ok?'Copiado':'Copiar'}</button>;}

function Content({payload}){
 return <div className="db-content">
  {!!payload.perguntas?.length&&<div><h4>O que os clientes mais perguntaram</h4><ul>{payload.perguntas.map((p,i)=><li key={i}><strong>{p.tema}</strong>{p.frequencia&&<em> · {p.frequencia}</em>}{p.exemplo&&<q>{p.exemplo}</q>}</li>)}</ul></div>}
  {!!payload.pautas?.length&&<div><h4>Pautas da semana</h4><ol className="db-pautas">{payload.pautas.map((p,i)=><li key={i}><span className="db-day">{p.dia}</span><div><strong>{p.titulo}</strong><small>{p.formato}</small><p>{p.ideia}</p></div><CopyButton text={p.titulo+'\n'+p.ideia}/></li>)}</ol></div>}
  {!!payload.anuncios?.length&&<div><h4>Textos de anúncio</h4>{payload.anuncios.map((a,i)=><div key={i} className="db-ad"><div><strong>{a.titulo}</strong><p>{a.texto}</p></div><CopyButton text={a.titulo+'\n'+a.texto}/></div>)}</div>}
 </div>;
}

function Item({item,busy,onDecide,onOpen}){
 const [kindLabel,Icon,approveLabel]=KIND[item.kind]||['Item',CheckCircle2,'Aprovar'],[open,setOpen]=useState(false),pending=item.status==='pending';
 return <li className={'db-item'+(pending?'':' done')}>
  <div className="db-item-icon"><Icon size={18} aria-hidden="true"/></div>
  <div className="db-item-body">
   <span className="db-tag">{kindLabel}</span><strong>{item.title}</strong>{item.detail&&<p>{item.detail}</p>}
   {item.kind==='content_week'&&<button type="button" className="link-button" onClick={()=>setOpen(!open)}>{open?'Ocultar conteúdo':'Ver pautas e textos'}</button>}
   {item.kind==='content_week'&&open&&<Content payload={item.payload}/>}
   {item.result&&<p className={pending?'db-error':'db-result'}>{item.result}{!pending&&item.decided_by_name?' · '+item.decided_by_name:''}</p>}
  </div>
  <div className="db-item-actions">
   {item.phone&&<button type="button" className="secondary" onClick={()=>onOpen(item)}><MessageCircle size={14}/>Abrir atendimento</button>}
   {pending?<><button type="button" disabled={busy} onClick={()=>onDecide(item,'approve')}><CheckCircle2 size={14}/>{approveLabel}</button><button type="button" className="secondary" disabled={busy} onClick={()=>onDecide(item,'dismiss')}><XCircle size={14}/>Dispensar</button></>:<span className="db-status">{STATUS[item.status]||item.status}</span>}
  </div>
 </li>;
}

function Retro({retro}){
 const table=(title,rows,max=Math.max(1,...rows.map(r=>r.contacts)))=><div className="db-retro-table"><h4>{title}</h4><table><thead><tr><th>Nome</th><th>Contatos</th><th>Apresentações</th><th>Vendas</th><th>Valor</th></tr></thead><tbody>{rows.map(r=><tr key={r.name}><td><span className="db-bar" style={{'--w':(r.contacts/max*100)+'%'}}/><span className="db-name">{r.name}</span></td><td>{r.contacts}</td><td>{r.presentations}</td><td className={r.won?'db-won':''}>{r.won}</td><td>{r.won?money(r.value):'—'}</td></tr>)}</tbody></table></div>;
 return <section className="db-card"><div className="db-card-head"><TrendingUp size={18}/><div><h3>Últimos 7 dias</h3><p>{retro.totals.contacts} contatos novos · {retro.totals.presentations} apresentações · {retro.totals.won} vendas ({money(retro.totals.value)})</p></div></div>
  {table('Por anúncio',retro.ads)}{table('Por produto de interesse',retro.products)}
  {retro.quiz?.length>0&&<div className="db-retro-table"><h4>Quiz por segmento</h4><table><thead><tr><th>Segmento</th><th>Responderam</th><th>Querem começar já</th><th>Abriram o teste</th><th>Chamaram no WhatsApp</th><th>Viraram contato</th></tr></thead><tbody>{retro.quiz.map(r=><tr key={r.name}><td><span className="db-name">{r.name}</span></td><td>{r.completed}</td><td>{r.qualified}</td><td>{r.trial}</td><td>{r.whatsapp}</td><td>{r.contacts}</td></tr>)}</tbody></table></div>}
  <p className="db-note">Venda conta quando foi registrada como ganha no CRM pela plataforma. Use para repetir o anúncio e o produto que trouxeram venda, não só conversa.</p></section>;
}

export function DailyBriefPage({user,onOpenConversation}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState('pending');
 const load=()=>request('/brief').then(d=>{setData(d);setError('');}).catch(e=>setError(e.message));
 useEffect(()=>{load();if(location.hash==='#resumo')history.replaceState(null,'',location.pathname+location.search);},[user.company_id]);
 async function decide(item,action){setBusy(true);setError('');setNotice('');try{const r=await request('/brief/items/'+item.id+'/'+action,{});setNotice(r.result);await load();}catch(e){setError(e.message);await load();}finally{setBusy(false);}}
 const open=row=>onOpenConversation({connection_id:row.connection_id,phone:row.phone,conversation_closed:false,lead_outcome:null,lead_status:null});
 if(!data)return <div className="db-page"><p className="muted">{error||'Carregando resumo…'}</p></div>;
 const b=data.brief,items=data.items.filter(i=>filter==='pending'?i.status==='pending':i.status!=='pending'),pending=data.items.filter(i=>i.status==='pending').length;
 const hour=new Date().getHours();
 return <div className="db-page">
  <header className="db-head"><div><h1>{hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite'}{user.name?', '+user.name.split(' ')[0]:''}</h1><p className="muted">Resumo de hoje ({b.label}). Às 7h dos dias úteis ele também vai para o Telegram de quem escolheu “Resumo do dia”.</p></div><button type="button" className="secondary" onClick={load}><RefreshCw size={14}/>Atualizar</button></header>
  {error&&<p className="error-text" role="alert">{error}</p>}{notice&&<p className="db-notice" role="status">{notice}</p>}
  <div className="db-kpis">
   <Kpi icon={Moon} label="Atendidos pela HELENA fora do horário" value={b.nightContacts} hint="ontem 18h até hoje 7h"/>
   <Kpi icon={UserPlus} label="Contatos novos ontem" value={b.newContacts}/>
   <Kpi icon={CalendarClock} label="Apresentações hoje" value={b.presentations.length}/>
   {b.sales&&<Kpi icon={BadgeDollarSign} label="Vendas registradas ontem" value={b.sales.won} hint={b.sales.won?money(b.sales.value):b.sales.lost?b.sales.lost+' não fecharam':'nenhuma registrada'} tone={b.sales.won?'ok':''}/>}
   <Kpi icon={Clock} label="Clientes esperando a equipe" value={b.waiting} hint="mais de 2h sem resposta" tone={b.waiting?'warn':''}/>
   <Kpi icon={CheckCircle2} label="Esperando aprovação" value={pending} tone={pending?'info':''}/>
  </div>
  <div className="db-grid">
   <section className="db-card"><div className="db-card-head"><CalendarClock size={18}/><div><h3>Apresentações de hoje</h3><p>Você recebe um aviso 10 minutos antes de cada uma.</p></div></div>
    {b.presentations.length?<ul className="db-list">{b.presentations.map((p,i)=><li key={i}><span className="db-time">{p.time}</span><div><strong>{p.client||'Cliente'}</strong><small>{p.presenter?'Apresenta: '+p.presenter:'Sem apresentador definido'}</small></div><button type="button" className="secondary" onClick={()=>open(p)}>Abrir</button></li>)}</ul>:<p className="muted">Nenhuma apresentação agendada para hoje.</p>}</section>
   <section className="db-card"><div className="db-card-head"><Clock size={18}/><div><h3>Esperando a equipe</h3><p>A última mensagem é do cliente e ninguém respondeu há mais de 2 horas.</p></div></div>
    {b.waitingList.length?<ul className="db-list">{b.waitingList.map(w=><li key={w.connection_id+w.phone}><span className="db-time warn">{ago(w.since)}</span><div><strong>{w.client||'Cliente'}</strong><small>{w.assigned?'Com '+w.assigned:'Sem responsável'}</small></div><button type="button" className="secondary" onClick={()=>open(w)}>Abrir</button></li>)}</ul>:<p className="muted">Nenhum cliente esperando. 👏</p>}
    {b.waiting>b.waitingList.length&&<p className="db-note">Mostrando {b.waitingList.length} de {b.waiting}.</p>}</section>
  </div>
  <section className="db-card"><div className="db-card-head"><Sun size={18}/><div><h3>Para aprovar</h3><p>A plataforma prepara; você decide. Nada é enviado sem a sua aprovação.</p></div>
   <div className="db-filter" role="tablist">{[['pending','Pendentes ('+pending+')'],['done','Decididos']].map(([k,l])=><button key={k} role="tab" aria-selected={filter===k} className={filter===k?'active':''} onClick={()=>setFilter(k)}>{l}</button>)}</div></div>
   {items.length?<ul className="db-items">{items.map(i=><Item key={i.id} item={i} busy={busy} onDecide={decide} onOpen={open}/>)}</ul>:<p className="muted">{filter==='pending'?'Nada esperando aprovação agora. Novos itens aparecem todo dia útil às 7h.':'Nenhum item decidido nos últimos 2 dias.'}</p>}
  </section>
  {b.retro&&<Retro retro={b.retro}/>}
 </div>;
}
