import {relatedHistory} from './related-history.js';
import {TicketOpening} from './ticket-opening.js';
import {Demonstrations} from './demonstrations.js';
import fsPromises from 'node:fs/promises';
import {SupportAssist} from './support-assist.js';
import {CommercialGrowth} from './commercial-growth.js';
import {priceCatalog} from './price-catalog.js';
import {printPage,PagePictures} from './price-print.js';
import {ServerMonitor} from './server-monitor.js';
import {telemetry,accumulate,routeLabel} from './telemetry.js';
import {listAttendances,ticketHistory,listDepartments,saveDepartment,transferTicket} from './tickets.js';
import {connectBusinessApp} from './coexistence.js';
import {MetaAds} from './meta-ads.js';
import {MetaAnalysis} from './meta-analysis.js';
import {Pipeline} from './pipeline.js';
import {Reengagement} from './reengagement.js';
import {QuickReplies} from './quick-replies.js';
import {BrowserPush} from './browser-push.js';
import {ConsultantRouting} from './consultant-routing.js';
import {setConversationClosed} from './conversation-lifecycle.js';
import {ClosureReasons,ReasonValidator} from './closure-reasons.js';
import {YouTubeService,callbackPage} from './youtube.js';
import {createProvider} from './llm.js';
import {attendanceDashboard,dashboardFilters} from './attendance-dashboard.js';
import {Contacts} from './contacts.js';
import {canSeeLead} from './conversation-access.js';
import {AppointmentReminders} from './appointment-reminders.js';
import {Companies} from './companies.js';
import {MetaCosts} from './meta-costs.js';
import crypto from 'node:crypto';
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {loadConfig, assertReady, loadDotEnv} from './config.js';
import {Store} from './store.js';
import {PgStore} from './pg-store.js';
import {PasswordAuth} from './auth.js';
import {AccessGroups,resolveAccess} from './access.js';
import {can,canUseMetaDashboard,requiredPermission,PERMISSION_SECTIONS} from '../shared/access.js';
import {UserAdministration} from './users.js';
import {ConnectionRegistry} from './connections.js';
import {LearningService} from './learning.js';
import {evaluateLead} from './qualification.js';
import {blockingJob} from '../shared/delivery.js';
import {ConversationAccess} from './conversation-access.js';
import {TagService} from './tags.js';
import {MetaConversions} from './meta-conversions.js';
import {TextImprover} from './text-improver.js';
import {HumanFollowup} from './human-followup.js';
import {PresentationAlerts} from './presentation-alerts.js';
import {DailyBrief} from './daily-brief.js';
import {Prospecting} from './prospecting.js';
import {CallingService} from './calling.js';
import {MediaService} from './media.js';
import {CadenceService} from './cadence.js';
import {CrmService} from './crm.js';
import {SimulationService} from './simulation.js';
import {AgendaService} from './agenda.js';
import {WhatsAppClient, verifySignature, extractMessages, extractStatuses} from './whatsapp.js';
import {SalesAgent} from './agent.js';
import {PROVIDERS, providerSettings} from './llm.js';

import {servePanel} from './panel.js';
import {DurableInbox} from './inbox.js';

const MAX_BODY = 1024 * 1024;

export function createApp({config, agent, store:rootStore, inbox:baseInbox, auth, registry, learning, agenda, reminders, simulation, crm, cadence, media, calling, meta, textImprover, reengagement, pipeline, log = console}) {
  const users=auth?new UserAdministration(rootStore,config.publicUrl):null;
  const companies=auth&&rootStore.pool?new Companies(rootStore):null;
  const closureReasons=auth&&rootStore.pool?new ClosureReasons(rootStore.pool):null;
  const reasonValidator=closureReasons&&registry?new ReasonValidator(rootStore.pool,{providerFactory:createProvider,providerFor:async company=>{const c=(await registry.list()).find(x=>x.companyId===company&&x.enabled!==false);return c?(await rootStore.scope(c.id).getConnection()).provider:undefined;}}):null;
  const contacts=rootStore.pool?new Contacts(rootStore):null;
  const metaCosts=registry?new MetaCosts(registry):null;
  const metaAds=registry&&rootStore.pool?new MetaAds(rootStore,registry,registry.config):null;
  const metaAnalysis=metaAds?new MetaAnalysis(metaAds):null;
  const quickReplies=registry&&media?new QuickReplies(rootStore,media):null;
  const push=registry&&rootStore.pool?(registry.push||new BrowserPush(rootStore,registry.config,auth)):null;
  const routing=registry&&rootStore.pool?(registry.routing||new ConsultantRouting(rootStore)):null;const youtube=registry?.youtube||null;
  return async function handler(req, res) {
    let store=rootStore,inbox=baseInbox,access=null,tags=null;
    const url = new URL(req.url, 'http://localhost');
    const started=performance.now();if(telemetry.enabled&&url.pathname!=='/server-monitor')res.once('finish',()=>accumulate(telemetry.requests,JSON.stringify([req.monitorConnectionId||'shared',routeLabel(req.method,url.pathname)]),performance.now()-started,res.statusCode>=500));
    try {
      res.setHeader('Cache-Control', 'no-store');
      if (await servePanel(req, res, url.pathname)) return;
      const growth=registry?.growth;
      const demonstrations=registry?.demonstrations;
      if(req.method==='GET'&&url.pathname==='/demo-player.js'){const script=await fsPromises.readFile(new URL('./demo-player.js',import.meta.url));res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff'});return res.end(script);}
      const demoPage=url.pathname.match(/^\/(demonstracoes|assistir)\/([a-f0-9-]{36})(\/media|\/events)?$/i);
      if(demonstrations&&demoPage){const tracked=demoPage[1]==='assistir',id=demoPage[2];
        if(!demoPage[3]&&req.method==='GET'){const html=await demonstrations.page(id,tracked);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self' https://www.youtube.com https://s.ytimg.com; style-src 'unsafe-inline'; frame-src https://www.youtube-nocookie.com https://www.youtube.com; media-src 'self'; connect-src 'self' https://www.youtube.com; img-src https://i.ytimg.com; frame-ancestors 'none'; base-uri 'none'",'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff'});return res.end(html);}
        if(!tracked&&demoPage[3]==='/media'&&req.method==='GET')return await demonstrations.serveMedia(null,id,req,res,null,true);
        if(tracked&&demoPage[3]==='/events'&&req.method==='POST'){if(req.headers.origin&&req.headers.origin!==new URL(config.publicUrl).origin)return send(res,403,'Origem inválida.');return send(res,200,await demonstrations.event(id,JSON.parse((await readBody(req,1024)).toString())));}
        return send(res,405,'Método não permitido.');
      }

      if(req.method==='GET'&&url.pathname==='/commercial-page.js'){const script=await fsPromises.readFile(new URL('./commercial-page-client.js',import.meta.url));res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff'});return res.end(script);}
      // Quiz público das páginas de anúncio: /quiz (geral) e /quiz/<segmento>.
      if(req.method==='GET'&&url.pathname==='/price-print.js'){const script=await fsPromises.readFile(new URL('./price-print-client.js',import.meta.url));res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});return res.end(script);}
      if(req.method==='GET'&&url.pathname==='/quiz.js'){const script=await fsPromises.readFile(new URL('./quiz-client.js',import.meta.url));res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});return res.end(script);}
      const quizPage=url.pathname.match(/^\/quiz(?:\/([a-z][a-z0-9-]{0,49}))?\/?$/);
      if(quizPage&&growth?.quiz&&(['respostas','clique'].includes(quizPage[1])?req.method==='POST':req.method==='GET')){
       if(req.method==='POST'){
        if(req.headers['sec-fetch-site']==='cross-site'||req.headers.origin&&req.headers.origin!==new URL(config.publicUrl).origin)return send(res,403,'Origem inválida.');
        const body=JSON.parse((await readBody(req,4096)).toString('utf8'));
        return send(res,200,quizPage[1]==='respostas'?await growth.quiz.submit(body):await growth.quiz.click(body));
       }
       const html=await growth.quiz.page(quizPage[1]||'');
       res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self' https://connect.facebook.net; style-src 'unsafe-inline'; img-src 'self' https://www.facebook.com; connect-src 'self' https://www.facebook.com https://connect.facebook.net; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
       return res.end(html);
      }
      const commercialPage=url.pathname.match(/^\/conhecer\/([a-zA-Z0-9-]{1,80})\/([a-z][a-z0-9-]{0,49})(\/events)?$/);
      if(commercialPage&&growth){
       if(commercialPage[3]&&req.method==='POST'){
        if(req.headers['sec-fetch-site']==='cross-site'||req.headers.origin&&req.headers.origin!==new URL(config.publicUrl).origin)return send(res,403,'Origem inválida.');
        return send(res,200,await growth.publicPageEvent(commercialPage[1],commercialPage[2],JSON.parse((await readBody(req,4096)).toString('utf8'))));
       }
       if(!commercialPage[3]&&req.method==='GET'){const html=await growth.publicPage(commercialPage[1],commercialPage[2],url.searchParams.get('commercial_ref'),url.searchParams.get('necessidade')||'');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' https://i.ytimg.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});return res.end(html);}
       return send(res,405,'Método não permitido.');
      }
      const tracking=url.pathname.match(/^\/t\/([a-f0-9-]{36})$/i);
      if(tracking&&req.method==='GET'&&growth){const destination=await growth.redirect(tracking[1]);res.writeHead(302,{Location:destination,'Referrer-Policy':'no-referrer','Cache-Control':'no-store'});return res.end();}
      const productEvent=url.pathname.match(/^\/product-events\/([a-zA-Z0-9-]{1,80})\/([a-z][a-z0-9-]{0,49})$/);
      if(productEvent&&req.method==='POST'&&growth)return send(res,200,await growth.receiveEvent(productEvent[1],productEvent[2],await readBody(req,16384),req.headers));
      // API pública por chave (prospecção ativa): sem sessão, autenticada pela chave da empresa.
      if(url.pathname.startsWith('/api/v1/')){if(!registry?.prospecting)return send(res,503,{error:'Indisponível.'});return registry.prospecting.handleApi(req,res,url,readBody,send);}
      if (auth && await auth.handle(req,res,url,readBody,send)) return;
      if (req.method === 'GET' && url.pathname === '/health') {
        await store.health?.();
        return send(res, 200, {ok: true, mode: config.panelOnly ? 'setup' : 'live', storage: config.databaseUrl ? 'postgresql' : 'json'});
      }
      if (config.panelOnly && url.pathname === '/webhook') return send(res, 503, 'Configure as credenciais para ativar o atendimento.');

      if (req.method === 'GET' && url.pathname === '/webhook') {
        const ok = url.searchParams.get('hub.mode') === 'subscribe' && config.verifyToken && url.searchParams.get('hub.verify_token') === config.verifyToken;
        if (!ok) return send(res, 403, 'forbidden');
        res.writeHead(200, {'Content-Type': 'text/plain'});
        return res.end(url.searchParams.get('hub.challenge') ?? '');
      }

      if (req.method === 'POST' && url.pathname === '/webhook') {
        const raw = await readBody(req,16*1024*1024);
        if(registry){let payload;try{payload=JSON.parse(raw.toString('utf8'));}catch{return send(res,400,'invalid JSON');}await registry.receive(payload,raw,req.headers['x-hub-signature-256']);return send(res,200,'ok');}
        if (!verifySignature(raw, req.headers['x-hub-signature-256'], config.appSecret)) return send(res, 401, 'invalid signature');
        let payload;
        try { payload = JSON.parse(raw.toString('utf8')); } catch { return send(res, 400, 'invalid JSON'); }
        for (const status of extractStatuses(payload, config.phoneNumberId)) await store.recordDelivery(status);
        for (const message of extractMessages(payload, config.phoneNumberId)) {
          if (inbox) await inbox.accept(message);
          else await agent.enqueue(message);
        }
        return send(res, 200, 'ok');
      }

      // Retorno da autorização do Google (YouTube): chega pelo navegador, sem sessão; a validade vem do state assinado.
      if(req.method==='GET'&&url.pathname==='/youtube/callback'){
        if(!youtube)return send(res,404,'not found');
        let page;try{const r=await youtube.callback(url.searchParams);page=callbackPage(true,'O canal '+r.channelTitle+' está ligado à plataforma. Os comentários novos começam a aparecer em alguns minutos.');}catch(error){page=callbackPage(false,error.message);}
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(page);
      }
      const currentUser = auth ? await auth.user(req) : null;
      const authorized = () => auth ? !!currentUser : config.panelToken && req.headers.authorization === `Bearer ${config.panelToken}`;
      if (auth && req.method === 'POST' && !auth.sameOrigin(req)) return send(res,403,'Origem da solicitação inválida.');
      const administrator=!auth||currentUser?.role==='admin';
      const companyId=currentUser?.company_id||'default';
      // Catálogo de preços dos vendedores (operação Command): mesma tabela oficial da HELENA.
      if(url.pathname==='/price-catalog'&&req.method==='GET'){if(!currentUser||!registry?.growth)return send(res,401,'unauthorized');if(companyId!=='default'||!can(currentUser,'conversations.view'))return send(res,403,'Sem acesso ao catálogo.');return send(res,200,priceCatalog(registry.growth.prices,config.publicUrl));}
      // Proposta (um produto) ou tabela completa para imprimir ou salvar em PDF, no visual das páginas.
      if(url.pathname==='/price-catalog/print'&&req.method==='GET'){
        if(!currentUser||!registry?.growth)return send(res,401,'Entre no painel para gerar o PDF.');if(companyId!=='default'||!can(currentUser,'conversations.view'))return send(res,403,'Sem acesso ao catálogo.');
        const id=url.searchParams.get('id')||'';if(id&&!/^[a-z0-9-]{1,50}$/.test(id))return send(res,400,'Produto inválido.');
        const catalog=priceCatalog(registry.growth.prices,config.publicUrl),item=id?catalog.items.find(i=>i.id===id):null;if(id&&!item)return send(res,404,'Produto não encontrado.');
        registry.growth.pagePictures??=new PagePictures();const pictures=await registry.growth.pagePictures.get(item?item.salesUrl:'https://commandweb.net/segmentos');
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://commandweb.net; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
        return res.end(printPage(catalog,{id,pictures,seller:currentUser.name||''}));
      }
      if(url.pathname==='/brief'||url.pathname.startsWith('/brief/')){if(!currentUser||!registry?.brief)return send(res,401,'unauthorized');return registry.brief.handlePanel(req,res,url,readBody,send,currentUser);}
      if(url.pathname.startsWith('/prospecting/')){if(!currentUser||!registry?.prospecting)return send(res,401,'unauthorized');return registry.prospecting.handlePanel(req,res,url,readBody,send,currentUser);}
      if(url.pathname==='/demonstrations'||url.pathname.startsWith('/demonstrations/')){
        if(!currentUser||!registry?.demonstrations)return send(res,401,'unauthorized');
        const library=registry.demonstrations,id=url.searchParams.get('connection')||'default';await library.access(currentUser,id);
        if(url.pathname==='/demonstrations'&&req.method==='GET')return send(res,200,await library.list(id,currentUser));
        if(url.pathname==='/demonstrations/contact'&&req.method==='GET'){const phone=url.searchParams.get('phone');if(!/^\d{8,40}$/.test(phone||''))return send(res,400,'Contato inválido.');return send(res,200,await library.contact(id,phone,currentUser));}
        if(url.pathname==='/demonstrations/template'&&req.method==='GET')return send(res,200,await library.template(id,currentUser));
        if(url.pathname==='/demonstrations/metrics'&&req.method==='GET')return send(res,200,await library.metrics(id,currentUser));
        const item=url.pathname.match(/^\/demonstrations\/([a-f0-9-]{36})(?:\/(upload|publish|process|media|transcript))?$/i);
        if(item&&req.method==='GET'){
          if(item[2]==='media')return await library.serveMedia(id,item[1],req,res,currentUser);
          if(item[2]==='transcript'){if(!administrator)return send(res,403,'Acesso restrito.');const video=await library.detail(id,item[1],currentUser);res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="transcricao.txt"'});return res.end(video.transcript);}
          if(!item[2])return send(res,200,await library.detail(id,item[1],currentUser));
        }
        if(req.method!=='POST')return send(res,405,'Método não permitido.');
        if(item?.[2]==='upload')return send(res,200,await library.upload(id,item[1],req,currentUser,Number(req.headers['x-video-version'])));
        const body=JSON.parse((await readBody(req,400000)).toString());
        if(url.pathname==='/demonstrations/template')return send(res,200,await library.template(id,currentUser,true));
        if(url.pathname==='/demonstrations')return send(res,201,await library.save(id,null,body,currentUser));
        if(item){if(item[2]==='publish')return send(res,200,await library.publish(id,item[1],body,currentUser));if(item[2]==='process')return send(res,200,await library.queue(id,item[1],body,currentUser));if(!item[2])return send(res,200,await library.save(id,item[1],body,currentUser));}
        return send(res,404,'not found');
      }
      if(url.pathname.startsWith('/commercial/')){
        if(!currentUser||!registry?.growth)return send(res,401,'unauthorized');
        const service=registry.growth,id=url.searchParams.get('connection')||'default';await service.assertConnection(currentUser,id);
        if(!(await rootStore.pool.query('SELECT 1 FROM companies WHERE id=$1 AND active',[companyId])).rowCount)return send(res,403,'Empresa pausada.');
        if(url.pathname==='/commercial/catalog'&&req.method==='GET')return send(res,200,await service.products(id));
        if(url.pathname==='/commercial/contact'&&req.method==='GET'){const phone=url.searchParams.get('phone');if(!can(currentUser,'conversations.view')||!/^\d{8,40}$/.test(phone||'')||!canSeeLead(currentUser,await rootStore.scope(id).getLead(phone)))return send(res,403,'Atendimento indisponível.');return send(res,200,await service.summary(id,phone));}
        if(url.pathname==='/commercial/report'&&req.method==='GET'){if(!can(currentUser,'conversations.view'))return send(res,403,'Sem permissão.');return send(res,200,await service.report(id,currentUser));}
        if(url.pathname==='/commercial/telegram'&&req.method==='GET'){if(!administrator)return send(res,403,'Acesso restrito.');return send(res,200,await service.telegramStatus(currentUser));}
        if(req.method!=='POST')return send(res,405,'Método não permitido.');
        const body=JSON.parse((await readBody(req,32768)).toString());
        if(url.pathname==='/commercial/catalog')return send(res,200,await service.saveProduct(id,body,currentUser));
        if(url.pathname==='/commercial/integration')return send(res,200,await service.rotateIntegration(id,body.productId,currentUser));
        if(url.pathname==='/commercial/telegram')return send(res,200,await service.saveTelegram(currentUser,body));
        if(url.pathname==='/commercial/assume'){if(!/^\d{8,40}$/.test(body.phone||''))return send(res,400,'Contato inválido.');return send(res,200,await service.assume(id,body.phone,currentUser));}
        return send(res,404,'not found');
      }
      if(url.pathname==='/server-monitor'){if(!currentUser?.platform_admin||!rootStore.monitor)return send(res,403,'Monitoramento exclusivo do administrador da plataforma.');if(req.method!=='GET')return send(res,405,'Método não permitido.');return send(res,200,await rootStore.monitor.report(url.searchParams.get('days')==='7'?7:1,url.searchParams.get('filterConnection')||null));}
      if(url.pathname.startsWith('/push/')){
        if(!currentUser||!push)return send(res,401,'unauthorized');
        const body=req.method==='POST'?JSON.parse((await readBody(req)).toString()):{};
        if(url.pathname==='/push/status'&&req.method==='POST')return send(res,200,await push.status(currentUser,body.endpoint,auth.cookie(req)));
        if(url.pathname==='/push/subscribe'&&req.method==='POST')return send(res,200,await push.subscribe(currentUser,body,auth.cookie(req)));
        if(url.pathname==='/push/unsubscribe'&&req.method==='POST')return send(res,200,await push.unsubscribe(currentUser,body.endpoint));
        return send(res,404,'not found');
      }
      if(url.pathname==='/me/inbox-connections'){
        if(!currentUser||!registry)return send(res,401,'unauthorized');
        if(req.method!=='POST')return send(res,405,'Método não permitido.');
        const body=JSON.parse((await readBody(req)).toString());
        if(!Array.isArray(body.connections)||body.connections.length>200||body.connections.some(id=>typeof id!=='string'))return send(res,400,'Lista de números inválida.');
        const available=(await registry.list()).filter(c=>c.companyId===companyId&&(administrator||currentUser.connections.includes(c.id))).map(c=>c.id);
        const ids=[...new Set(body.connections)].filter(id=>available.includes(id));
        if(!ids.length)return send(res,400,'Selecione ao menos um número.');
        await rootStore.pool.query("UPDATE users SET inbox_connections=jsonb_set(COALESCE(inbox_connections,'{}'::jsonb),ARRAY[$2::text],$3::jsonb) WHERE id=$1",[currentUser.id,companyId,JSON.stringify(ids)]);
        return send(res,200,{connections:ids});
      }
      if(url.pathname==='/business-hours'||url.pathname==='/handoff/presence'||url.pathname.startsWith('/notifications')){
        if(!currentUser||!routing)return send(res,401,'unauthorized');
        if(url.pathname==='/business-hours'){if(!administrator)return send(res,403,'Somente administradores configuram o expediente.');if(req.method==='GET')return send(res,200,await routing.settings(companyId));if(req.method==='POST')return send(res,200,await routing.save(currentUser,JSON.parse((await readBody(req)).toString())));}
        if(url.pathname==='/handoff/presence'&&req.method==='POST')return send(res,200,await routing.presence(currentUser,JSON.parse((await readBody(req)).toString())));
        if(url.pathname==='/notifications'&&req.method==='GET')return send(res,200,await routing.notifications(currentUser));
        const notification=url.pathname.match(/^\/notifications\/([a-f0-9-]{36})$/i);if(notification&&req.method==='GET'){const item=(await routing.notifications(currentUser,notification[1]))[0];return item?send(res,200,item):send(res,404,'Notificação indisponível nesta empresa ou usuário.');}
        const read=url.pathname.match(/^\/notifications\/([a-f0-9-]{36})\/read$/i);if(read&&req.method==='POST')return send(res,200,await routing.read(currentUser,read[1]));
        return send(res,404,'not found');
      }
      if(companies&&url.pathname.startsWith('/companies')){
        if(!currentUser)return send(res,401,'unauthorized');
        if(url.pathname==='/companies'&&req.method==='GET')return send(res,200,await companies.list(currentUser));
        if(url.pathname==='/companies/select'&&req.method==='POST')return send(res,200,await auth.selectCompany(req,JSON.parse((await readBody(req)).toString()).companyId));
        if(url.pathname==='/companies'&&req.method==='POST')return send(res,201,await companies.save(JSON.parse((await readBody(req)).toString()),currentUser));
        const companyRoute=url.pathname.match(/^\/companies\/([a-zA-Z0-9-]{1,80})$/);
        if(companyRoute&&req.method==='POST')return send(res,200,await companies.save(JSON.parse((await readBody(req)).toString()),currentUser,companyRoute[1]));
        return send(res,404,'not found');
      }
      if(companies&&currentUser&&!(await rootStore.pool.query('SELECT 1 FROM companies WHERE id=$1 AND active',[companyId])).rowCount)return send(res,403,'Empresa suspensa. Selecione outra empresa para continuar.');
      const permission=requiredPermission(url.pathname,req.method);
      if(auth&&currentUser&&permission&&!can(currentUser,permission))return send(res,403,'Seu acesso não permite esta função.');
      if(url.pathname==='/closure-reasons'||url.pathname.startsWith('/closure-reasons/')){
        if(!currentUser||!closureReasons||!registry)return send(res,401,'unauthorized');
        if(url.pathname==='/closure-reasons'&&req.method==='GET')return send(res,200,await closureReasons.list(companyId,administrator&&url.searchParams.get('all')==='1'));
        if(url.pathname==='/closure-reasons/report'&&req.method==='GET'){
          if(!can(currentUser,'reports.view'))return send(res,403,'Seu acesso não permite esta função.');
          const {from,to}=reportPeriod(url),asked=(url.searchParams.get('connections')||'').split(',').filter(Boolean);
          const ids=(await registry.list()).filter(c=>c.companyId===companyId&&(administrator||currentUser.connections.includes(c.id))&&asked.includes(c.id)).map(c=>c.id);
          const filters=dashboardFilters(url),page=Number(url.searchParams.get('page')||1);
          return send(res,200,await closureReasons.report(ids,from,to,{...filters,includeDetails:true,page,viewer:currentUser}));
        }
        if(url.pathname==='/closure-reasons/validated'&&req.method==='POST'){if(!can(currentUser,'closure-reasons.create')||!reasonValidator)return send(res,403,'Seu acesso não permite cadastrar motivos.');const body=JSON.parse((await readBody(req)).toString());return send(res,200,await reasonValidator.create(companyId,body.name));}
        if(!administrator)return send(res,403,'Somente administradores configuram os motivos de finalização.');
        if(req.method!=='POST')return send(res,405,'Método não permitido.');
        const body=JSON.parse((await readBody(req)).toString()),item=url.pathname.match(/^\/closure-reasons\/([0-9a-f-]{36})$/i);
        if(url.pathname==='/closure-reasons/settings')return send(res,200,await closureReasons.setRequired(companyId,body.required));
        if(url.pathname==='/closure-reasons'||item)return send(res,200,await closureReasons.save(companyId,body,item?.[1]||null));
        return send(res,404,'not found');
      }
      if(url.pathname==='/contacts'||url.pathname.startsWith('/contacts/')){
        if(!currentUser||!registry||!contacts)return send(res,401,'unauthorized');
        const available=(await registry.list()).filter(c=>c.companyId===companyId&&(administrator||currentUser.connections.includes(c.id)));
        if(url.pathname==='/contacts'&&req.method==='GET')return send(res,200,{...await contacts.list(currentUser,available,{q:url.searchParams.get('q')||'',connectionId:url.searchParams.get('connection')||'',limit:url.searchParams.get('limit'),offset:url.searchParams.get('offset')}),connections:available.map(c=>({id:c.id,name:c.name,color:c.color}))});
        if(req.method!=='POST')return send(res,405,'Método não permitido.');
        const body=JSON.parse((await readBody(req)).toString());
        if(!available.some(c=>c.id===body.connectionId))return send(res,400,'Escolha um número disponível.');
        if(['/contacts/open-preview','/contacts/open-and-send'].includes(url.pathname)){if(!reengagement||!cadence)return send(res,503,'Envio por modelo indisponível.');const opening=new TicketOpening(rootStore,registry,reengagement,cadence,auth);return send(res,200,url.pathname==='/contacts/open-preview'?await opening.preview(body,currentUser):await opening.start(body,currentUser));}
        if(url.pathname==='/contacts/improve-opening'){if(!textImprover)return send(res,503,'Melhoria com IA indisponível.');if(!can(currentUser,'messages.send'))return send(res,403,'Seu acesso não permite enviar mensagens.');return send(res,200,await textImprover.improveOpening(body.connectionId,body,currentUser));}
        if(url.pathname==='/contacts/save')return send(res,200,await contacts.save(body.connectionId,body,currentUser));
        if(url.pathname==='/contacts/import')return send(res,200,await contacts.import(body.connectionId,body.contacts,currentUser));
        const phone=String(body.phone||'');if(!/^\d{8,40}$/.test(phone))return send(res,400,'Contato inválido.');
        if(!canSeeLead(currentUser,await rootStore.scope(body.connectionId).getLead(phone)))return send(res,403,'Seu acesso não permite este contato.');
        if(url.pathname==='/contacts/rename'){const lead=await contacts.rename(body.connectionId,phone,body.name,currentUser);if(crm)crm.enqueue(body.connectionId,phone).catch(()=>{});return send(res,200,lead);}
        if(url.pathname==='/contacts/open'){const runtime=await registry.runtime(body.connectionId);return send(res,200,await contacts.open(body.connectionId,phone,currentUser,runtime?.inbox?.jobs||{}));}
        return send(res,404,'not found');
      }
      if(url.pathname==='/reports/attendance'&&req.method==='GET'){
        if(!currentUser||!registry||!rootStore.pool)return send(res,401,'unauthorized');
        if(!can(currentUser,'reports.view'))return send(res,403,'Seu acesso não permite esta função.');
        const {from,to}=reportPeriod(url),filters=dashboardFilters(url);
        const available=(await registry.list()).filter(c=>c.companyId===companyId&&(administrator||currentUser.connections.includes(c.id)));
        const chosen=filters.connections.length?available.filter(c=>filters.connections.includes(c.id)):available;
        return send(res,200,{...await attendanceDashboard(rootStore.pool,{companyId,connections:chosen,from,to,departmentId:filters.departmentId,userId:administrator?filters.userId:currentUser.id}),available:available.map(c=>({id:c.id,name:c.name,color:c.color})),restricted:!administrator});
      }
      if(pipeline&&/^\/pipeline(?:\/|$)/.test(url.pathname)){
        if(!currentUser)return send(res,401,'unauthorized');
        if(url.pathname==='/pipeline'&&req.method==='GET')return send(res,200,await pipeline.list(currentUser,{status:url.searchParams.get('status'),search:url.searchParams.get('search'),owner:url.searchParams.get('owner'),connection:url.searchParams.get('connection')}));
        if(url.pathname==='/pipeline'&&req.method==='POST')return send(res,201,await pipeline.save(JSON.parse((await readBody(req)).toString()),currentUser));
        if(url.pathname==='/pipeline/stages'&&req.method==='POST')return send(res,200,await pipeline.stages(JSON.parse((await readBody(req)).toString()),currentUser));
        const opportunity=url.pathname.match(/^\/pipeline\/([a-f0-9-]{36})(\/notes)?$/i);
        if(opportunity&&req.method==='GET'&&!opportunity[2])return send(res,200,await pipeline.detail(opportunity[1],currentUser));
        if(opportunity&&req.method==='POST')return send(res,200,opportunity[2]?await pipeline.note(opportunity[1],JSON.parse((await readBody(req)).toString()),currentUser):await pipeline.save(JSON.parse((await readBody(req)).toString()),currentUser,opportunity[1]));
        return send(res,404,'not found');
      }
      if(/^\/meta-ads(?:\/|$)/.test(url.pathname)){
        if(!authorized())return send(res,401,'unauthorized');
        if(!metaAds||!currentUser)return send(res,503,'Configure as empresas e conexões.');
        if(url.pathname==='/meta-ads/analysis'&&req.method==='POST'){
          if(!canUseMetaDashboard(currentUser,'analysis'))return send(res,403,'Seu acesso não permite analisar campanhas.');
          const body=JSON.parse((await readBody(req,3*1024*1024)).toString());
          return send(res,200,await metaAnalysis.chat(currentUser,body));
        }
        if(url.pathname==='/meta-ads'&&req.method==='GET')return send(res,200,await metaAds.report(currentUser,{from:url.searchParams.get('from'),to:url.searchParams.get('to'),connections:(url.searchParams.get('connections')||'').split(',').filter(Boolean)}));
        if(!administrator)return send(res,403,'Somente administradores configuram a conta de anúncios.');
        if(url.pathname==='/meta-ads/settings'&&req.method==='GET')return send(res,200,await metaAds.settings(currentUser));
        if(url.pathname==='/meta-ads/settings'&&req.method==='POST')return send(res,200,await metaAds.save(currentUser,JSON.parse((await readBody(req)).toString())));
        if(url.pathname==='/meta-ads/campaigns'&&req.method==='GET')return send(res,200,await metaAds.campaigns(currentUser));
        if(url.pathname==='/meta-ads/scopes'&&req.method==='POST')return send(res,200,await metaAds.saveScopes(currentUser,JSON.parse((await readBody(req)).toString())));
        if(url.pathname==='/meta-ads/accounts'&&req.method==='GET')return send(res,200,await metaAds.accounts(currentUser,url.searchParams.get('connectionId')));
        return send(res,404,'not found');
      }
      if(url.pathname==='/meta-costs'&&req.method==='GET'){
        if(!authorized())return send(res,401,'unauthorized');
        if(!administrator&&!canUseMetaDashboard(currentUser))return send(res,403,'Seu acesso não permite consultar o Dashboard Meta.');
        if(!metaCosts)return send(res,503,'Configure as conexões para consultar os custos.');
        const ids=(url.searchParams.get('connections')||'').split(',').filter(Boolean);
        if(url.searchParams.get('summary')==='detail')return send(res,200,await metaCosts.detailed({from:url.searchParams.get('from'),to:url.searchParams.get('to'),connections:ids,companyId:companies?companyId:undefined,allowedConnections:administrator?undefined:currentUser.connections||[]}));
        if(url.searchParams.get('summary')==='month')return send(res,200,await metaCosts.monthly({connections:ids,companyId:companies?companyId:undefined,allowedConnections:administrator?undefined:currentUser.connections||[]}));
        return send(res,200,await metaCosts.report({from:url.searchParams.get('from'),to:url.searchParams.get('to'),connections:ids,companyId:companies?companyId:undefined,allowedConnections:administrator?undefined:currentUser.connections||[]}));
      }
      if(auth&&currentUser&&url.pathname.startsWith('/access-groups')){
        if(!administrator)return send(res,403,'Apenas administradores podem gerenciar acessos.');
        const groups=new AccessGroups(rootStore);
        if(url.pathname==='/access-groups/catalog'&&req.method==='GET')return send(res,200,PERMISSION_SECTIONS);
        if(url.pathname==='/access-groups'&&req.method==='GET')return send(res,200,await groups.list(companyId));
        if(url.pathname==='/access-groups'&&req.method==='POST')return send(res,201,await groups.save(JSON.parse((await readBody(req)).toString()),currentUser));
        const match=url.pathname.match(/^\/access-groups\/([a-f0-9-]{36})$/i);if(match&&req.method==='POST')return send(res,200,await groups.save(JSON.parse((await readBody(req)).toString()),currentUser,match[1]));
        return send(res,404,'not found');
      }
      if(users&&url.pathname.startsWith('/users')){
        if(!currentUser)return send(res,401,'unauthorized');
        if(!administrator)return send(res,403,'Apenas administradores podem gerenciar usuários.');
        if(url.pathname==='/users'&&req.method==='GET')return send(res,200,await users.list(companyId,currentUser));
        if(url.pathname==='/users'&&req.method==='POST')return send(res,201,await users.save(JSON.parse((await readBody(req)).toString()),currentUser));
        const userRoute=url.pathname.match(/^\/users\/([a-f0-9-]{36})(\/invitation)?$/i);
        if(userRoute&&req.method==='POST')return send(res,200,userRoute[2]?await users.reset(userRoute[1],currentUser):await users.save(JSON.parse((await readBody(req)).toString()),currentUser,userRoute[1]));
        return send(res,404,'not found');
      }
      if(currentUser && req.method==='POST')await store.audit('operator_request',currentUser.id,{path:url.pathname});

      if(registry){
        if(!authorized())return send(res,401,'unauthorized');
        if(url.pathname==='/connections/business-app'){
          if(!administrator)return send(res,403,'Apenas administradores conectam números.');
          if(req.method==='GET')return send(res,200,{appId:config.signupAppId,configId:config.signupConfigId,version:config.graphVersion});
          if(req.method==='POST')return send(res,201,await connectBusinessApp(registry,JSON.parse((await readBody(req)).toString()),companyId));
        }
        if(url.pathname==='/connections' && req.method==='GET'){
          const all=(await registry.list()).filter(c=>c.companyId===companyId);
          return send(res,200,administrator?all:all.filter(c=>currentUser.connections.includes(c.id)).map(c=>can(currentUser,'connections.manage')?c:({id:c.id,name:c.name,color:c.color,displayPhone:c.displayPhone,enabled:c.enabled,provider:c.provider,channel:c.channel})));
        }
        if(url.pathname==='/connections' && req.method==='POST'&&!administrator)return send(res,403,'A criação e edição de conexões exige administrador.');
        if(url.pathname==='/connections' && req.method==='POST')return send(res,200,await registry.save(JSON.parse((await readBody(req)).toString()),companyId));
        const activate=url.pathname.match(/^\/connections\/([a-zA-Z0-9-]+)\/activate$/);
        if(activate&&req.method==='POST'&&!administrator&&!currentUser.connections.includes(activate[1]))return send(res,403,'Você não tem acesso a esta conexão.');
        if(activate&&req.method==='POST'){if(companies)await companies.assertConnection(companyId,activate[1]);}
        if(activate&&req.method==='POST')return send(res,200,await registry.activate(activate[1]));
        const youtubeConnect=url.pathname.match(/^\/connections\/([a-zA-Z0-9-]+)\/youtube$/);
        if(youtubeConnect&&req.method==='POST'){if(!youtube)return send(res,404,'not found');if(!administrator&&!currentUser.connections.includes(youtubeConnect[1]))return send(res,403,'Você não tem acesso a esta conexão.');if(companies)await companies.assertConnection(companyId,youtubeConnect[1]);return send(res,200,{url:await youtube.authorizeUrl(youtubeConnect[1],currentUser?.id)});}
        if(url.pathname==='/contexts'&&req.method==='GET')return send(res,200,administrator?await store.listContexts(companyId):(await store.listContexts(companyId)).filter(c=>false));
        if(url.pathname==='/contexts'&&req.method==='POST'){
          if(!administrator)return send(res,403,'Gerenciar contextos compartilhados exige administrador.');
          const body=JSON.parse((await readBody(req)).toString());
          if(typeof body.name!=='string'||!body.name.trim()||body.name.length>100)return send(res,400,'Informe um nome para o contexto com até 100 caracteres.');
          if(typeof body.body!=='string'||!body.body.trim())return send(res,400,'Preencha as instruções do contexto.');
          if(body.body.length>120000)return send(res,400,'O contexto excede o limite de 120.000 caracteres. Reduza o texto antes de salvar.');
          if(body.id&&(typeof body.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(body.id)))return send(res,400,'Identificador inválido.');
          return send(res,200,await store.saveContext(body.id,body.name.trim(),body.body,'operator',companyId));
        }
        if(url.pathname==='/departments'){if(req.method==='GET')return send(res,200,await listDepartments(rootStore,companyId));if(req.method==='POST')return send(res,200,await saveDepartment(rootStore,companyId,JSON.parse((await readBody(req)).toString())));}
        const connectionId=url.searchParams.get('connection')||(companies?(await registry.list()).find(c=>c.companyId===companyId)?.id:'default')||'default';
        if(!administrator&&!currentUser.connections.includes(connectionId))return send(res,403,'Você não tem acesso a esta conexão.');
        if(companies)await companies.assertConnection(companyId,connectionId);
        req.monitorConnectionId=connectionId;const runtime=await registry.runtime(connectionId);store=runtime.store;inbox=runtime.inbox;
        access=new ConversationAccess(store,currentUser);tags=new TagService(store);
        const phoneRoute=url.pathname.match(/^\/(?:leads|conversations)\/(\d+)(?:\/|$)/);
        if(phoneRoute)await access.assert(phoneRoute[1]);
        const youtubeRoute=url.pathname.match(/^\/leads\/(\d+)\/youtube(?:\/([\w-]{5,120})\/(reply|discard))?$/);
        if(youtubeRoute){if(!youtube)return send(res,404,'not found');if(!youtubeRoute[2]&&req.method==='GET')return send(res,200,await youtube.pending(connectionId,youtubeRoute[1]));if(youtubeRoute[2]&&req.method==='POST'){const body=JSON.parse((await readBody(req)).toString()||'{}');return send(res,200,youtubeRoute[3]==='reply'?await youtube.reply(connectionId,youtubeRoute[1],youtubeRoute[2],body.text,currentUser):await youtube.discard(connectionId,youtubeRoute[1],youtubeRoute[2]));}return send(res,405,'Método não permitido.');}
        if(url.pathname.startsWith('/learning')&&!administrator)return send(res,403,'Análises de toda a conexão são exclusivas de administradores para preservar os atendimentos reservados.');
        const bodyPhoneRoutes=['/calls/start','/calls/permission','/crm/retry','/crm/deals/review'];
        if(req.method==='POST'&&bodyPhoneRoutes.includes(url.pathname)){const body=JSON.parse((await readBody(req)).toString());await access.assert(body.phone);}
        if(req.method==='GET'&&['/calls/permission','/agenda/bookings'].includes(url.pathname)&&url.searchParams.get('phone'))await access.assert(url.searchParams.get('phone'));
        const guardedCall=url.pathname.match(/^\/calls\/([a-f0-9-]{36})\//i);
        if(guardedCall&&calling){const row=(await store.pool.query('SELECT phone FROM whatsapp_calls WHERE connection_id=$1 AND id=$2',[connectionId,guardedCall[1]])).rows[0];if(row)await access.assert(row.phone);}
        const guardedReview=url.pathname.match(/^\/agenda\/review\/([a-f0-9-]{36})$/i);
        if(guardedReview){const row=(await store.pool.query('SELECT phone FROM agenda_bookings WHERE connection_id=$1 AND id=$2',[connectionId,guardedReview[1]])).rows[0];if(row)await access.assert(row.phone);}
        if(url.pathname.startsWith('/quick-replies')){
          if(!currentUser||!quickReplies)return send(res,503,'Mensagens rápidas exigem usuário autenticado e armazenamento de arquivos.');
          if(url.pathname==='/quick-replies'&&req.method==='GET')return send(res,200,await quickReplies.list(connectionId,currentUser));
          if(url.pathname==='/quick-replies'&&req.method==='POST')return send(res,201,await quickReplies.save(connectionId,currentUser,JSON.parse((await readBody(req)).toString())));
          if(url.pathname==='/quick-replies/upload'&&req.method==='POST'){let meta;try{meta=JSON.parse(decodeURIComponent(req.headers['x-media-meta']||''));}catch{return send(res,400,'Metadados do arquivo inválidos.');}return send(res,201,await quickReplies.upload(connectionId,currentUser,meta,req));}
          const item=url.pathname.match(/^\/quick-replies\/([a-f0-9-]{36})(\/remove)?$/i);if(item&&req.method==='POST'){const body=JSON.parse((await readBody(req)).toString());return send(res,200,item[2]?await quickReplies.remove(connectionId,currentUser,item[1],body.version):await quickReplies.save(connectionId,currentUser,body,item[1]));}
          return send(res,404,'not found');
        }
        if(url.pathname==='/tags'&&req.method==='GET')return send(res,200,await tags.list());
        if(url.pathname==='/tags'&&req.method==='POST')return send(res,201,await tags.create(JSON.parse((await readBody(req)).toString())));
        const leadTags=url.pathname.match(/^\/leads\/(\d+)\/tags$/);
        if(leadTags&&req.method==='POST'){const body=JSON.parse((await readBody(req)).toString());await tags.assign(leadTags[1],body.tagIds);await store.audit('lead_tags_updated',currentUser?.id||null,{phone:leadTags[1],tagIds:body.tagIds});return send(res,200,{ok:true});}

        if(url.pathname.startsWith('/calls')){
          if(!auth||!calling||!currentUser)return send(res,503,'Ligações exigem uma sessão autenticada e PostgreSQL.');
          if(url.pathname==='/calls/settings'&&req.method==='GET')return send(res,200,await calling.settings(connectionId));
          if(url.pathname==='/calls/settings'&&req.method==='POST')return send(res,200,await calling.configure(connectionId,JSON.parse((await readBody(req)).toString()).enabled));
          if(url.pathname==='/calls'&&req.method==='GET')return send(res,200,await access.filter(await calling.list(connectionId,currentUser,url.searchParams.get('clientId'))));
          if(url.pathname==='/calls/permission'&&req.method==='GET')return send(res,200,await calling.permission(connectionId,url.searchParams.get('phone')));
          const body=req.method==='POST'?JSON.parse((await readBody(req)).toString()):{};
          if(url.pathname==='/calls/permission'&&req.method==='POST')return send(res,200,await calling.requestPermission(connectionId,body.phone,currentUser));
          if(url.pathname==='/calls/start'&&req.method==='POST')return send(res,200,await calling.start(connectionId,body,currentUser));
          const callRoute=url.pathname.match(/^\/calls\/([a-f0-9-]{36})\/(claim|accept|reject|terminate|heartbeat)$/i);
          if(callRoute&&req.method==='POST')return send(res,200,await calling.action(connectionId,callRoute[1],callRoute[2],body,currentUser));
          return send(res,404,'not found');
        }

        if(url.pathname==='/attendances'&&req.method==='GET'){const items=await listAttendances(store,currentUser),decorated=await tags.decorate(Object.fromEntries(items.map(t=>[t.telefone,t])));return send(res,200,items.map(t=>({...t,tags:decorated[t.telefone]?.tags||[]})));}
        const ticketRoute=url.pathname.match(/^\/leads\/(\d+)\/tickets$/);
        if(ticketRoute&&req.method==='GET')return send(res,200,await ticketHistory(store,ticketRoute[1]));
        if(url.pathname==='/ticket-departments'&&req.method==='GET')return send(res,200,(await listDepartments(store,companyId,connectionId)).filter(d=>d.active));
        if(url.pathname==='/attendants'&&req.method==='GET'){
          const candidates=(await rootStore.pool.query("SELECT id FROM users WHERE active AND password_hash IS NOT NULL AND company_id=$1 ORDER BY name,email",[companyId])).rows,allowed=[];
          for(const c of candidates){const person=await auth.identity(c.id);if(person&&(person.company_id||'default')===companyId&&(person.role==='admin'||person.connections.includes(connectionId))&&can(person,'messages.send'))allowed.push({id:person.id,name:person.name||person.email});}
          return send(res,200,allowed);
        }
        const conversationState=url.pathname.match(/^\/leads\/(\d+)\/conversation-state$/);
        if(conversationState&&req.method==='POST'){if(!currentUser)return send(res,401,'unauthorized');const body=JSON.parse((await readBody(req)).toString());return send(res,200,await setConversationClosed(store,conversationState[1],body.closed,currentUser,inbox?.jobs,body.ticketId,body.reasonIds,body.note));}
        const transfer=url.pathname.match(/^\/leads\/(\d+)\/transfer$/);
        if(transfer&&req.method==='POST'){
          const body=JSON.parse((await readBody(req)).toString()),person=/^[-a-f0-9]{36}$/i.test(body.userId||'')?await auth.identity(body.userId):null;
          if(body.userId&&(!person||(person.company_id||'default')!==companyId||!(await rootStore.pool.query('SELECT 1 FROM users WHERE id=$1 AND password_hash IS NOT NULL',[person?.id])).rowCount||!(person.role==='admin'||person.connections.includes(connectionId))||!can(person,'messages.send')))return send(res,400,'Escolha um atendente ativo com acesso à conexão e permissão de resposta.');
          const result=await transferTicket(store,transfer[1],body,person,currentUser);if(cadence)await cadence.stop(connectionId,transfer[1],'Transferido para atendente humano');return send(res,200,result);
        }
        const avatarRoute=url.pathname.match(/^\/leads\/(\d+)\/(avatar|avatar-upload)$/);
        if(media&&avatarRoute&&req.method==='POST'){
          const phone=avatarRoute[1];if(!await store.getLead(phone))return send(res,404,'Contato não encontrado.');
          if(avatarRoute[2]==='avatar-upload'){let meta;try{meta=JSON.parse(decodeURIComponent(req.headers['x-media-meta']||''));}catch{return send(res,400,'Foto inválida.');}if(!['image/jpeg','image/png'].includes(meta.mime))return send(res,400,'Escolha uma foto JPG ou PNG.');const a=await media.outgoing(connectionId,phone,{...meta,caption:''},req);return send(res,201,{id:a.id});}
          const body=JSON.parse((await readBody(req)).toString());if(body.attachmentId!==null){if(typeof body.attachmentId!=='string'||!/^[-a-f0-9]{36}$/i.test(body.attachmentId))return send(res,400,'Foto inválida.');const a=await media.get(body.attachmentId,connectionId);if(a.phone!==phone||a.kind!=='image'||a.state!=='ready')return send(res,400,'Foto incompatível com o contato.');}
          await store.updateLead(phone,{avatarAttachmentId:body.attachmentId||false});return send(res,200,{ok:true});
        }
        const fileRoute=url.pathname.match(/^\/media\/([a-f0-9-]{36})$/i);if(media&&fileRoute&&req.method==='GET'){await access.assert((await media.get(fileRoute[1],connectionId)).phone);return await media.serve(req,res,fileRoute[1],connectionId);}
        const uploadRoute=url.pathname.match(/^\/leads\/(\d+)\/media$/);if(media&&uploadRoute&&req.method==='POST'){if(blockingJob(inbox?.jobs,uploadRoute[1]))return send(res,409,'Há um envio anterior sem confirmação. Confira a pendência deste contato antes de enviar outro anexo.');const lead=await store.getLead(uploadRoute[1]);if(lead?.conversationClosed)return send(res,409,'Reabra a conversa antes de enviar anexos.');if(!lead||lead.optedOut)return send(res,409,'Contato ausente ou bloqueado.');const events=await store.getEvents(uploadRoute[1]);if(!events.some(e=>e.direction==='in'&&Date.now()-Date.parse(e.at)<86400000))return send(res,409,'Janela de atendimento encerrada para envio de anexo.');let meta;try{meta=JSON.parse(decodeURIComponent(req.headers['x-media-meta']||''));}catch{return send(res,400,'Metadados do anexo inválidos.');}const a=await media.outgoing(connectionId,uploadRoute[1],meta,req);await inbox.accept({id:'media-'+a.id,from:uploadRoute[1],manual:true,operator:currentUser?{id:currentUser.id,name:currentUser.name||currentUser.email,administrator}:undefined,attachmentId:a.id,text:a.caption||'Anexo: '+a.name});return send(res,202,{ok:true,id:a.id});}
        const reengageRoute=url.pathname.match(/^\/leads\/(\d+)\/reengage$/);
        if(reengagement&&reengageRoute){if(!currentUser)return send(res,401,'unauthorized');if(req.method==='GET')return send(res,200,await reengagement.preview(connectionId,reengageRoute[1],currentUser));if(req.method==='POST')return send(res,202,await reengagement.enqueue(connectionId,reengageRoute[1],JSON.parse((await readBody(req)).toString()),currentUser));}
        if(reminders&&url.pathname==='/agenda/reminders/settings'&&req.method==='GET')return send(res,200,await reminders.settings(connectionId));
        if(reminders&&url.pathname==='/agenda/reminders/settings'&&req.method==='POST')return send(res,200,await reminders.configure(connectionId,JSON.parse((await readBody(req)).toString()),currentUser?.id||null));
        if(reminders&&url.pathname==='/agenda/reminders'&&req.method==='GET')return send(res,200,await access.filter(await reminders.list(connectionId)));
        if(cadence&&url.pathname==='/cadence/settings'&&req.method==='GET')return send(res,200,await cadence.settings(connectionId));
        if(cadence&&url.pathname==='/cadence/settings'&&req.method==='POST')return send(res,200,await cadence.save(connectionId,JSON.parse((await readBody(req)).toString()),currentUser?.id||null));
        if(cadence&&url.pathname==='/cadence/templates'&&req.method==='GET')return send(res,200,await cadence.templates(connectionId,url.searchParams.get('includeDynamic')==='true'));
        if(cadence&&url.pathname==='/cadence/queue'&&req.method==='GET')return send(res,200,await access.filter(await cadence.list(connectionId)));
        if(crm&&url.pathname==='/crm/deals/settings'&&req.method==='GET')return send(res,200,await crm.deals.settings(connectionId));
        if(crm&&url.pathname==='/crm/deals/settings'&&req.method==='POST')return send(res,200,await crm.deals.save(connectionId,JSON.parse((await readBody(req)).toString()),currentUser?.id||null));
        if(crm&&url.pathname==='/crm/deals/catalog'&&req.method==='GET')return send(res,200,await crm.deals.catalog(connectionId));
        if(crm&&url.pathname==='/crm/deals/review'&&req.method==='POST'){const body=JSON.parse((await readBody(req)).toString());return send(res,200,await crm.deals.review(connectionId,body.phone,body,currentUser?.id||null));}
        const dealRoute=url.pathname.match(/^\/leads\/(\d+)\/deal(\/refresh|\/finish)?$/);if(crm&&dealRoute){if(req.method==='GET'&&!dealRoute[2])return send(res,200,await crm.deals.link(connectionId,dealRoute[1]));if(req.method==='POST'&&dealRoute[2]==='/refresh')return send(res,200,await crm.deals.refresh(connectionId,dealRoute[1]));if(req.method==='POST'&&dealRoute[2]==='/finish'){const result=await crm.deals.finish(connectionId,dealRoute[1],JSON.parse((await readBody(req)).toString()),currentUser?.id||null);if(cadence)await cadence.stop(connectionId,dealRoute[1],'Negócio encerrado no CRM');return send(res,200,result);}}
        if(crm&&url.pathname==='/crm/settings'&&req.method==='GET')return send(res,200,await crm.publicSettings(connectionId));
        if(crm&&url.pathname==='/crm/settings'&&req.method==='POST')return send(res,200,await crm.save(connectionId,JSON.parse((await readBody(req)).toString()),currentUser?.id||null));
        if(crm&&url.pathname==='/crm/sync'&&req.method==='GET')return send(res,200,await access.filter(await crm.list(connectionId)));
        if(crm&&url.pathname==='/crm/retry'&&req.method==='POST'){const body=JSON.parse((await readBody(req)).toString());if(!/^\d{8,20}$/.test(body.phone||''))return send(res,400,'Telefone inválido.');return send(res,200,await crm.retry(connectionId,body.phone,currentUser?.id||null));}
        if(simulation&&url.pathname==='/simulation/state'&&req.method==='GET')return send(res,200,await simulation.state(url.searchParams.get('sessionId'),connectionId,currentUser?.id||'token-admin'));
        if(simulation&&url.pathname==='/simulation/crm-retry'&&req.method==='POST'){const body=JSON.parse((await readBody(req)).toString());if(!/^\d{10,15}$/.test(body.phone||''))return send(res,400,'Telefone inválido.');return send(res,200,await simulation.retryTestCrm(connectionId,body.phone,currentUser?.id));}
        if(simulation&&url.pathname==='/simulation/crm-records'&&req.method==='GET')return send(res,200,await simulation.testCrmRecords(connectionId));
        if(simulation&&url.pathname==='/simulation/start'&&req.method==='POST')return send(res,200,await simulation.start(connectionId,currentUser?.id||'token-admin',JSON.parse((await readBody(req)).toString())));
        if(simulation&&url.pathname==='/simulation/real-bookings'&&req.method==='GET')return send(res,200,await simulation.realBookings(connectionId));
        const testReview=url.pathname.match(/^\/simulation\/real-review\/([a-f0-9-]{36})$/i);if(simulation&&testReview&&req.method==='POST')return send(res,200,await simulation.reviewReal(connectionId,testReview[1],JSON.parse((await readBody(req)).toString()),currentUser?.id));
        if(simulation&&url.pathname==='/simulation/message'&&req.method==='POST'){const body=JSON.parse((await readBody(req)).toString());return send(res,200,await simulation.message(body.sessionId,connectionId,currentUser?.id||'token-admin',body.text));}
        if(agenda&&url.pathname==='/agenda/settings'&&req.method==='GET')return send(res,200,await agenda.publicSettings(connectionId));
        if(agenda&&url.pathname==='/agenda/settings'&&req.method==='POST')return send(res,200,await agenda.save(connectionId,JSON.parse((await readBody(req)).toString()),currentUser?.id||null));
        if(agenda&&url.pathname==='/agenda/catalog'&&req.method==='GET')return send(res,200,await agenda.catalog(connectionId));
        if(agenda&&url.pathname==='/agenda/bookings'&&req.method==='GET')return send(res,200,await access.filter(await agenda.bookings(connectionId,url.searchParams.get('phone'))));
        const agendaReview=url.pathname.match(/^\/agenda\/review\/([a-f0-9-]{36})$/i);
        if(agenda&&agendaReview&&req.method==='POST')return send(res,200,await agenda.review(connectionId,agendaReview[1],JSON.parse((await readBody(req)).toString()),currentUser?.id||null));
        const qualification=url.pathname.match(/^\/leads\/(\d+)\/qualify$/);
        const improveText=url.pathname.match(/^\/leads\/(\d+)\/improve-text$/);
        if(textImprover&&improveText&&req.method==='POST'){
          const result=await textImprover.improve(connectionId,improveText[1],JSON.parse((await readBody(req)).toString()),currentUser);
          if(auth){const latest=await auth.user(req);if(!latest||!can(latest,'messages.send')||latest.role!=='admin'&&!latest.connections.includes(connectionId))return send(res,403,'Seu acesso mudou. A sugestão não foi aplicada.');await new ConversationAccess(store,latest).assert(improveText[1]);}
          return send(res,200,result);
        }
        if(meta&&url.pathname==='/meta/settings'){
          if(!administrator)return send(res,403,'A integração com anúncios exige administrador.');
          if(req.method==='GET')return send(res,200,await meta.settings(connectionId));
          if(req.method==='POST')return send(res,200,await meta.configure(connectionId,JSON.parse((await readBody(req)).toString()),currentUser));
        }
        const metaLead=url.pathname.match(/^\/leads\/(\d+)\/(meta|sales-qualification|meta-purchase)$/);
        if(meta&&metaLead){
          if(req.method==='GET'&&metaLead[2]==='meta')return send(res,200,await meta.contact(connectionId,metaLead[1]));
          if(req.method==='POST'&&metaLead[2]==='meta-purchase')return send(res,200,await meta.purchase(connectionId,metaLead[1],currentUser));
          if(req.method==='POST'&&metaLead[2]==='sales-qualification'){
            const body=JSON.parse((await readBody(req)).toString());const updated=await meta.classify(connectionId,metaLead[1],body,currentUser);
            if(cadence&&body.status==='disqualified')await cadence.stop(connectionId,metaLead[1],'Lead descartado pela equipe');
            return send(res,200,updated);
          }
        }
        if(qualification&&req.method==='POST')return send(res,200,await evaluateLead(store,qualification[1]));
        const leadState=url.pathname.match(/^\/leads\/(\d+)\/state$/);
        if(leadState&&req.method==='POST'){
          const body=JSON.parse((await readBody(req)).toString());
          if(body.temperatura!==undefined&&!['quente','morno','frio','nao_classificado'].includes(body.temperatura)||body.resultado!==undefined&&!['aberto','apresentacao_solicitada','apresentacao_agendada','ganho','perdido'].includes(body.resultado))return send(res,400,'Classificação inválida.');
          if(body.cadenceConsent!==undefined&&typeof body.cadenceConsent!=='boolean')return send(res,400,'Autorização de acompanhamento inválida.');
          if(crm&&['ganho','perdido'].includes(body.resultado)){const linked=await crm.deals.link(connectionId,leadState[1]);if(linked) return send(res,409,'Confirme o fechamento pelo negócio do CRM, informando valor ou motivo.');}
          const patch={...(body.cadenceConsent!==undefined?{cadenceConsent:body.cadenceConsent,cadenceConsentSource:'Registrado pelo gestor '+(currentUser?.email||''),...(body.cadenceConsent?{cadenceDeclined:false,cadenceReviewRequired:false}:{})}:{}),...(body.temperatura?{temperatura:body.temperatura,motivoTemperatura:'Classificação ajustada pelo operador.'}:{}),...(body.resultado?{resultado:body.resultado}:{})};
          if(!Object.keys(patch).length)return send(res,400,'Informe temperatura ou resultado.');
          if(body.resultado)await store.pool.query('INSERT INTO lead_outcomes(connection_id,phone,outcome,user_id) VALUES($1,$2,$3,$4)',[connectionId,leadState[1],body.resultado,currentUser?.id||null]);
          const updated=await store.updateLead(leadState[1],patch);if(cadence){if(['ganho','perdido'].includes(body.resultado)||body.cadenceConsent===false)await cadence.stop(connectionId,leadState[1],'Encerrado ou autorização removida pelo gestor');else if(body.cadenceConsent===true)await cadence.armLatest(connectionId,leadState[1]);}return send(res,200,updated);
        }
        if(learning&&url.pathname==='/learning'&&req.method==='GET')return send(res,200,await learning.list(connectionId));
        if(learning&&url.pathname==='/learning/analyze'&&req.method==='POST')return send(res,200,await learning.analyze(connectionId));
        const decision=url.pathname.match(/^\/learning\/([a-zA-Z0-9-]+)\/(apply|reject|undo)$/);
        if(learning&&decision&&req.method==='POST')return send(res,200,await learning.decide(connectionId,decision[1],decision[2],currentUser?.id||null));
      }

      if(req.method==='GET' && ['/reports','/reports/messages.csv'].includes(url.pathname)){
        if(!authorized())return send(res,401,'unauthorized');
        if(!store.reports)return send(res,503,'Relatórios disponíveis com PostgreSQL.');
        const {from,to}=reportPeriod(url);
        if(url.pathname==='/reports')return send(res,200,await store.reports(from,to,currentUser));
        const rows=await store.exportMessages(from,to,currentUser);
        if(rows.length>100000)return send(res,422,'Reduza o período para exportar até 100.000 mensagens.');
        await store.audit('messages_exported',currentUser?.id||null,{from,to,rows:rows.length});
        const csvCell=value=>'"'+String(value??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';
        const lines=[['Data','Telefone','Direção','Mensagem','Situação'],...rows.map(row=>[new Date(row.occurred_at).toISOString(),"'"+row.phone,row.direction==='in'?'Recebida':'Enviada',row.text,row.status])];
        res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="mensagens.csv"'});
        return res.end('\uFEFF'+lines.map(line=>line.map(csvCell).join(';')).join('\r\n'));
      }

      if (req.method === 'GET' && url.pathname === '/leads') {
        if (!authorized()) return send(res, 401, 'unauthorized');
        const leads=access?await access.leads():await store.listLeads();
        return send(res,200,tags?await tags.decorate(leads):leads);
      }

      if (req.method === 'GET' && url.pathname === '/inbox') {
        if (!authorized()) return send(res, 401, 'unauthorized');
        const entries=Object.entries(inbox?.jobs||{});const allowed=access?await access.filter(entries,entry=>entry[1].message.from):entries;return send(res,200,Object.fromEntries(allowed));
      }

      if(req.method==='POST'&&url.pathname==='/inbox/cancel'){
        if(!authorized())return send(res,401,'unauthorized');if(!inbox)return send(res,503,'Fila indisponível');
        const body=JSON.parse((await readBody(req)).toString());if(typeof body.id!=='string')return send(res,400,'Informe a mensagem na fila.');
        const key=Buffer.from(body.id).toString('base64url');if(access&&inbox.jobs[key])await access.assert(inbox.jobs[key].message.from);
        const cancelled=await inbox.update(jobs=>{if(jobs[key]?.status!=='queued')return false;jobs[key].status='done';jobs[key].resolution='cancelled_before_send';jobs[key].resolvedAt=new Date().toISOString();return true;});
        if(!cancelled)return send(res,409,'A mensagem já saiu da fila ou exige conferência.');
        await store.audit?.('queued_message_cancelled',currentUser?.id||null,{id:body.id});return send(res,200,{ok:true});
      }

      if (req.method === 'POST' && url.pathname === '/inbox/resolve') {
        if (!authorized()) return send(res, 401, 'unauthorized');
        if (!inbox) return send(res, 503, 'Fila indisponível');
        const body = JSON.parse((await readBody(req)).toString('utf8'));
        if (typeof body.id !== 'string' || body.resolution !== 'handled_manually') {
          return send(res, 400, 'Informe id e resolution=handled_manually após conferir o atendimento.');
        }
        const key = Buffer.from(body.id).toString('base64url');
        if(access&&inbox.jobs[key])await access.assert(inbox.jobs[key].message.from);
        const resolved = await inbox.update(jobs => {
          if (jobs[key]?.status !== 'attention') return false;
          jobs[key].status = 'done';
          jobs[key].resolution = 'handled_manually';
          jobs[key].resolvedAt = new Date().toISOString();
          return true;
        });
        if (!resolved) return send(res, 409, 'Mensagem não está aguardando conferência');
        if (!config.panelOnly) inbox.resume();
        return send(res, 200, {ok: true});
      }

      const automation = url.pathname.match(/^\/leads\/(\d+)\/automation$/);
      if (req.method === 'POST' && automation) {
        if (!authorized()) return send(res, 401, 'unauthorized');
        const body = JSON.parse((await readBody(req)).toString('utf8'));
        if (typeof body.enabled !== 'boolean') return send(res, 400, 'Informe enabled booleano');
        if((await store.listLeads())[automation[1]]?.conversationClosed)return send(res,409,'Reabra a conversa antes de alterar a IA.');
        if ((await store.listLeads())[automation[1]]?.optedOut && body.enabled) return send(res, 409, 'Contato bloqueado por descadastro.');
        const lead = await store.updateLead(automation[1], {status: body.enabled ? 'em_conversa' : 'encaminhado',humanControlId:crypto.randomUUID(),...(body.enabled?{assignedUserId:false,assignedUserName:false}:{})});
        return send(res, 200, lead);
      }

      const relatedRoute=url.pathname.match(/^\/conversations\/(\d+)\/related-history$/);
      if(relatedRoute&&req.method==='GET'){if(!currentUser||!registry)return send(res,401,'unauthorized');return send(res,200,await relatedHistory(rootStore,registry,currentUser,store.connectionId,relatedRoute[1],url.searchParams.get('source')));}
      const conversationRoute = url.pathname.match(/^\/conversations\/(\d+)$/);
      if (req.method === 'GET' && conversationRoute) {
        if (!authorized()) return send(res, 401, 'unauthorized');
        return send(res, 200, await (store.conversationEvents?.(conversationRoute[1]) ?? store.getEvents(conversationRoute[1])));
      }
      const blockRoute = url.pathname.match(/^\/leads\/(\d+)\/block$/);
      if (req.method === 'POST' && blockRoute) {
        if (!authorized()) return send(res, 401, 'unauthorized');
        return send(res, 200, await store.updateLead(blockRoute[1], {optedOut: true, status: 'bloqueado', optedOutAt: new Date().toISOString()}));
      }
      if (url.pathname === '/context' && ['GET','POST'].includes(req.method)) {
        if (!authorized()) return send(res, 401, 'unauthorized');
        if (req.method === 'POST') {
          const body = JSON.parse((await readBody(req)).toString('utf8'));
          if (typeof body.text !== 'string' || body.text.length > 12000) return send(res, 400, 'Contexto limitado a 12.000 caracteres.');
          await store.saveSettings({context: body.text});
        }
        return send(res, 200, {text: (await store.getSettings()).context || ''});
      }
      const replyRoute = url.pathname.match(/^\/leads\/(\d+)\/reply$/);
      if (req.method === 'POST' && replyRoute) {
        if (!authorized()) return send(res, 401, 'unauthorized');
        if (config.panelOnly || !inbox) return send(res, 503, 'Atendimento ainda não configurado.');
        const body = JSON.parse((await readBody(req)).toString('utf8'));
        if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 4000 || !/^[a-zA-Z0-9-]{16,80}$/.test(body.requestId || '')) return send(res, 400, 'Mensagem ou identificador inválido.');
        const phone = replyRoute[1];if(blockingJob(inbox.jobs,phone))return send(res,409,'Há um envio anterior sem confirmação neste atendimento. Confira a pendência da conversa antes de enviar novamente.');
        const currentLead=(await store.listLeads())[replyRoute[1]];
        if(currentLead?.conversationClosed)return send(res,409,'Reabra a conversa antes de enviar mensagens.');
        if (currentLead?.optedOut) return send(res, 409, 'Contato bloqueado por descadastro.');
        const events = await store.getEvents(phone);
        if (!['instagram','youtube'].includes((await store.getConnection?.())?.channel) && !events.some(event => event.direction === 'in' && Date.now() - Date.parse(event.at) < 86400000)) {if(reengagement&&currentUser)return send(res,202,await reengagement.automatic(store.connectionId||'default',phone,body,currentUser));return send(res,409,'Retomada automática indisponível nesta conexão.');}
        if(body.sign!==undefined&&typeof body.sign!=='boolean')return send(res,400,'Opção de assinatura inválida.');
        const chooseSignature=!auth||can(currentUser,'signature.choose');
        if(!chooseSignature&&body.sign!==undefined&&body.sign!==currentUser.signature_default)return send(res,403,'Seu grupo não permite alterar a assinatura.');
        const sign=body.sign??currentUser?.signature_default??false;
        const actorName=String(currentUser?.name||'Equipe Command').replace(/[\r\n*_~`]/g,'').trim().slice(0,100);
        const text=(sign?'*'+actorName+':*\n':'')+body.text.trim();if(text.length>4096)return send(res,400,'Mensagem com assinatura excede o limite permitido.');
        await store.updateLead(phone, {status: 'encaminhado',humanControlId:crypto.randomUUID(),...(currentUser&&!currentLead?.assignedUserId?{assignedUserId:currentUser.id,assignedUserName:currentUser.name||currentUser.email}:{})});
        await inbox.accept({id:'manual-'+body.requestId, from:phone, text, manual:true,operator:currentUser?{id:currentUser.id,name:actorName,signed:sign,administrator}:undefined});
        return send(res, 202, {queued:true});
      }

      // Escolha da IA em tempo de execução: GET mostra a atual e as disponíveis; POST {"provider":"deepseek"} troca.
      if (url.pathname === '/config' && (req.method === 'GET' || req.method === 'POST')) {
        if (!authorized()) return send(res, 401, 'unauthorized');
        if (req.method === 'POST') {
          let body;
          try { body = JSON.parse((await readBody(req)).toString('utf8') || '{}'); } catch { return send(res, 400, 'JSON inválido'); }
          if (!PROVIDERS.includes(body.provider)) return send(res, 400, `Use um destes provedores: ${PROVIDERS.join(', ')}.`);
          const settings = providerSettings(body.provider);
          if (!settings.ready) return send(res, 400, `Provedor ${body.provider} sem chave ou modelo configurado no .env.`);
          await store.saveSettings({aiProvider: body.provider});
        }
        const active = (await store.getSettings()).aiProvider || config.aiProvider;
        return send(res, 200, {
          provider: active,
          disponiveis: Object.fromEntries(PROVIDERS.map(name => {
            const s = providerSettings(name);
            return [name, {modelo: s.model, configurado: s.ready}];
          })),
        });
      }

      return send(res, 404, 'not found');
    } catch (error) {
      log.error('[http]', error);
      if (!res.headersSent) send(res, error instanceof SyntaxError ? 400 : error.status ?? 500, error instanceof SyntaxError ? 'JSON inválido' : error.status ? error.message : 'error');
    }
  };
}

// A Cloudflare troca respostas 502/504 pela página dela de "Bad gateway" e esconde a mensagem.
// Falhas de serviços externos (Meta, IA, CRM) saem como 424 para a mensagem chegar à tela.
function send(res, status, body) {
  if (status === 502 || status === 504) status = 424;
  const json = typeof body !== 'string';
  res.writeHead(status, {'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8'});
  res.end(json ? JSON.stringify(body) : body);
}

export function reportPeriod(url){
  const date=new Date();
  const defaults=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  const fromDate=url.searchParams.get('from')||defaults.slice(0,8)+'01';
  const toDate=url.searchParams.get('to')||defaults;
  const valid=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
  if(!valid(fromDate)||!valid(toDate))throw Object.assign(new Error('Período inválido.'),{status:400});
  const from=new Date(fromDate+'T00:00:00-03:00');
  const to=new Date(Date.parse(toDate+'T00:00:00-03:00')+86400000);
  if(to<=from||to-from>366*86400000)throw Object.assign(new Error('Selecione um período de até 366 dias, com início anterior ao fim.'),{status:400});
  return {from:from.toISOString(),to:to.toISOString()};
}

const requestBodies=new WeakMap();
function readBody(req,limit=MAX_BODY) {
  if(requestBodies.has(req))return requestBodies.get(req);
  const pending=new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) { reject(Object.assign(new Error('payload too large'), {status: 413})); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
  requestBodies.set(req,pending);return pending;
}

async function main() {
  loadDotEnv();
  const config = loadConfig();
  if(process.env.NODE_ENV==='production'&&!config.databaseUrl)throw new Error('DATABASE_URL é obrigatória em produção.');
  if (!config.databaseUrl && !config.panelToken) throw new Error('Configure DATABASE_URL para produção ou PAINEL_TOKEN para o modo legado local.');
  if (!config.panelOnly) assertReady(config);
  const store = config.databaseUrl ? new PgStore(config.databaseUrl,config.dataDir) : new Store(config.dataDir);
  await store.init({workerLock:true});
  if(config.databaseUrl){store.monitor=new ServerMonitor(store,config.dataDir);await store.monitor.init();}
  const auth=config.databaseUrl?new PasswordAuth(store,config):null;
  if(auth)await auth.init();
  if(config.databaseUrl && !/^[a-f0-9]{64}$/i.test(config.connectionsKey||''))throw new Error('Configure CONNECTIONS_ENCRYPTION_KEY para proteger as conexões.');
  const agenda=config.databaseUrl?new AgendaService(store,config):null;
  if(agenda)await agenda.init();
  const reminders=agenda?new AppointmentReminders(store,agenda):null;
  if(reminders)await reminders.init();
  const crm=config.databaseUrl?new CrmService(store,config):null;
  if(crm)await crm.init();
  const cadence=config.databaseUrl?new CadenceService(store,config):null;
  if(cadence)await cadence.init();
  const media=config.databaseUrl?new MediaService(store,config):null;
  if(media)await media.init();
  const calling=config.databaseUrl?new CallingService(store,config):null;
  if(calling)await calling.init();
  const registry=config.databaseUrl?new ConnectionRegistry(store,config,{agenda,crm,cadence,reminders,media,calling}):null;
  calling?.bind(registry);reminders?.bind(registry);
  cadence?.bind(registry);media?.bind(registry);
  const reengagement=registry?new Reengagement(store,registry,cadence,auth):null;
  const pipeline=registry?new Pipeline(store,auth):null;
  if(registry){registry.push=new BrowserPush(store,config,auth);await registry.push.keys();registry.routing=new ConsultantRouting(store);registry.growth=new CommercialGrowth(store,config);registry.prospecting=new Prospecting(store,config);await registry.prospecting.init();registry.growth.bind(registry);registry.demonstrations=new Demonstrations(store,config);registry.demonstrations.bind(registry);await registry.demonstrations.init();registry.reengagement=reengagement;registry.pipeline=pipeline;registry.youtube=new YouTubeService(store,registry,{providerFactory:createProvider});await registry.init();await registry.growth.init();await pipeline.init();}
  const meta=registry?new MetaConversions(store,registry):null;
  const supportAssist=registry&&!config.panelOnly?new SupportAssist(store,registry):null;
  if(supportAssist)await supportAssist.init();
  const textImprover=registry?new TextImprover(store):null;
  if(meta){await meta.init();registry.meta=meta;if(crm)crm.deals.meta=meta;}
  const simulation=registry?new SimulationService(store,config):null;
  if(simulation)await simulation.init();
  const learning=registry?new LearningService(store,registry):null;
  const whatsapp = new WhatsAppClient(config, fetch, store);
  const agent = new SalesAgent({config, store, whatsapp});
  const inbox = registry?(await registry.runtime('default')).inbox:new DurableInbox({store, agent});
  if(!registry){await inbox.init();if (!config.panelOnly) inbox.resume();}
  if(reminders&&!config.panelOnly)reminders.start();
  if(crm&&!config.panelOnly)crm.start();
  if(cadence&&!config.panelOnly)cadence.start();
  const learningTimer=learning?setInterval(()=>learning.tick().catch(error=>console.error('[aprendizado]',error.message)),3600000):null;
  const firstLearning=learning?setTimeout(()=>learning.tick().catch(error=>console.error('[aprendizado]',error.message)),30000):null;
  const callingTimer=calling?setInterval(()=>calling.sweep().catch(()=>console.error('[chamadas] Falha na conferência de ligações.')),5000):null;
  const humanFollowup=registry&&!config.panelOnly?new HumanFollowup(store,registry,{cadence}):null;
  if(humanFollowup)await humanFollowup.init();
  const presentationAlerts=registry&&!config.panelOnly?new PresentationAlerts(store):null;
  if(presentationAlerts)await presentationAlerts.init();
  if(registry){registry.brief=new DailyBrief(store,config,{reengagement});await registry.brief.init();}
  const briefTimer=registry?.brief&&!config.panelOnly?setInterval(()=>registry.brief.tick(),60000):null;
  const presentationTimer=presentationAlerts?setInterval(()=>presentationAlerts.tick().catch(()=>console.error('[apresentações] Falha na varredura.')),60000):null;
  const humanFollowupTimer=humanFollowup?setInterval(()=>humanFollowup.tick().catch(()=>console.error('[acompanhamento humano] Falha na varredura.')),300000):null;
  const supportTimer=supportAssist?setInterval(()=>supportAssist.tick().catch(()=>console.error('[apoio] Falha na varredura.')),60000):null;
  const demonstrationTimer=registry&&!config.panelOnly?setInterval(()=>registry.demonstrations.tick().catch(()=>console.error('[demonstrações] Falha ao processar biblioteca.')),15000):null;
  const growthTimer=registry&&!config.panelOnly?setInterval(()=>registry.growth.tick().catch(()=>console.error('[comercial] Falha ao conferir acompanhamento.')),15000):null;
  const pushTimer=registry&&!config.panelOnly?setInterval(()=>registry.push.tick().catch(()=>console.error('[push] Falha ao processar notificações.')),10000):null;
  const youtubeTimer=registry?.youtube&&!config.panelOnly?setInterval(()=>registry.youtube.tick().catch(()=>console.error('[youtube] Falha ao ler comentários.')),300000):null;
  const metaTimer=meta?setInterval(()=>meta.tick().catch(()=>console.error('[meta] Falha ao processar eventos de conversão.')),5000):null;
  const server=http.createServer(createApp({config, agent, store, inbox,auth,registry,learning,agenda,reminders,simulation,crm,cadence,media,calling,meta,textImprover,reengagement,pipeline})).listen(config.port, config.host, () => {
    console.log(`Agente comercial ouvindo na porta ${config.port}. Webhook: /webhook`);
    store.getSettings().then(s => {
      const name = s.aiProvider || config.aiProvider;
      const p = providerSettings(name);
      console.log(`IA ativa: ${name} (${p.model || 'sem modelo'})${p.ready ? '' : ' — ATENÇÃO: falta chave ou modelo no .env'}`);
    }).catch(() => {});
    if (!config.sellerNumbers.length) console.warn('VENDEDOR_WHATSAPP vazio: os leads encaminhados ficam só em data/leads.json.');
  });
  let stopping=false;
  const shutdown=()=>{if(stopping)return;stopping=true;clearInterval(demonstrationTimer);clearInterval(growthTimer);clearInterval(supportTimer);clearInterval(humanFollowupTimer);clearInterval(presentationTimer);clearInterval(briefTimer);clearInterval(pushTimer);clearInterval(youtubeTimer);clearInterval(metaTimer);clearInterval(callingTimer);clearInterval(learningTimer);clearTimeout(firstLearning);server.close(async()=>{await supportAssist?.close();await reminders?.close();if(registry)await registry.drain();else await inbox.drain();await registry?.demonstrations?.running;await registry?.growth?.running;await registry?.push?.running;await meta?.running;await simulation?.close();await crm?.close();await cadence?.close();await store.monitor?.close();await store.close?.();process.exit(0);});};
  process.on('SIGTERM',shutdown);
  process.on('SIGINT',shutdown);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch(error => { console.error(error.message); process.exit(1); });
}
