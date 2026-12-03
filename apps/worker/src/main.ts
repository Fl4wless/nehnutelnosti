import { connect } from '../../../packages/db/src/index';
import { Job } from '../../../packages/contracts/src/index';
const url=process.env.WORKER_DATABASE_URL;if(!url)throw new Error('WORKER_DATABASE_URL required');
const {sql}=connect(url);let stopping=false;for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{stopping=true;});
try{while(!stopping){const messages=await sql`select * from pgmq.read('crawl_jobs',60,1)`;for(const m of messages){const job=Job.safeParse(m.message);await sql.begin(async tx=>{if(job.success){await tx`update public.crawl_runs set status='failed',finished_at=now(),error_summary='No audited source adapter available; crawl was not performed' where id=${job.data.run_id} and status in ('queued','running')`;}await tx`select pgmq.archive('crawl_jobs',${m.msg_id})`;});}if(!messages.length)await new Promise(r=>setTimeout(r,1000));}}finally{await sql.end();}
