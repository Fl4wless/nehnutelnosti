import { createHash } from 'node:crypto';
import type { Listing, SourceCode } from '../../contracts/src/index';
export interface SourceAdapter {code:SourceCode;discover(scope:{municipalities:string[];cap:number},cursor?:string):Promise<{refs:{externalId:string;url:string}[];cursor:string|null;complete:boolean}>;fetch(ref:{externalId:string;url:string}):Promise<unknown>;normalize(raw:unknown):Listing;}
export function parseNumber(value:string|null):number|null {if(!value)return null;const v=value.normalize('NFKC').replace(/\s/g,'').replace(',','.');return /^\d+(\.\d+)?$/.test(v)?Number(v):null;}
function stable(v:unknown):unknown {if(Array.isArray(v))return v.map(stable);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,stable(x)]));return v;}
export function contentHash(l:Listing){const {raw:_,...meaningful}=l;return createHash('sha256').update(JSON.stringify(stable(meaningful))).digest('hex');}
export const sourceHealth = [{code:'nehnutelnosti',status:'blocked',reason:'Terms and extraction audit incomplete'},{code:'topreality',status:'blocked',reason:'Terms and extraction audit incomplete; robots request-rate 10/minute'},{code:'reality',status:'blocked',reason:'Terms and extraction audit incomplete'}] as const;
