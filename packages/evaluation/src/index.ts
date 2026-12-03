import { Evaluation } from '../../contracts/src/index';
export const validateEvaluation=(value:unknown)=>Evaluation.parse(value);
export function allIn(price:number|null,costs:Record<string,{low:number;high:number}|null>,required:string[]){if(price===null||required.some(k=>costs[k]==null))return null;return required.reduce((s,k)=>({low:s.low+costs[k]!.low,high:s.high+costs[k]!.high}),{low:price,high:price});}
export const aiAvailability={enabled:false,reason:'Model, pricing, atomic spend reservation and credentials must be verified before enabling.'} as const;
