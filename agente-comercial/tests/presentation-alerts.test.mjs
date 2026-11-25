import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {Pool} from 'pg';
import {PgStore} from '../server/pg-store.js';
import {AgendaService} from '../server/agenda.js';
import {PresentationAlerts,presentationDue} from '../server/presentation-alerts.js';
import {isSaleReason,openDeal} from '../shared/sale-reason.js';
import {setConversationClosed} from '../server/conversation-lifecycle.js';
import {ClosureReasons} from '../server/closure-reasons.js';

const MIN=60000;
test('aviso de apresentação: 10 min antes e 15 min depois sem contato da equipe',()=>{
 const s=Date.parse('2026-11-26T13:00:00Z');
 assert.equal(presentationDue(s,s-11*MIN,{teamWrote:false}),null);
 assert.equal(presentationDue(s,s-10*MIN,{teamWrote:false}),'presentation_soon');
 assert.equal(presentationDue(s,s-MIN,{teamWrote:true}),'presentation_soon');
 assert.equal(presentationDue(s,s+5*MIN,{teamWrote:false}),null);
 assert.equal(presentationDue(s,s+15*MIN,{teamWrote:false}),'presentation_missed');
 assert.equal(presentationDue(s,s+20*MIN,{teamWrote:true}),null,'equipe escreveu: sem segundo aviso');
 assert.equal(presentationDue(s,s+3*60*MIN,{teamWrote:false}),null,'muito tempo depois não avisa mais');
});

test('motivo de venda e negócio aberto',()=>{
 for(const n of ['Negocio fechado','Negócio fechado','Venda realizada','Vendeu','Cliente comprou','Contrato fechado'])assert.ok(isSaleReason(n),n);
 for(const n of ['Falta de interação','Cliente sem interesse','Comprou concorrente','Cliente retorna depois','Negócio perdido'])assert.ok(!isSaleReason(n),n);
 assert.equal(openDeal({crmDealId:'5',crmDealStatus:'in_progress'}),true);assert.equal(openDeal({crmDealId:'5',crmDealStatus:'won'}),false);assert.equal(openDeal({}),false);
});

test('apresentações: avisa quem apresenta e, sem contato, os gestores; finalizar como venda exige registro',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL);assert.equal(url.hostname,'127.0.0.1');const db=new Pool({connectionString:url.toString()}),schema='pa_'+crypto.randomBytes(8).toString('hex');await db.query('CREATE SCHEMA '+schema);url.searchParams.set('options','-c search_path='+schema);const root=new PgStore(url.toString(),'.');
 try{
  await root.init();const cfg={connectionsKey:'b'.repeat(64),agendaApiKey:'ca_'+'a'.repeat(48)};const agenda=new AgendaService(root,cfg,{fetchImpl:async()=>({ok:false,status:404,json:async()=>({})})});await agenda.init?.();
  await root.pool.query("UPDATE whatsapp_connections SET enabled=true WHERE id='default'");
  const ids={ariany:crypto.randomUUID(),luana:crypto.randomUUID(),gestor:crypto.randomUUID()};
  await root.pool.query("INSERT INTO users(id,email,name,role,company_id) VALUES($1,'a@qa.test','Ariany','operator','default'),($2,'l@qa.test','Luana','operator','default'),($3,'g@qa.test','Gestor','admin','default')",[ids.ariany,ids.luana,ids.gestor]);
  let now=new Date('2026-11-26T12:51:00Z');// 09:51 em Brasília
  const service=new PresentationAlerts(root,{now:()=>now});await service.init();
  const seed=async(n,hora,extra={})=>{const phone='55119999100'+n,offerId=crypto.randomUUID(),id=crypto.randomUUID(),option={id:crypto.randomUUID(),tecnicoId:52,tecnicoNome:'Ariany ',procedimentoId:25,data:'2026-11-26',horaInicio:hora,duracaoMin:60};
   await root.updateLead(phone,{nome:'Fictício '+n,resultado:'apresentacao_agendada',assignedUserId:ids.luana,...extra});
   await root.pool.query('INSERT INTO agenda_offers(id,connection_id,phone,inbound_id,options,config_version,expires_at) VALUES($1,$2,$3,$4,$5,1,now())',[offerId,'default',phone,'o'+n,JSON.stringify([option])]);
   await root.pool.query("INSERT INTO agenda_bookings(id,connection_id,phone,inbound_id,offer_id,option_data,status,remote_id) VALUES($1,'default',$2,$3,$4,$5,'confirmed',$6)",[id,phone,'c'+n,offerId,option,n]);return phone;};
  const a=await seed(1,'10:00'),b=await seed(2,'10:30'),c=await seed(3,'10:00',{optedOut:true});
  const notes=async()=>(await root.pool.query('SELECT user_id,phone,kind FROM user_notifications ORDER BY created_at,kind')).rows;
  assert.equal(await service.tick(),1);let n=await notes();assert.deepEqual(n.map(x=>[x.user_id,x.phone,x.kind]),[[ids.ariany,a,'presentation_soon']],'só quem apresenta, só o que está a 10 min, sem descadastrado');
  assert.equal(await service.tick(),0,'não repete');
  // 10:16: ninguém escreveu ao cliente → avisa Ariany e gestor.
  now=new Date('2026-11-26T13:16:00Z');assert.equal(await service.tick(),1,'a de 10:00 recebe o alerta de falta');
  n=(await notes()).filter(x=>x.kind==='presentation_missed');assert.deepEqual(n.map(x=>x.user_id).sort(),[ids.ariany,ids.gestor].sort());
  now=new Date('2026-11-26T13:21:00Z');assert.equal(await service.tick(),1,'a de 10:30 recebe o lembrete');assert.equal((await notes()).filter(x=>x.phone===b&&x.kind==='presentation_soon').length,1);
  // 10:46 com a equipe tendo escrito para b: sem alerta de falta.
  await root.recordEvent({id:'h-b',phone:b,direction:'out',actor:'human',operatorName:'Ariany',text:'Podemos começar?',at:new Date('2026-11-26T13:29:00Z').toISOString()});
  await root.pool.query("UPDATE messages SET occurred_at='2026-11-26T13:29:00Z' WHERE id='h-b'");
  now=new Date('2026-11-26T13:46:00Z');assert.equal(await service.tick(),0);
  // Finalizar como "Negócio fechado" com negócio aberto no CRM é recusado; sem negócio no CRM, passa.
  const reasons=new ClosureReasons(root.pool);await reasons.save('default',{name:'Negocio fechado'});const sale=(await reasons.list('default')).reasons.find(r=>r.name==='Negocio fechado');
  const store=root.scope('default'),user={id:ids.ariany,name:'Ariany'};
  await store.updateLead(a,{status:'encaminhado',crmDealId:'77',crmDealStatus:'in_progress'});
  await assert.rejects(setConversationClosed(store,a,true,user,{},null,[sale.id]),/Registre a venda/);
  await store.updateLead(a,{crmDealStatus:'won',resultado:'ganho'});assert.equal((await setConversationClosed(store,a,true,user,{},null,[sale.id])).conversationClosed,true);
  await store.updateLead(b,{status:'encaminhado'});assert.equal((await setConversationClosed(store,b,true,user,{},null,[sale.id])).conversationClosed,true,'sem negócio no CRM não bloqueia');
 }finally{await root.pool.end();await db.query('DROP SCHEMA '+schema+' CASCADE');await db.end();}
});
