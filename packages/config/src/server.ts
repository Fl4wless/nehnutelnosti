import { z } from 'zod';
export const serverEnv = z.object({DATABASE_URL:z.url(),SUPABASE_URL:z.url(),SUPABASE_SERVICE_ROLE_KEY:z.string().min(1),PUBLIC_APP_URL:z.url(),ALLOWED_USER_IDS:z.string().min(1),TELEGRAM_WEBHOOK_SECRET:z.string().min(16).optional(),TELEGRAM_ALLOWED_USER_IDS:z.string().default(''),TELEGRAM_ALLOWED_CHAT_IDS:z.string().default(''),AI_ENABLED:z.enum(['false']).default('false'),SCHEDULE_ENABLED:z.enum(['false']).default('false')});
export const ids=(v:string)=>v.split(',').map(x=>x.trim()).filter(Boolean);
