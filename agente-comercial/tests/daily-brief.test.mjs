import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {Pool} from 'pg';
import {PgStore} from '../server/pg-store.js';
import {AgendaService} from '../server/agenda.js';
import {DailyBrief,localClock,briefDue,briefText} from '../server/daily-brief.js';
import {encryptSecret} from '../server/secrets.js';
import {initTelegramAlerts} from '../server/telegram-alerts.js';

test('resumo: horário de Brasília e dias úteis',()=>{
 const c=localClock(new Date('2026-11-26T10:05:00Z'));// qui 07:05 BRT
 assert.deepEqual([c.day,c.hour,c.weekday,c.label],['2026-11-26',7,4,'qui, 26/11']);
 assert.equal(briefDue(c),true);
 assert.equal(briefDue(localClock(new Date('2026-11-26T09:59:00Z'))),false,'06:59 ainda não');
 assert.equal(briefDue(localClock(new Date('2026-11-28T10:05:00Z'))),false,'sábado não');
 assert.equal(briefDue(localClock(new Date('2026-11-27T02:30:00Z'))),false,'madrugada não');
});

test('resumo: texto do Telegram sem dados de cliente',()=>{
 const t=briefText({label:'seg, 30/11',nightContacts:14,newContacts:5,presentations:[{time:'10:00',presenter:'Ariany Souza',client:'Fulano da Silva'}],sales:{won:2,lost:1,value:1500},waiting:3,pending:4,
  retro:{totals:{contacts:40,presentations:8,won:3,value:2500},ads:[{name:'Sistema para oficina',won:2}]}});
 assert.match(t,/A HELENA atendeu 14 contatos fora do horário/);assert.match(t,/Apresentações hoje: 1 \(10:00 Ariany\)/);assert.match(t,/Vendas registradas ontem: 2 \(R\$\s?1\.500,00\) · não fecharam: 1/);
 assert.match(t,/Anúncio que mais vendeu: Sistema para oficina/);assert.doesNotMatch(t,/Fulano/);
});

test('resumo do dia e fila de aprovação',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL);assert.equal(url.hostname,'127.0.0.1');const db=new Pool({connectionString:url.toString()}),schema='db_'+crypto.randomBytes(8).toString('hex');await db.query('CREATE SCHEMA '+schema);url.searchParams.set('options','-c search_path='+schema);const root=new PgStore(url.toString(),'.');
 try{
  await root.init();const cfg={connectionsKey:'b'.repeat(64),agendaApiKey:'ca_'+'a'.repeat(48),publicUrl:'https://painel.test'};
  const agenda=new AgendaService(root,cfg,{fetchImpl:async()=>({ok:false,status:404,json:async()=>({})})});await agenda.init?.();
  await root.pool.query(fs.readFileSync(new URL('../server/deals-schema.sql',import.meta.url),'utf8'));
  await initTelegramAlerts(root.pool);
  await root.pool.query("UPDATE whatsapp_connections SET enabled=true WHERE id='default'");
  const ids={gestor:crypto.randomUUID(),ana:crypto.randomUUID(),bia:crypto.randomUUID()};
  await root.pool.query("INSERT INTO users(id,email,name,role,company_id) VALUES($1,'g@qa.test','Gestor Teste','admin','default'),($2,'a@qa.test','Ana Teste','operator','default'),($3,'b@qa.test','Bia Teste','operator','default')",[ids.gestor,ids.ana,ids.bia]);
  await root.pool.query('INSERT INTO commercial_telegram(company_id,token_cipher,enabled) VALUES($1,$2,true)',['default',encryptSecret('123:fake',cfg.connectionsKey)]);
  await root.pool.query("INSERT INTO commercial_telegram_recipients(company_id,user_id,chat_cipher,manager,kinds) VALUES('default',$1,$2,true,'{assignment}'),('default',$3,$4,false,'{assignment}')",[ids.gestor,encryptSecret('111',cfg.connectionsKey),ids.ana,encryptSecret('222',cfg.connectionsKey)]);
  const sent=[];const fetchImpl=async(u,o)=>{sent.push(JSON.parse(o.body));return {ok:true,json:async()=>({ok:true})};};
  const reeng=[];const reengagement={automatic:async(id,phone,body,user)=>{if(phone.endsWith('9'))throw Object.assign(new Error('Nenhum modelo de retomada compatível'),{status:409});reeng.push([id,phone,body.text,user.id]);return {queued:true};}};
  const provider={complete:async({messages})=>{assert.doesNotMatch(messages[0].content,/fulano@x\.com|98765-4321/,'sem e-mail nem telefone');return {text:'{"perguntas":[{"tema":"Emite NFS-e?","exemplo":"vocês emitem nota de serviço?","frequencia":"alta"}],"pautas":[{"dia":"seg","formato":"carrossel","titulo":"NFS-e em 3 passos","ideia":"Mostrar a emissão"}],"anuncios":[{"titulo":"Nota sem dor de cabeça","texto":"Emita NFS-e pelo celular."}]}'};}};
  // Segunda 30/11/2026, 07:02 em Brasília.
  let now=new Date('2026-11-30T10:02:00Z');
  const brief=new DailyBrief(root,cfg,{reengagement,providerFactory:()=>provider,now:()=>now,fetch:fetchImpl,log:{error:()=>{}}});await brief.init();
  assert.deepEqual((await root.pool.query("SELECT kinds FROM commercial_telegram_recipients WHERE user_id=$1",[ids.gestor])).rows[0].kinds,['assignment','daily_brief'],'gestor passa a receber o resumo');
  assert.deepEqual((await root.pool.query("SELECT kinds FROM commercial_telegram_recipients WHERE user_id=$1",[ids.ana])).rows[0].kinds,['assignment'],'vendedora não muda');
  const msg=async(id,phone,direction,actor,at,extra={})=>{await root.recordEvent({id,phone,direction,actor,text:extra.text||'msg '+id,at,...extra});await root.pool.query('UPDATE messages SET occurred_at=$2 WHERE id=$1',[id,at]);};
  // Madrugada: HELENA respondeu 2 contatos (um novo ontem).
  await root.updateLead('5511900000001',{nome:'Cliente Noite'});await msg('n1','5511900000001','in','client','2026-11-30T03:00:00Z');await msg('n2','5511900000001','out','ai','2026-11-30T03:00:05Z');
  await root.updateLead('5511900000002',{nome:'Cliente Antigo'});await msg('o0','5511900000002','in','client','2026-11-10T15:00:00Z');await msg('o1','5511900000002','in','client','2026-11-29T23:30:00Z');await msg('o2','5511900000002','out','ai','2026-11-29T23:30:05Z');
  // Esperando a equipe: última mensagem do cliente há 5h.
  await root.updateLead('5511900000003',{nome:'Cliente Esperando',assignedUserId:ids.ana,assignedUserName:'Ana Teste'});await msg('w1','5511900000003','in','client','2026-11-30T05:00:00Z');
  // Retomar: interessados parados há 3 dias (o terminado em 9 terá erro de modelo); um descadastrado e um fechado não entram.
  for(const [p,extra] of [['5511900000004',{produtos_interesse:'oficina',assignedUserId:ids.ana}],['5511900000009',{produtos_interesse:'nfse'}],['5511900000005',{produtos_interesse:'pdv',optedOut:true}],['5511900000006',{produtos_interesse:'pdv',conversationClosed:true}]]){
   await root.updateLead(p,{nome:'Lead '+p.slice(-1),...extra});await msg('r'+p.slice(-1),p,'in','client','2026-11-27T12:00:00Z');await msg('s'+p.slice(-1),p,'out','ai','2026-11-27T12:00:05Z');}
  // Vendas: uma ganha ontem (gera pós-venda) e uma perdida.
  const deal=async(phone,status,value,at)=>{const d=crypto.randomUUID();await root.updateLead(phone,{nome:'Comprador '+phone.slice(-1),crmDealStatus:status});await root.pool.query("INSERT INTO crm_deals(id,connection_id,phone,client_id,reference) VALUES($1,'default',$2,'1',$3)",[d,phone,'ref-'+phone]);
   await root.pool.query("INSERT INTO crm_deal_actions(id,deal_id,request_id,desired,status,created_at) VALUES($1,$2,'x',$3,'confirmed',$4)",[crypto.randomUUID(),d,{status,value},at]);};
  await deal('5511900000007','won',990,'2026-11-29T18:00:00Z');await deal('5511900000008','lost',null,'2026-11-29T19:00:00Z');
  // Mensagens da semana para as pautas (com dados pessoais que devem ser mascarados).
  for(let i=0;i<16;i++)await msg('c'+i,'55119000001'+String(i).padStart(2,'0'),'in','client','2026-11-28T15:00:00Z',{text:'Vocês emitem nota de serviço? meu email é fulano@x.com tel (11) 98765-4321'});
  // Apresentação de hoje.
  const offerId=crypto.randomUUID(),option={id:crypto.randomUUID(),tecnicoNome:'Ana Teste',data:'2026-11-30',horaInicio:'10:00'};
  await root.pool.query("INSERT INTO agenda_offers(id,connection_id,phone,inbound_id,options,config_version,expires_at) VALUES($1,'default','5511900000003','oa',$2,1,now())",[offerId,JSON.stringify([option])]);
  await root.pool.query("INSERT INTO agenda_bookings(id,connection_id,phone,inbound_id,offer_id,option_data,status,remote_id) VALUES($1,'default','5511900000003','ca',$2,$3,'confirmed',1)",[crypto.randomUUID(),offerId,option]);

  assert.equal(await brief.tick(),1);assert.equal(await brief.tick(),0,'uma vez por dia');
  const saved=(await root.pool.query('SELECT data,sent FROM daily_briefs')).rows[0];
  assert.equal(saved.sent,1,'só quem escolheu o resumo');assert.equal(sent.length,1);assert.equal(sent[0].chat_id,'111');assert.equal(sent[0].reply_markup.inline_keyboard[0][0].url,'https://painel.test/#resumo');
  assert.equal(saved.data.nightContacts,2);assert.equal(saved.data.presentations.length,1);assert.deepEqual([saved.data.sales.won,saved.data.sales.lost,saved.data.sales.value],[1,1,990]);
  assert.ok(saved.data.waiting>=1);assert.ok(saved.data.retro,'segunda traz a retrospectiva');assert.doesNotMatch(sent[0].text,/Cliente (Noite|Esperando)|Lead \d|Comprador/);
  const items=(await root.pool.query('SELECT kind,phone,title,assigned_user_id FROM approval_items ORDER BY kind,phone')).rows;
  assert.deepEqual(items.map(i=>[i.kind,i.phone]),[['content_week',null],['post_sale','5511900000007'],['resume_lead','5511900000004'],['resume_lead','5511900000009']]);
  assert.match(items[1].title,/Boas-vindas/);

  // Painel: vendedora vê só o que é dela (e itens sem responsável), sem vendas nem retrospectiva.
  const send=(res,status,body)=>({status,body});const call=(user,method,path)=>brief.handlePanel({method},null,new URL('http://x'+path),async()=>Buffer.from('{}'),send,user);
  const gestor={id:ids.gestor,role:'admin',company_id:'default'},ana={id:ids.ana,role:'operator',company_id:'default'},bia={id:ids.bia,role:'operator',company_id:'default'};
  let v=await call(ana,'GET','/brief');assert.equal(v.status,200);assert.equal(v.body.brief.sales,null);assert.equal(v.body.brief.retro,null);
  assert.deepEqual(v.body.items.map(i=>i.kind).sort(),['post_sale','resume_lead','resume_lead'],'sem as pautas (só gestor)');
  v=await call(bia,'GET','/brief');assert.deepEqual(v.body.items.map(i=>i.phone).sort(),['5511900000007','5511900000009'],'Bia não vê o lead da Ana');
  v=await call(gestor,'GET','/brief');assert.equal(v.body.items.length,4);assert.ok(v.body.brief.retro.totals.contacts>=1);
  const content=v.body.items.find(i=>i.kind==='content_week');assert.equal(content.payload.pautas[0].titulo,'NFS-e em 3 passos');
  const id=phone=>v.body.items.find(i=>i.phone===phone).id;
  // Aprovar retomada envia pelo serviço de retomada com o usuário que aprovou.
  let r=await call(ana,'POST','/brief/items/'+id('5511900000004')+'/approve');assert.equal(r.status,200);assert.deepEqual(reeng,[['default','5511900000004',reeng[0][2],ids.ana]]);
  r=await call(ana,'POST','/brief/items/'+id('5511900000004')+'/approve');assert.equal(r.status,409,'não aprova duas vezes');
  r=await call(bia,'POST','/brief/items/'+id('5511900000004')+'/dismiss');assert.equal(r.status,404,'item de outra pessoa');
  // Erro no envio: volta para pendente com o motivo.
  r=await call(gestor,'POST','/brief/items/'+id('5511900000009')+'/approve');assert.equal(r.status,409);
  const failed=(await root.pool.query("SELECT status,result FROM approval_items WHERE phone='5511900000009'")).rows[0];assert.equal(failed.status,'pending');assert.match(failed.result,/modelo de retomada/);
  r=await call(ana,'POST','/brief/items/'+content.id+'/approve');assert.equal(r.status,404,'pautas só para gestor');
  r=await call(gestor,'POST','/brief/items/'+content.id+'/approve');assert.equal(r.status,200);
  // Dia seguinte: pós-venda de 1 dia não se repete; itens de retomada vencem em 3 dias.
  now=new Date('2026-12-04T10:30:00Z');await brief.tick();
  assert.equal((await root.pool.query("SELECT count(*)::int n FROM approval_items WHERE kind='post_sale'")).rows[0].n,1);
  assert.equal((await root.pool.query("SELECT status FROM approval_items WHERE phone='5511900000009' AND kind='resume_lead' ORDER BY created_at LIMIT 1")).rows[0].status,'expired');
 }finally{await root.pool.end();await db.query('DROP SCHEMA '+schema+' CASCADE');await db.end();}
});
