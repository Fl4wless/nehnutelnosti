import { timingSafeEqual } from 'node:crypto';
export function secretMatches(actual:string|undefined,expected:string){if(!actual||!expected)return false;const a=Buffer.from(actual),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);}
export function command(text:string){const parts=text.trim().toLowerCase().split(/\s+/);const name=parts[0]?.split('@')[0];if(['run','spusti','/run'].includes(name??'')){if(parts.length>2||parts[1]&&!['nehnutelnosti','topreality','reality'].includes(parts[1]))return null;return {type:'run',source:parts[1]??null};}if(['/status','/latest','/help'].includes(name??''))return {type:name!.slice(1),argument:parts[1]};return null;}
export class TelegramClient {
 constructor(private token:string){}
 async send(chat:string,text:string){const r=await fetch(`https://api.telegram.org/bot${this.token}/sendMessage`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:chat,text:text.slice(0,4096)}),signal:AbortSignal.timeout(10000)});const result=await r.json() as {ok:boolean;result?:{message_id:number};parameters?:{retry_after:number}};if(!r.ok||!result.ok)throw new Error(`telegram_http_${r.status};retry_after=${result.parameters?.retry_after??0}`);return result.result!.message_id;}
}
