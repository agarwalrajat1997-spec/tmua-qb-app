import type { Course } from "@/lib/myp/catalog";

export type Part = {id:string; ask:string; marks:Record<string,number>; graph?:boolean};
export type Section = {name:string; groups:{cards?:import("./Lab").Cards;name:string; source:string; parts:Part[]}[]};
export type Paper = {id:string; course:Course; title:string; minutes:number};
export type RecordCard = {id:string; started_at:string; submitted_at:string|null; scores:Record<string,number>|null};
export type Offer = Paper & {latest:RecordCard|null};
export type Sitting = Paper & {body:Section[]; session:RecordCard; remaining:number};
export type Scheme = Record<string, Record<string,string>>;
export function allocations(body:Section[]) {
  return body.flatMap(section=>section.groups.flatMap(g=>g.parts.flatMap(p=>
    Object.entries(p.marks).map(([criterion,max])=>({key:p.id+criterion,criterion,max})))));
}
export function validateScores(body:Section[], scores:unknown) {
  if(!scores || typeof scores!=="object" || Array.isArray(scores)) return false;
  const all=allocations(body);
  return Object.keys(scores).length===all.length && all.every(({key,max})=>{
    const v=(scores as Record<string,number>)[key];
    return Number.isInteger(v) && v>=0 && v<=max;
  });
}
