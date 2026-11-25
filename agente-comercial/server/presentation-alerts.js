// Apresentações agendadas pela HELENA:
// - 10 minutos antes: avisa quem vai apresentar (sino, navegador e Telegram);
// - 15 minutos depois do início, se ninguém da equipe escreveu ao cliente: avisa de novo quem apresenta e os gestores.
// Cada aviso sai uma única vez por agendamento.
import crypto from 'node:crypto';

const MIN=60000;
const fold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
export const PRESENTATION_KINDS=['presentation_soon','presentation_missed'];

// Decide o aviso devido para um agendamento neste momento.
export function presentationDue(startMs,nowMs,{teamWrote}){
 if(nowMs>=startMs-10*MIN&&nowMs<startMs)return 'presentation_soon';
 if(nowMs>=startMs+15*MIN&&nowMs<startMs+2*60*MIN&&!teamWrote)return 'presentation_missed';
 return null;
}

export class PresentationAlerts{
 constructor(store,{now=()=>new Date(),log=console}={}){Object.assign(this,{store,now,log});}
 get pool(){return this.store.pool;}
 async init(){
  await this.pool.query('CREATE TABLE IF NOT EXISTS presentation_alerts(booking_id uuid NOT NULL,kind text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(booking_id,kind))');
  // Quem já escolheu os tipos no Telegram passa a receber os novos avisos uma vez; depois vale a escolha da pessoa.
  await this.pool.query('CREATE TABLE IF NOT EXISTS presentation_alert_migrations(id text PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now())');
  const exists=(await this.pool.query("SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='commercial_telegram_recipients' AND column_name='kinds'")).rowCount>0;
  if(exists&&(await this.pool.query("INSERT INTO presentation_alert_migrations(id) VALUES('telegram_kinds_v1') ON CONFLICT DO NOTHING RETURNING id")).rowCount){
   await this.pool.query("UPDATE commercial_telegram_recipients SET kinds=array_append(kinds,'presentation_soon') WHERE kinds IS NOT NULL AND NOT 'presentation_soon'=ANY(kinds) AND NOT manager");
   await this.pool.query("UPDATE commercial_telegram_recipients SET kinds=array_append(kinds,'presentation_missed') WHERE kinds IS NOT NULL AND NOT 'presentation_missed'=ANY(kinds)");
  }
 }
 tick(){if(this.running)return this.running;this.running=this.sweep().finally(()=>{this.running=null;});return this.running;}
 async sweep(){
  const now=this.now(),rows=(await this.pool.query(`
   SELECT b.id,b.connection_id,b.phone,b.option_data,c.company_id,l.data AS lead,
    ((b.option_data->>'data')||' '||(b.option_data->>'horaInicio'))::timestamp AT TIME ZONE 'America/Sao_Paulo' AS start_at
   FROM agenda_bookings b
   JOIN whatsapp_connections c ON c.id=b.connection_id JOIN companies co ON co.id=c.company_id
   JOIN leads l ON l.connection_id=b.connection_id AND l.phone=b.phone
   WHERE b.status='confirmed' AND b.cancellation_requested_at IS NULL AND b.reschedule_requested_at IS NULL AND c.enabled AND co.active
    AND (b.option_data->>'data') ~ '^\\d{4}-\\d{2}-\\d{2}$' AND (b.option_data->>'horaInicio') ~ '^\\d{2}:\\d{2}$'
    AND ((b.option_data->>'data')||' '||(b.option_data->>'horaInicio'))::timestamp AT TIME ZONE 'America/Sao_Paulo' BETWEEN $1::timestamptz-interval '2 hours' AND $1::timestamptz+interval '10 minutes'
    AND coalesce((l.data->>'optedOut')::boolean,false)=false`,[now])).rows;
  let sent=0;
  for(const b of rows){
   try{
    const start=new Date(b.start_at).getTime();
    const teamWrote=(await this.pool.query("SELECT 1 FROM messages WHERE connection_id=$1 AND phone=$2 AND direction='out' AND data->>'actor'='human' AND data->>'cadenceAttemptId' IS NULL AND occurred_at>=$3::timestamptz-interval '30 minutes' LIMIT 1",[b.connection_id,b.phone,new Date(start).toISOString()])).rowCount>0;
    const kind=presentationDue(start,now.getTime(),{teamWrote});if(!kind)continue;
    if(['ganho','perdido'].includes(b.lead?.resultado))continue;
    const claim=await this.pool.query('INSERT INTO presentation_alerts(booking_id,kind) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING booking_id',[b.id,kind]);if(!claim.rowCount)continue;
    const presenter=await this.presenter(b),managers=kind==='presentation_missed'||!presenter?await this.managers(b.company_id):[];
    for(const userId of [...new Set([presenter,...managers].filter(Boolean))])await this.pool.query('INSERT INTO user_notifications(id,user_id,company_id,connection_id,phone,kind) VALUES($1,$2,$3,$4,$5,$6)',[crypto.randomUUID(),userId,b.company_id,b.connection_id,b.phone,kind]);
    sent++;
   }catch{this.log.error('[apresentações] Falha ao conferir um agendamento.');}
  }
  return sent;
 }
 // Quem apresenta: o técnico da agenda (pelo nome); senão, o responsável pelo atendimento.
 async presenter(b){
  const name=fold(b.option_data?.tecnicoNome);
  if(name){const users=(await this.pool.query('SELECT id,name FROM users WHERE company_id=$1 AND active',[b.company_id])).rows;const exact=users.filter(u=>fold(u.name)===name);const first=exact.length?exact:users.filter(u=>fold(u.name).split(' ')[0]===name.split(' ')[0]);if(first.length===1)return first[0].id;}
  const assigned=b.lead?.assignedUserId;
  if(assigned&&(await this.pool.query('SELECT 1 FROM users WHERE id=$1 AND company_id=$2 AND active',[assigned,b.company_id])).rowCount)return assigned;
  return null;
 }
 async managers(companyId){return (await this.pool.query("SELECT id FROM users WHERE company_id=$1 AND active AND role='admin'",[companyId])).rows.map(r=>r.id);}
}
