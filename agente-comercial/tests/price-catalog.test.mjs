import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePrices} from '../server/command-prices.js';
import {priceCatalog,describeSection,CATALOG_GROUPS} from '../server/price-catalog.js';
import {OFFICIAL_COMMAND_PAGES} from '../server/official-commercial-pages.js';

const plan=(n,m,t,a)=>`• *${n}*: R$ ${m}/mês\n  Anual: R$ ${t} de uma vez (R$ ${a}/mês, 15% a menos)\n  Limites: 2 acessos ao mesmo tempo, 100 notas fiscais/mês.\n  7 dias grátis; certificado digital A1 grátis no anual.\n  Assinar mensal: https://commandweb.net/cadastro/x`;
const section=(slug,title)=>`*${title} — Chamada da página.*\nPágina: https://commandweb.net/${slug}\nTodos os planos incluem: 1 CNPJ; Estoque e financeiro; Suporte humano.\n\n${plan('Essencial','99,90','1.018,80','84,90')}\n\n${plan('Profissional','179,90','1.798,80','149,90')}\n\nAdicionais (por mês, sem trocar de plano): Acesso simultâneo extra R$ 19,90; Pacote de 100 notas por mês R$ 9,90.\n7 dias grátis em todos os planos. O mensal é sem fidelidade; o anual cobra os 12 meses de uma vez. Implantação assistida opcional: R$ 199,90.`;
const FEED='Preços e links de cadastro — Command System\n\n----\n\n'+['oficina','nota-fiscal-eletronica','loja-de-celulares','cte','mdfe'].map(s=>section(s,'Sistema '+s)).join('\n\n----\n\n')+'\n';

test('catálogo de preços: título, inclusos, adicionais e observações saem da tabela oficial',()=>{
 const sections=parsePrices(FEED),d=describeSection(sections.oficina);
 assert.equal(d.title,'Sistema oficina');assert.equal(d.tagline,'Chamada da página.');
 assert.deepEqual(d.included,['1 CNPJ','Estoque e financeiro','Suporte humano']);
 assert.deepEqual(d.addons,[{name:'Acesso simultâneo extra',price:'R$ 19,90'},{name:'Pacote de 100 notas por mês',price:'R$ 9,90'}]);
 assert.deepEqual(d.notes,['7 dias grátis em todos os planos.','O mensal é sem fidelidade; o anual cobra os 12 meses de uma vez.','Implantação assistida opcional: R$ 199,90.','Migração de dados do sistema anterior é cobrada à parte.','Implantação assistida presencial é cobrada à parte.']);
});

test('catálogo de preços: todas as páginas oficiais, links do quiz, especiais e aviso de tabela velha',()=>{
 const sections=parsePrices(FEED),at=new Date('2026-11-27T11:00:00Z');
 const c=priceCatalog({current:()=>({sections,fetchedAt:at})},'https://sales.example.com/');
 assert.equal(c.items.length,Object.keys(OFFICIAL_COMMAND_PAGES).length);
 assert.deepEqual(new Set(CATALOG_GROUPS.flatMap(g=>g.ids)),new Set(Object.keys(OFFICIAL_COMMAND_PAGES)));
 const oficina=c.items.find(i=>i.id==='oficina');
 assert.equal(oficina.quizUrl,'https://sales.example.com/quiz/oficina');assert.equal(oficina.plans[1].annualMonthly,'R$ 149,90');assert.equal(oficina.addons.length,2);
 assert.ok(c.items.find(i=>i.id==='petshop').missing,'página fora da tabela fica marcada');
 assert.equal(c.items.find(i=>i.id==='contador').plans[0].monthly,'R$ 199,90');
 assert.match(c.items.find(i=>i.id==='supermercado').plans[0].monthly,/299,90/);
 assert.equal(c.fetchedAt,at.toISOString());assert.equal(c.stale,false);assert.equal(c.generalQuiz,'https://sales.example.com/quiz');
 assert.ok(c.unavailable.some(u=>u.name==='Farmácia'));
 const old=priceCatalog({current:()=>null},'https://sales.example.com');
 assert.equal(old.stale,true);assert.ok(old.items.find(i=>i.id==='oficina').missing);
});

test('regras comerciais de 27/11: IA ilimitada, maquininha e TEF só com caixa, migração e presencial à parte',()=>{
 const caixa=section('frente-de-caixa','Frente de caixa').replace('Suporte humano.','PIX e maquininha integrados; Suporte humano.').replace(/100 notas fiscais\/mês\./g,'1 caixa, assistente de IA: 50 mensagens/mês.');
 const sections=parsePrices(FEED.replace('\n----\n\n','\n----\n\n'+caixa+'\n\n----\n\n'));
 const pdv=sections['frente-de-caixa'],oficina=sections.oficina;
 assert.equal(pdv.payments,'caixa');assert.equal(oficina.payments,'');
 assert.match(pdv.plans[0].limits,/assistente de IA ilimitado/);assert.ok(!/mensagens\/mês/.test(JSON.stringify(sections)));
 assert.ok(!/incluem:[^\n]*PIX/.test(pdv.details));assert.ok(!/maquininha integrados/.test(pdv.details));
 assert.match(pdv.details,/PIX R\$ 19,90 e com maquininha R\$ 35,90 no plano mensal; no plano anual, a primeira integração de cada tipo é grátis e as demais pagam o valor normal \(PIX R\$ 19,90, maquininha R\$ 35,90\)\. TEF R\$ 99,90\/mês no mensal ou R\$ 89,90\/mês no anual/);
 assert.ok(!/TEF/.test(oficina.details));
 for(const s of [pdv,oficina])assert.match(s.details,/Migração de dados do sistema anterior é cobrada à parte\. Implantação assistida presencial é cobrada à parte\./);
 const c=priceCatalog({current:()=>({sections,fetchedAt:new Date()})},'https://sales.example.com');
 assert.deepEqual(c.items.find(i=>i.id==='pdv').payments.map(p=>p.name),['Integração com PIX','Integração com maquininha','TEF']);
 assert.deepEqual(c.items.find(i=>i.id==='oficina').payments,[]);
 assert.equal(c.items.find(i=>i.id==='oficina').plans[0].annualSaving,'R$ 180,00');
 assert.ok(c.items.find(i=>i.id==='pdv').notes.every(n=>!n.startsWith('Pagamentos no balcão')));
});
