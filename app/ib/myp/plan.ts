import type { Summary } from "./model";
import {fieldwork,skills} from "./skills";
import type { Offer } from "./paper";

type Scores=Record<string,number>;
export function studySets(items:Summary[],scores:Scores,year:4|5,saved:Set<string>,rotate:number) {
 const rated=(q:Summary)=>Object.hasOwn(scores,q.id);
 const losses=items.filter(q=>rated(q)&&scores[q.id]<q.marks)
   .sort((a,b)=>scores[a.id]/a.marks-scores[b.id]/b.marks);
 const effort=new Set(losses.map(q=>q.objective_id));
 const fresh=items.filter(q=>!rated(q));
 const rank=(q:Summary)=>(q.level===(year===4?"Foundation":"Exam Standard")?0:
   q.level==="Advanced"?3:2) - (saved.has(q.objective_id)?0.6:0) - (effort.has(q.objective_id)?0.3:0);
 const pool=fresh.length?fresh:items;
 const start=pool.length?(rotate*7+items.length-fresh.length)%pool.length:0;
 const order=pool.slice(start).concat(pool.slice(0,start)).sort((a,b)=>rank(a)-rank(b));
 const mixed:Summary[]=[];
 for(const c of "ABCD"){
   const choices=order.filter(q=>skills(q).includes(c)&&!mixed.some(v=>v.id===q.id));
   const ideal=choices.filter(q=>!mixed.some(v=>v.objective_id===q.objective_id));
   const q=ideal.find(q=>!mixed.some(v=>v.objective_id.split(".")[0]===q.objective_id.split(".")[0]))||ideal[0]||choices[0];
   if(q)mixed.push(q);
 }
 const follow:Summary[]=[];
 for(const missed of losses){
   if(follow.length>=3)break;
   if(follow.some(o=>o.objective_id===missed.objective_id))continue;
   const similar=fresh.filter(q=>q.objective_id===missed.objective_id).sort((a,b)=>rank(a)-rank(b));
   follow.push(similar.find(q=>q.level===missed.level)??similar[0]??missed);
 }
 const deep=items.filter(q=>fieldwork(q)&&q.marks>=10);
 const next=deep.filter(q=>!rated(q));
 const choices=next.length?next:deep;
 const focus=choices.length?[choices[(rotate+deep.length-next.length)%choices.length]]:[];
 return {mixed,follow,focus,unmarked:fresh.length,losses};
}

export function paperResult(p:Offer) {
 const marks=p.latest?.scores;
 if(!marks||!Object.keys(marks).length)return null;
 const by=Object.fromEntries(Array.from("ABCD",c=>[c,Object.entries(marks)
   .filter(([k])=>k.endsWith(c)).reduce((sum,[,v])=>sum+v,0)]));
 return {id:p.id,title:p.title,by,total:Object.values(by).reduce((s,n)=>s+n,0)};
}
