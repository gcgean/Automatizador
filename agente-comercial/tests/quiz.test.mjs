import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {Pool} from 'pg';
import {PgStore} from '../server/pg-store.js';
import {CommercialGrowth} from '../server/commercial-growth.js';
import {CommercialQuiz,QUIZ_CODE,quizFunnel,generalChoices} from '../server/quiz.js';
import {QUIZ_SEGMENTS,QUIZ_BLOCKED} from '../server/quiz-segments.js';
import {OFFICIAL_COMMAND_PAGES} from '../server/official-commercial-pages.js';

const plans=[['Assistência Essencial','R$ 119,90','R$ 99,90',2],['Assistência Profissional','R$ 189,90','R$ 159,90',5],['Assistência Empresarial','R$ 299,90','R$ 249,90',10]]
 .map(([name,monthly,annualMonthly,seats])=>({name,monthly,annualMonthly,annualTotal:'R$ 1,00',saving:'17% a menos',limits:seats+' acessos ao mesmo tempo, 1 caixa.'}));
const sections={'loja-de-celulares':{plans,details:'Todos os planos incluem: OS de assistência com laudo e garantia; PDV; Suporte humano.\n'}};
const fakeGrowth={prices:{current:()=>({sections})}};
const answers={prioridade:'p2',pessoas:'3-5',hoje:'papel',quando:'agora'};

test('quiz: todo segmento tem página oficial e as 4 perguntas; ramos sem solução não viram página',()=>{
 for(const [id,s] of Object.entries(QUIZ_SEGMENTS)){
  assert.ok(OFFICIAL_COMMAND_PAGES[id],id);assert.equal(s.questions.length,4,id);
  assert.ok(s.questions.some(q=>q.id==='quando'&&q.options.some(o=>o.qualified===false)),id);
 }
 for(const id of Object.keys(QUIZ_BLOCKED))assert.ok(!OFFICIAL_COMMAND_PAGES[id]);
 assert.ok(generalChoices().some(o=>o.id==='outro'));
 // Páginas novas de 28/11/2026: deixaram de ser ramo sem solução.
 for(const id of ['loja-de-roupas','mercadinho','autopecas','industria']){assert.ok(QUIZ_SEGMENTS[id],id);assert.ok(generalChoices().some(o=>o.id===id),id);}
 assert.deepEqual(Object.keys(QUIZ_BLOCKED).sort(),['farmacia','restaurante']);
});

test('quiz: plano pelo número de pessoas, pacote do contador, supermercado com consultor e ramo sem solução',()=>{
 const quiz=new CommercialQuiz(null,fakeGrowth,{});
 let r=quiz.result('loja-de-celulares',answers,{utm_campaign:'celular-nov'},'CQ-ABCDEF');
 assert.equal(r.plan.name,'Assistência Profissional');assert.equal(r.value,189.9);assert.equal(r.qualified,true);assert.equal(r.priority,'OS do conserto com laudo e garantia');
 assert.deepEqual(r.included,['OS de assistência com laudo e garantia','PDV','Suporte humano']);
 const u=new URL(r.salesUrl);assert.equal(u.origin+u.pathname,'https://commandweb.net/loja-de-celulares');assert.equal(u.searchParams.get('utm_campaign'),'celular-nov');assert.equal(u.searchParams.get('utm_source'),'quiz');assert.equal(u.searchParams.get('quiz'),'CQ-ABCDEF');
 r=quiz.result('loja-de-celulares',{...answers,pessoas:'10+',quando:'pesquisando'},{},'CQ-ABCDEF');
 assert.equal(r.plan.name,'Assistência Empresarial');assert.match(r.note,/Mais de 10/);assert.equal(r.qualified,false);
 // Sem tabela atual: não inventa preço.
 r=new CommercialQuiz(null,{prices:{current:()=>null}},{}).result('loja-de-celulares',answers,{},'CQ-ABCDEF');assert.equal(r.plan,null);assert.equal(r.value,0);
 r=quiz.result('contador',{prioridade:'p1',documentos:'200',hoje:'varios',quando:'mes'},{},'CQ-ABCDEF');
 assert.equal(r.plan.name,'Pacote de 200 documentos/mês');assert.equal(r.cta,'Criar conta do escritório');assert.equal(r.qualified,true);
 r=quiz.result('supermercado',{prioridade:'p1',caixas:'4-8',hoje:'sistema',quando:'agora'},{},'CQ-ABCDEF');assert.equal(r.kind,'consultor');assert.match(r.price,/299,90/);
 r=quiz.result('farmacia',{},{},'CQ-ABCDEF');assert.equal(r.kind,'blocked');assert.match(r.message,/SNGPC/);assert.equal(r.qualified,false);
});

test('quiz: recusa respostas que não são do quiz',()=>{
 const quiz=new CommercialQuiz(null,fakeGrowth,{});
 assert.throws(()=>quiz.validate({quiz:'loja-de-celulares',respostas:{...answers,pessoas:'99'}}),/Responda/);
 assert.throws(()=>quiz.validate({quiz:'loja-de-celulares',respostas:{...answers,extra:'x'}}),/inválidas/);
 assert.throws(()=>quiz.validate({quiz:'farmacia',respostas:{}}),/Quiz inválido/);
 assert.throws(()=>quiz.validate({quiz:'geral',respostas:{ramo:'cassino'}}),/Ramo inválido/);
 const ok=quiz.validate({quiz:'geral',respostas:{ramo:'farmacia'},origem:{utm_source:'meta',fbclid:'abc.123',evil:'x',utm_term:'<script>'}});
 assert.equal(ok.segment,'farmacia');assert.deepEqual(ok.origin,{utm_source:'meta',fbclid:'abc.123'});
});

test('quiz no banco: resposta, clique, código na conversa e funil',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL);assert.equal(url.hostname,'127.0.0.1');const db=new Pool({connectionString:url.toString()}),schema='quiz_'+crypto.randomBytes(8).toString('hex');await db.query('CREATE SCHEMA '+schema);url.searchParams.set('options','-c search_path='+schema);const store=new PgStore(url.toString(),'.');
 try{
  await store.init();
  await store.pool.query("UPDATE whatsapp_connections SET enabled=true,display_phone='+55 88 99999-0000' WHERE id='default'");
  const growth=new CommercialGrowth(store,{publicUrl:'https://sales.example.com',connectionsKey:'a'.repeat(64),quizPixelId:'1034981674877333'});
  await growth.init();growth.prices.current=()=>({sections,fetchedAt:new Date()});
  const html=await growth.quiz.page('loja-de-celulares');
  assert.match(html,/data-pixel="1034981674877333"/);assert.match(html,/Descubra o plano certo para a sua loja de celulares/);
  assert.ok(!/<script>(?!\s*$)/.test(html.replace(/<script type="application\/json"[^>]*>[\s\S]*?<\/script>/,'')),'sem script inline');
  await assert.rejects(growth.quiz.page('farmacia'),/não encontrado/);
  const out=await growth.quiz.submit({quiz:'loja-de-celulares',respostas:answers,origem:{utm_campaign:'nov'}});
  assert.match(out.code,/^CQ-[A-HJ-NP-Z2-9]{6}$/);assert.equal(out.result.plan.name,'Assistência Profissional');
  assert.ok(out.whatsapp.startsWith('https://wa.me/5588999990000?text='));const waText=decodeURIComponent(out.whatsapp.split('text=')[1]);assert.match(waText,QUIZ_CODE);
  const signupText=decodeURIComponent(out.whatsappSignup.split('text=')[1]);assert.match(signupText,/quero começar o teste de 7 dias/);assert.match(signupText,QUIZ_CODE);
  await growth.quiz.click({code:out.code,action:'whatsapp'});await assert.rejects(growth.quiz.click({code:'x',action:'whatsapp'}),/inválido/);
  // Mensagem do cliente com o código: liga ao contato, preenche o lead e etiqueta.
  const phone='5588911112222';await store.scope('default').updateLead(phone,{nomeWhatsApp:'Cliente'});
  const ctx=await growth.quiz.claim('default',phone,signupText);
  assert.match(ctx,/chegou pelo quiz/);assert.match(ctx,/Assistência Profissional/);assert.match(ctx,/OS do conserto/);assert.match(ctx,/Não refaça as perguntas/);
  assert.match(ctx,/PRIMEIRA resposta/);assert.match(ctx,/obter_link_produto com produto "loja-de-celulares"/);assert.match(ctx,/à disposição/);
  const lead=await store.scope('default').getLead(phone);
  assert.equal(lead.segmento,'Loja de celulares');assert.equal(lead.dor_principal,'OS do conserto com laudo e garantia');assert.equal(lead.prazo,'Agora, esta semana');assert.equal(lead.quiz.code,out.code);
  assert.equal(lead.quiz.perfil,'Loja de celulares · Prioridade: OS do conserto com laudo e garantia · 3 a 5 pessoas no sistema · Hoje: Caderno ou planilha · Começar: Agora, esta semana · Quiz indicou: plano Assistência Profissional (R$ 189,90/mês ou R$ 159,90/mês no anual) · Pediu o link de cadastro');
  assert.match(lead.resumoParaVendedor,/^Veio do quiz\. Loja de celulares/);
  // Só dúvidas (sem pedir cadastro): não manda link de cara.
  const other=await growth.quiz.submit({quiz:'contador',respostas:{prioridade:'p1',documentos:'100',hoje:'portal',quando:'mes'}});
  assert.match(decodeURIComponent(other.whatsappSignup),/quero criar a conta do escritório/);
  await store.scope('default').updateLead('5588955556666',{nomeWhatsApp:'Contador'});
  const ask=await growth.quiz.claim('default','5588955556666',decodeURIComponent(other.whatsapp.split('text=')[1]));assert.ok(!/PRIMEIRA resposta/.test(ask));
  assert.equal((await growth.quiz.submit({quiz:'supermercado',respostas:{prioridade:'p1',caixas:'4-8',hoje:'sistema',quando:'agora'}})).whatsappSignup,'');
  const tags=(await store.pool.query("SELECT t.name,l.source FROM lead_tags l JOIN contact_tags t ON t.id=l.tag_id WHERE l.phone=$1",[phone])).rows;assert.deepEqual(tags,[{name:'Veio do quiz',source:'quiz'}]);
  // Outro número não toma o código; sem código, nada muda.
  assert.equal(await growth.quiz.claim('default','5588933334444',waText),'');assert.equal(await growth.quiz.claim('default',phone,'oi'),'');
  await growth.quiz.submit({quiz:'geral',respostas:{ramo:'farmacia'}});
  const funnel=await quizFunnel(store.pool,['default'],new Date(Date.now()-3600000),new Date(Date.now()+60000));
  assert.deepEqual(funnel.find(f=>f.name==='Loja de celulares'),{name:'Loja de celulares',completed:1,qualified:1,trial:0,whatsapp:1,contacts:1});
  assert.equal(funnel.find(f=>f.name==='Escritório de contabilidade').contacts,1);
  assert.equal(funnel.find(f=>f.name==='Farmácia').qualified,0);
 }finally{await store.close?.();await db.query('DROP SCHEMA '+schema+' CASCADE');await db.end();}
});
