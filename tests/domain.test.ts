import {describe,it,expect} from 'vitest';
import {Listing,Profile,Evaluation} from '../packages/contracts/src/index';
import {filter,score,rank,strongCandidate} from '../packages/matching/src/index';
import {parseNumber,contentHash} from '../packages/scraping/src/index';
import {command,secretMatches} from '../packages/telegram/src/index';
import {allIn} from '../packages/evaluation/src/index';
import {createApp} from '../apps/api/src/app';
const l=Listing.parse({source:'topreality',externalId:'synthetic-1',url:'https://www.topreality.sk/',title:'Synthetic test only',description:'',price:310000,currency:'EUR',rooms:4,usableArea:95.45,landArea:617,municipality:'Voderady',houseType:'detached',transaction:'sale',intent:'offer',raw:{}});
const p=Profile.parse({municipalities:['Voderady'],minUsableArea:null,minLandArea:null,maxD1Seconds:null,maxTrnavaSeconds:null});
describe('deterministic filters',()=>{
 it('confirms complete data and bounded cost',()=>expect(filter(l,p,{low:10000,high:20000},null).status).toBe('match'));
 it.each(['price','rooms','usableArea'] as const)('unknown %s needs verification',key=>expect(filter({...l,[key]:null},p,{low:0,high:0},null).status).toBe('needs_verification'));
 it('rejects all-in cost over limit',()=>expect(filter(l,p,{low:40001,high:50000},null).status).toBe('reject'));
 it('keeps overlapping budget uncertain',()=>expect(filter(l,p,{low:10000,high:50000},null).status).toBe('needs_verification'));
 it('keeps unknown completion cost uncertain',()=>expect(filter(l,p,null,null).status).toBe('needs_verification'));
 it('does not silently set geographic limits',()=>expect(filter(l,{...p,municipalities:null},{low:0,high:0},null).reasons).toContain('geography_unconfigured'));
 it('does not substitute approximate routing',()=>expect(filter(l,{...p,maxD1Seconds:600},{low:0,high:0},{d1:800,trnava:null,verified:false}).status).toBe('needs_verification'));
 it('rejects demand advertisements',()=>expect(filter({...l,intent:'demand'},p,{low:0,high:0},null).status).toBe('reject'));
 it('never rewards missing scores',()=>expect(score({a:100,b:null},{a:1,b:1})).toBe(50));
 it('stable ties by price then ID',()=>expect(rank([{id:'b',price:1,score:80},{id:'a',price:1,score:80}]).map(x=>x.id)).toEqual(['a','b']));
 it('does not use shared photos for identity',()=>expect(strongCandidate({source:'a',externalId:'1',agency:null,reference:null},{source:'b',externalId:'2',agency:null,reference:null})).toBe(false));
});
describe('contracts and normalization',()=>{
 it('normalizes locale numeric values',()=>expect(parseNumber('95,45')).toBe(95.45));
 it('does not turn blank into zero',()=>expect(parseNumber('')).toBeNull());
 it('does not parse generic area labels as usable',()=>expect(parseNumber('plocha 95 m²')).toBeNull());
 it('ignores volatile raw values in hash',()=>expect(contentHash({...l,raw:{views:1}})).toBe(contentHash({...l,raw:{views:2}})));
 it('retains A/B/A transition identities',()=>{expect(contentHash({...l,price:300000})).not.toBe(contentHash(l));expect(contentHash({...l,price:310000})).toBe(contentHash(l));});
 it('rejects negative model costs',()=>expect(Evaluation.safeParse({scores:{},costs:{completion:{low:-1,high:5}},evidence:[],risks:[],unknownFields:[],uncertainty:''}).success).toBe(false));
 it('preserves unknown cost categories',()=>expect(allIn(310000,{completion:null},['completion'])).toBeNull());
});
describe('commands and API',()=>{
 it.each(['/run','run','spusti'])('parses alias %s',text=>expect(command(text)?.type).toBe('run'));
 it('excludes bazos command',()=>expect(command('/run bazos')).toBeNull());
 it('checks webhook secret',()=>{expect(secretMatches('abc','abc')).toBe(true);expect(secretMatches('a','abc')).toBe(false);});
 it('health remains available without credentials',async()=>{const app=createApp({});const r=await app.inject('/api/health');expect(r.statusCode).toBe(200);expect(r.json()).toEqual({status:'ok'});await app.close();});
 it('fails closed without configuration',async()=>{const app=createApp({});expect((await app.inject('/api/properties')).statusCode).toBe(503);await app.close();});
});
