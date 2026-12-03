import type { Listing, Profile } from '../../contracts/src/index';
export type Decision = {status:'match'|'reject'|'needs_verification'; reasons:string[]};
export function filter(l:Listing,p:Profile,cost:{low:number;high:number}|null,route:{d1:number|null;trnava:number|null;verified:boolean}|null):Decision {
 const rejects:string[]=[],unknown:string[]=[];
 const check=(v:unknown,ok:boolean,reason:string)=>{if(v===null||v==='unknown')unknown.push(reason);else if(!ok)rejects.push(reason);};
 check(l.rooms,l.rooms!==null&&l.rooms>=p.minRooms,'rooms');check(l.price,l.price!==null&&l.price<=p.maxBudget,'price');check(l.currency,l.currency==='EUR','currency');check(l.houseType,l.houseType==='detached','detached');check(l.transaction,l.transaction==='sale','sale');check(l.intent,l.intent==='offer','offer');
 if(p.municipalities===null)unknown.push('geography_unconfigured');else check(l.municipality,l.municipality!==null&&p.municipalities.includes(l.municipality),'municipality');
 check(l.usableArea,p.minUsableArea===null||l.usableArea!==null&&l.usableArea>=p.minUsableArea,'usable_area');
 if(p.minLandArea!==null)check(l.landArea,l.landArea!==null&&l.landArea>=p.minLandArea,'land_area');
 for(const [limit,value,name] of [[p.maxD1Seconds,route?.d1,'d1'],[p.maxTrnavaSeconds,route?.trnava,'trnava']] as const){if(limit!==null){if(!route?.verified||value==null)unknown.push(name);else if(value>limit)rejects.push(name);}}
 if(cost===null)unknown.push('all_in_unknown');else if(l.price!==null){if(l.price+cost.low>p.maxBudget)rejects.push('all_in_over_budget');else if(l.price+cost.high>p.maxBudget)unknown.push('all_in_uncertain');}
 return {status:rejects.length?'reject':unknown.length?'needs_verification':'match',reasons:[...rejects,...unknown]};
}
export function score(values:Record<string,number|null>,weights:Record<string,number>){const sum=Object.values(weights).reduce((a,b)=>a+Math.max(0,b),0);return sum===0?0:Object.entries(weights).reduce((s,[k,w])=>s+Math.max(0,w)*Math.max(0,Math.min(100,values[k]??0)),0)/sum;}
export function rank<T extends {id:string;score:number;price:number|null}>(items:T[]):T[]{return [...items].sort((a,b)=>b.score-a.score||(a.price??Infinity)-(b.price??Infinity)||a.id.localeCompare(b.id));}
export function strongCandidate(a:{source:string;externalId:string;agency:string|null;reference:string|null},b:typeof a){return a.source!==b.source&&!!a.agency&&!!a.reference&&a.agency===b.agency&&a.reference===b.reference;}
