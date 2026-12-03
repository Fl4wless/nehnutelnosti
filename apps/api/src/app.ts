import Fastify from 'fastify';
import cors from '@fastify/cors';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { connect, enqueueRun } from '../../../packages/db/src/index';
import { RunRequest, Feedback } from '../../../packages/contracts/src/index';
import { serverEnv,ids } from '../../../packages/config/src/server';
import { command, secretMatches } from '../../../packages/telegram/src/index';
import { sourceHealth } from '../../../packages/scraping/src/index';
export function createApp(env:NodeJS.ProcessEnv=process.env){
 const app=Fastify({logger:false,bodyLimit:65536});
 app.get('/api/health',async()=>({status:'ok'}));
 app.setErrorHandler((error,_req,reply)=>{if(error instanceof z.ZodError)return reply.code(400).send({error:{code:'validation_error',issues:error.issues}});return reply.code(500).send({error:{code:'internal_error'}});});
 const parsed=serverEnv.safeParse(env);if(!parsed.success){app.all('/api/*',async(_req,reply)=>reply.code(503).send({error:{code:'configuration_required'}}));return app;}
 const c=parsed.data,{sql}=connect(c.DATABASE_URL),auth=createClient(c.SUPABASE_URL,c.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
 app.register(cors,{origin:new URL(c.PUBLIC_APP_URL).origin});
 app.addHook('onClose',async()=>{await sql.end();});
 app.addHook('preHandler',async(req,reply)=>{if(req.url==='/api/health'||req.url==='/api/telegram/webhook')return;const token=req.headers.authorization?.replace(/^Bearer /,'');if(!token)return reply.code(401).send({error:{code:'unauthorized'}});const {data,error}=await auth.auth.getUser(token);if(error||!data.user||!ids(c.ALLOWED_USER_IDS).includes(data.user.id))return reply.code(403).send({error:{code:'forbidden'}});(req as typeof req & {owner:string}).owner=data.user.id;});
 const owner=(req:unknown)=>(req as {owner:string}).owner;
 app.post('/api/telegram/webhook',async(req,reply)=>{
 if(!secretMatches(req.headers['x-telegram-bot-api-secret-token'] as string|undefined,c.TELEGRAM_WEBHOOK_SECRET??''))return reply.code(403).send({error:{code:'forbidden'}});
 const update=z.object({update_id:z.number().int(),message:z.object({text:z.string().optional(),from:z.object({id:z.number().int()}),chat:z.object({id:z.number().int(),type:z.string()})}).optional()}).parse(req.body);
 const m=update.message;if(!m)return {ok:true};if(m.chat.type!=='private'||!ids(c.TELEGRAM_ALLOWED_USER_IDS).includes(String(m.from.id))||!ids(c.TELEGRAM_ALLOWED_CHAT_IDS).includes(String(m.chat.id)))return reply.code(403).send({error:{code:'forbidden'}});
 const cmd=command(m.text??'');
 await sql.begin(async tx=>{const added=await tx`insert into internal.telegram_updates(bot_id,update_id,processing_status) values('primary',${update.update_id},'persisted') on conflict do nothing returning update_id`;if(!added.length)return;
 let text='Príkazy: /run [nehnutelnosti|topreality|reality], /status, /latest, /help';
 if(cmd?.type==='run')text='Zber je zablokovaný: audit zdrojov nie je dokončený. Žiadny beh nebol spustený.';
 if(cmd?.type==='status')text='Stav behov: '+c.PUBLIC_APP_URL+'/runs';
 if(cmd?.type==='latest')text='Ponuky: '+c.PUBLIC_APP_URL;
 await tx`insert into internal.notification_outbox(destination,event_type,event_key,payload) values(${String(m.chat.id)},'command_reply',${'telegram:primary:'+update.update_id},${tx.json({text})}) on conflict(event_key) do nothing`;
 });return {ok:true};
 });
 app.get('/api/sources',async()=>sourceHealth);
 app.get('/api/properties',async(req)=>{const q=z.object({after:z.uuid().optional(),limit:z.coerce.number().int().min(1).max(100).default(30)}).parse(req.query);const rows=await sql`select * from public.properties where id > ${q.after??'00000000-0000-0000-0000-000000000000'} order by id limit ${q.limit}`;return {items:rows,nextCursor:rows.length===q.limit?rows.at(-1)!.id:null};});
 app.get('/api/properties/:id',async(req,reply)=>{const {id}=z.object({id:z.uuid()}).parse(req.params);const [property]=await sql`select * from public.properties where id=${id}`;if(!property)return reply.code(404).send({error:{code:'not_found'}});return {property,listings:await sql`select * from public.listings where property_id=${id}`};});
 app.get('/api/properties/:id/history',async(req)=>{const {id}=z.object({id:z.uuid()}).parse(req.params);return sql`select s.* from public.listing_snapshots s join public.listings l on l.id=s.listing_id where l.property_id=${id} order by captured_at desc limit 200`;});
 app.get('/api/runs',async(req)=>sql`select * from public.crawl_runs where requested_by=${owner(req)} order by id desc limit 50`);
 app.get('/api/runs/:id',async(req,reply)=>{const {id}=z.object({id:z.uuid()}).parse(req.params);const [run]=await sql`select * from public.crawl_runs where id=${id} and requested_by=${owner(req)}`;return run??reply.code(404).send({error:{code:'not_found'}});});
 app.post('/api/runs',async(req,reply)=>{const body=RunRequest.parse(req.body);const enabled=await sql`select code from public.sources where enabled=true`;if(!enabled.length)return reply.code(409).send({error:{code:'no_audited_sources'}});return enqueueRun(sql,owner(req),body.profileId,body.source);});
 app.post('/api/runs/:id/cancel',async(req)=>{const {id}=z.object({id:z.uuid()}).parse(req.params);return sql`update public.crawl_runs set status='cancelled',finished_at=now() where id=${id} and requested_by=${owner(req)} and status in ('queued','running') returning id,status`;});
 app.get('/api/profiles',async(req)=>sql`select * from public.search_profiles where owner_id=${owner(req)}`);
 app.post('/api/properties/:id/feedback',async(req)=>{const {id}=z.object({id:z.uuid()}).parse(req.params),body=Feedback.parse(req.body);const [row]=await sql`insert into public.feedback(owner_id,property_id,rating,reasons,comment) values(${owner(req)},${id},${body.rating},${sql.json(body.reasons)},${body.comment??null}) returning id`;return row;});
 return app;
}
