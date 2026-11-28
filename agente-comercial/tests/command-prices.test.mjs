import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {Pool} from 'pg';
import {PgStore} from '../server/pg-store.js';
import {CommercialGrowth} from '../server/commercial-growth.js';
import {parsePrices,slugOf,CommandPrices} from '../server/command-prices.js';
import {OFFICIAL_COMMAND_PAGES,PREVIOUS_OFFICIAL_CONDITIONS} from '../server/official-commercial-pages.js';
import {PRODUCT_SEEDS} from '../server/commercial-products.js';

const section=(slug,title,plans)=>`*${title}*\nPágina: https://commandweb.net/${slug}\nTodos os planos incluem: Suporte humano.\n\n`+plans.map(([n,m,t,a])=>`• *${n}*: R$ ${m}/mês\n  Anual: R$ ${t} de uma vez (R$ ${a}/mês, 17% a menos)\n  Limites: 2 acessos ao mesmo tempo, 100 notas fiscais/mês.\n  7 dias grátis; certificado digital A1 grátis no anual.\n  Assinar mensal: https://commandweb.net/cadastro/${slug}?plano=x&periodicidade=monthly\n  Assinar anual: https://commandweb.net/cadastro/${slug}?plano=x&periodicidade=annual`).join('\n\n')+'\n\nAdicionais (por mês, sem trocar de plano): Acesso simultâneo extra R$ 19,90.\n7 dias grátis em todos os planos.';
const FEED='Preços e links de cadastro — Command System\n\nValores oficiais.\n\n----\n\n'+[
 section('oficina','Sistema para oficina mecânica',[['Essencial','99,90','1.018,80','84,90'],['Profissional','179,90','1.798,80','149,90']]),
 section('nota-fiscal-eletronica','NF-e',[['NF-e Essencial','59,90','598,80','49,90']]),
 section('loja-de-celulares','Loja de celulares',[['Assistência Essencial','119,90','1.198,80','99,90']]),
 section('cte','CT-e',[['CT-e Essencial','79,90','718,80','59,90']]),
 section('mdfe','MDF-e',[['MDF-e Essencial','39,90','358,80','29,90']]),
].join('\n\n----\n\n')+'\n';

test('tabela oficial: lê planos e detalhes sem os links de cadastro e recusa formato estranho',()=>{
 const s=parsePrices(FEED);
 assert.deepEqual(Object.keys(s).sort(),['cte','loja-de-celulares','mdfe','nota-fiscal-eletronica','oficina']);
 assert.deepEqual(s.oficina.plans[0],{name:'Essencial',monthly:'R$ 99,90',annualTotal:'R$ 1.018,80',annualMonthly:'R$ 84,90',saving:'17% a menos',limits:'2 acessos ao mesmo tempo, 100 notas fiscais/mês.'});
 assert.ok(!s.oficina.details.includes('/cadastro/'));assert.match(s.oficina.details,/Adicionais/);
 assert.throws(()=>parsePrices('<html>erro</html>'),/não reconhecido/);
 assert.throws(()=>parsePrices(FEED.split('\n----\n').slice(0,3).join('\n----\n')),/incompleta/);
 assert.equal(slugOf('https://commandweb.net/loja-de-celulares'),'loja-de-celulares');assert.equal(slugOf('https://frotas.cilos.com.br/'),'');
});

test('catálogo: 31 páginas oficiais, cada uma com produto, e só condições antigas são migradas',()=>{
 assert.equal(Object.keys(OFFICIAL_COMMAND_PAGES).length,31);
 for(const id of Object.keys(OFFICIAL_COMMAND_PAGES))assert.ok(PRODUCT_SEEDS.some(p=>p.id===id&&p.family==='command'&&p.salesUrl===OFFICIAL_COMMAND_PAGES[id].salesUrl),id);
 assert.ok(!PREVIOUS_OFFICIAL_CONDITIONS.includes(OFFICIAL_COMMAND_PAGES.oficina.conditions));
 assert.match(OFFICIAL_COMMAND_PAGES.supermercado.conditions,/Sem teste nem cadastro/);assert.equal(OFFICIAL_COMMAND_PAGES.supermercado.trialConfirmed,false);
 for(const p of Object.values(OFFICIAL_COMMAND_PAGES))assert.equal(p.trialConfirmed,false);
});

test('preços na HELENA: tabela fresca, cópia gravada quando o site falha e silêncio quando velha',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL);assert.equal(url.hostname,'127.0.0.1');const db=new Pool({connectionString:url.toString()}),schema='prices_'+crypto.randomBytes(8).toString('hex');await db.query('CREATE SCHEMA '+schema);url.searchParams.set('options','-c search_path='+schema);const store=new PgStore(url.toString(),'.');
 try{
  await store.init();
  await store.pool.query("INSERT INTO context_profiles(id,name,body,company_id) VALUES('default','Synthetic','Command Server','default') ON CONFLICT DO NOTHING");
  await store.pool.query("UPDATE whatsapp_connections SET enabled=true,context_id='default' WHERE id='default'");
  // Produto gravado por versão anterior (texto antigo) e outro editado pelo administrador.
  const old=PREVIOUS_OFFICIAL_CONDITIONS.find(c=>c.startsWith('Contratação'));
  let now=new Date('2026-11-26T22:00:00Z'),calls=0,up=true;const log={error(){}};
  const fetchImpl=async u=>{calls++;assert.equal(u,'https://prices.example.com/precos.txt');if(!up)throw new Error('offline');return {ok:true,text:async()=>FEED};};
  const config={publicUrl:'https://sales.example.com',connectionsKey:'a'.repeat(64),pricesUrl:'https://prices.example.com/precos.txt'};
  const first=new CommercialGrowth(store,config,{now:()=>now,pricesFetch:fetchImpl});first.prices.log=log;
  await store.pool.query('INSERT INTO commercial_products(connection_id,id,data) VALUES($1,$2,$3),($1,$4,$5)',['default','oficina',{...PRODUCT_SEEDS.find(p=>p.id==='oficina'),conditions:old,enabled:true},'pdv',{...PRODUCT_SEEDS.find(p=>p.id==='pdv'),conditions:'Texto do administrador',enabled:true}]);
  await first.init();await first.prices.pending;
  const products=await first.products('default');
  assert.equal(products.filter(p=>p.officialSalesPage).length,31);
  assert.equal(products.find(p=>p.id==='oficina').conditions,OFFICIAL_COMMAND_PAGES.oficina.conditions);
  assert.equal(products.find(p=>p.id==='pdv').conditions,'Texto do administrador');
  let text=await first.instructions('default');
  assert.match(text,/TABELA OFICIAL DE PREÇOS COMMAND/);assert.match(text,/- oficina: Essencial R\$ 99,90\/mês ou R\$ 84,90\/mês no anual; Profissional R\$ 179,90/);
  assert.match(text,/- loja-de-celulares: Assistência Essencial R\$ 119,90/);assert.match(text,/SEGMENTOS AINDA SEM SOLUÇÃO/);assert.ok(!text.includes('/cadastro/'));
  assert.ok(!/- supermercado:/.test(text),'supermercado não tem preço na tabela');
  assert.match(await first.priceDetails('default',{produto:'oficina'}),/Adicionais/);
  assert.match(await first.priceDetails('default',{produto:'supermercado'}),/não tem preços na tabela/);
  assert.match(await first.priceDetails('default',{produto:'inexistente'}),/não encontrado/);
  // Reinício com o site fora do ar: usa a cópia gravada.
  up=false;now=new Date(now.getTime()+3600000);const second=new CommercialGrowth(store,config,{now:()=>now,pricesFetch:fetchImpl});second.prices.log=log;await second.init();await second.prices.pending;
  assert.match(await second.instructions('default'),/R\$ 99,90/);
  // Mais de 24h sem leitura válida: não informa valores.
  now=new Date(now.getTime()+25*3600000);text=await second.instructions('default');await second.prices.pending;
  assert.match(text,/não pôde ser atualizada/);assert.ok(!text.includes('R$ 99,90'));
  assert.match(await second.priceDetails('default',{produto:'oficina'}),/indisponível/);
  // Conexão Cilos não recebe orientação nem tabela Command.
  const prices=new CommandPrices(store.pool,{url:''});await prices.init();assert.equal(prices.instructions([{id:'frotas',salesUrl:'https://frotas.cilos.com.br/'}]),'');
  assert.ok(calls>=2);
 }finally{await store.close?.();await db.query('DROP SCHEMA '+schema+' CASCADE');await db.end();}
});
