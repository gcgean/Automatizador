// Quiz público: uma pergunta por tela, resultado com plano e preço, pixel da Meta.
(()=>{
 const data=JSON.parse(document.getElementById('quiz-data').textContent);
 const app=document.getElementById('app'),pixel=document.body.dataset.pixel;
 const params=new URLSearchParams(location.search),origin={};
 for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid'])if(params.get(k))origin[k]=params.get(k);

 // Pixel: só quando configurado. Lead fica para quem quer começar logo; curioso e ramo sem solução vão em eventos à parte.
 if(pixel){
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('init',pixel);fbq('track','PageView');
 }
 const track=(kind,name,props={},eventID)=>{try{if(window.fbq)fbq(kind,name,props,eventID?{eventID}:undefined);}catch{}};

 let questions=data.questions.slice(),segment=data.segment,step=0,started=false;const answers={};
 const intro=[...app.querySelectorAll('h1,.lead')];
 const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v);}for(const c of children.flat())if(c!=null&&c!==false)n.append(c);return n;};
 const total=()=>data.segments&&!segment?5:questions.length;

 function render(){
  const q=questions[step];app.replaceChildren(...(step===0?intro:[]));
  app.append(el('div',{class:'progress','aria-hidden':'true'},el('i',{style:'width:'+Math.round(step/total()*100)+'%'})),
   el('p',{class:'step-count'},'Pergunta '+(step+1)+' de '+total()),
   el('h2',{},q.title),
   el('div',{class:'options'+(q.options.length>8?' grid':'')},q.options.map(o=>el('button',{type:'button',class:'opt',onclick:()=>choose(q,o)},o.label))));
  if(step>0)app.append(el('button',{type:'button',class:'back',onclick:()=>{step--;if(q.id!=='ramo'&&questions[step].id==='ramo'){segment=null;questions=data.questions.slice();}render();}},'← Voltar'));
  app.querySelector('.opt')?.focus({preventScroll:true});
  window.scrollTo(0,0);
 }
 function choose(q,o){
  if(!started){started=true;track('trackCustom','QuizIniciado',{content_name:data.quiz});}
  answers[q.id]=o.id;
  if(q.id==='ramo'){
   for(const k of Object.keys(answers))if(k!=='ramo')delete answers[k];
   if(data.segments[o.id]){segment=o.id;questions=[q,...data.segments[o.id].questions];}
   else{segment=o.id;return submit();}
  }
  if(step<questions.length-1){step++;render();}else submit();
 }
 async function submit(){
  app.replaceChildren(el('p',{class:'step-count'},'Montando o seu resultado…'));
  const body={quiz:data.quiz,respostas:Object.fromEntries(questions.map(q=>[q.id,answers[q.id]]).filter(([,v])=>v)),origem:origin};
  try{
   const r=await fetch('/quiz/respostas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!r.ok)throw new Error((await r.text()).replace(/^"|"$/g,'')||'Não foi possível ver o resultado.');
   show(await r.json());
  }catch(e){app.replaceChildren(el('p',{class:'err'},e.message||'Não foi possível ver o resultado.'),el('button',{type:'button',class:'back',onclick:render},'Tentar de novo'));}
 }
 const beacon=(code,action)=>{try{navigator.sendBeacon('/quiz/clique',new Blob([JSON.stringify({code,action})],{type:'application/json'}));}catch{}};
 function show({code,result:r,whatsapp,whatsappSignup}){
  const seg=r.segment;
  if(r.kind==='blocked')track('trackCustom','QuizSemSolucao',{content_name:seg},code+':done');
  else if(r.kind==='outro')track('trackCustom','QuizOutroRamo',{},code+':done');
  else if(r.qualified)track('track','Lead',{content_name:'quiz-'+seg,content_category:seg,value:r.value||0,currency:'BRL'},code+':lead');
  else track('trackCustom','QuizPesquisando',{content_name:'quiz-'+seg},code+':done');
  const wa=whatsapp&&el('a',{class:'btn '+(r.salesUrl&&r.kind!=='consultor'?'secondary':'primary'),href:whatsapp,target:'_blank',rel:'noopener',onclick:()=>{beacon(code,'whatsapp');track('track','Contact',{content_name:seg});}},r.kind==='consultor'?'Falar com um consultor no WhatsApp':'Tirar dúvidas no WhatsApp');
  const checkout=()=>track('track','InitiateCheckout',{content_name:seg,content_ids:[r.plan?.name||seg],value:r.value||0,currency:'BRL'},code+':checkout');
  // Padrão: o cadastro começa no WhatsApp (a HELENA manda o link). O site fica num link pequeno, para quem não quer conversar.
  const signup=whatsappSignup&&el('a',{class:'btn primary',href:whatsappSignup,target:'_blank',rel:'noopener',onclick:()=>{beacon(code,'whatsapp');track('track','Contact',{content_name:seg});checkout();}},'Criar minha conta grátis');
  const trial=r.salesUrl&&r.cta&&(signup?el('a',{class:'site-link',href:r.salesUrl,onclick:()=>{beacon(code,'trial');checkout();}},'prefiro me cadastrar pelo site'):el('a',{class:'btn primary',href:r.salesUrl,onclick:()=>{beacon(code,'trial');checkout();}},r.cta));
  app.replaceChildren();
  if(r.kind==='blocked'||r.kind==='outro'){
   app.append(el('div',{class:'card'},el('span',{class:'tag'},r.segmentName),el('h2',{},r.kind==='blocked'?'Ainda não temos a solução certa para o seu ramo':'Vamos ver juntos'),el('p',{},r.message)),wa||el('p',{class:'muted'},'Fale com a equipe pelo site commandweb.net.'));
   return;
  }
  const card=el('div',{class:'card'},el('span',{class:'tag'},r.segmentName+(r.priority?' · '+r.priority:'')));
  if(r.kind==='consultor')card.append(el('h2',{},'CDS Top para o seu supermercado'),el('p',{class:'price'},r.price),el('p',{class:'muted'},r.detail));
  else if(r.plan){
   card.append(el('h2',{},r.kind==='contador'?'O pacote indicado para você':'O plano indicado para você'),el('p',{},el('strong',{},r.plan.name)),el('p',{class:'price'},r.plan.annualMonthly||r.plan.monthly,el('small',{},r.plan.annualMonthly?'/mês no anual':r.kind==='contador'&&/^R\$/.test(r.plan.monthly)&&r.value?'/mês':'')));
   if(r.plan.annualMonthly)card.append(el('p',{class:'muted'},r.plan.annualTotal+' de uma vez, ou '+r.plan.monthly+'/mês no plano mensal'),el('p',{class:'cert'},'+ certificado digital A1 grátis no anual'));
   if(r.plan.annualSaving)card.append(el('p',{class:'save'},'Economize ',el('strong',{},r.plan.annualSaving),' por ano no anual'));
   if(r.plan.limits)card.append(el('p',{class:'muted'},r.plan.limits));
   if(r.plan.detail)card.append(el('p',{class:'muted'},r.plan.detail));
  }else card.append(el('h2',{},'A solução para o seu negócio'),el('p',{},'Veja os planos e valores atuais na página.'));
  if(r.included?.length)card.append(el('ul',{class:'inc'},r.included.map(i=>el('li',{},i))));
  if(r.others?.length)card.append(el('p',{class:'muted'},'Outras opções: '+r.others.map(o=>o.name+' '+o.monthly).join(' · ')));
  if(r.note)card.append(el('p',{class:'note'},r.note));
  app.append(card);
  if(r.trialNote)app.append(el('p',{class:'muted'},r.trialNote));
  if(signup)app.append(signup);else if(r.kind==='consultor'&&wa)app.append(wa);else{if(trial)app.append(trial);if(wa)app.append(wa);}
  if(signup&&trial)app.append(trial);
  app.append(el('p',{class:'muted'},'Código do seu resultado: '+code+'. A equipe já recebe as suas respostas e não precisa perguntar de novo.'));
 }
 render();
})();
