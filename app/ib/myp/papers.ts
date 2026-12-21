"use server";

import { membership } from "./data";
import { isCourse } from "@/lib/myp/catalog";
import { validateScores,type Offer,type Scheme,type Sitting } from "./paper";

const valid=(id:unknown)=>typeof id==="string" && /^[A-Z0-9-]{4,48}$/.test(id);
const attempt=(id:unknown)=>typeof id==="string" && /^[a-f0-9-]{36}$/i.test(id);
const fields="id,started_at,submitted_at,scores";

export async function listPapers(course:string):Promise<Offer[]|null>{
  if(!isCourse(course)) return null;
  const m=await membership();
  if(m.state!=="ok") return null;
  const {data,error}=await m.db.from("myp_mock_papers").select("id,course,title,minutes")
    .eq("status","published").eq("course",course).order("id");
  if(error || !data) return null;
  const rows=await Promise.all(data.map(async p=>{
    const q=await m.db.from("myp_mock_sessions").select(fields)
      .eq("user_id",m.userId).eq("paper_id",p.id).order("started_at",{ascending:false}).limit(1).maybeSingle();
    return q.error ? null : {...p,latest:q.data};
  }));
  return rows.some(e=>!e)?null:rows as Offer[];
}

export async function openPaper(id:string,review?:string):Promise<Sitting|null>{
  if(!valid(id) || (review!==undefined && !attempt(review)))return null;
  const m=await membership();
  if(m.state!=="ok")return null;
  const {data:p,error}=await m.db.from("myp_mock_papers").select("id,course,title,minutes,body")
    .eq("status","published").eq("id",id).maybeSingle();
  if(!p || error)return null;
  const find=()=>m.db.from("myp_mock_sessions").select(fields).eq("user_id",m.userId).eq("paper_id",id);
  let r=review ? await find().eq("id",review).not("submitted_at","is",null).maybeSingle()
    : await find().is("submitted_at",null).maybeSingle();
  if(!review && !r.error && !r.data){
    r=await m.db.from("myp_mock_sessions").insert({user_id:m.userId,paper_id:id}).select(fields).single();
    if(r.error?.code==="23505")r=await find().is("submitted_at",null).maybeSingle();
  }
  if(r.error || !r.data)return null;
  return {...p,session:r.data,remaining:review?0:Math.max(0,Date.parse(r.data.started_at)+p.minutes*60000-Date.now())} as Sitting;
}

export async function submitPaper(id:string,session:string):Promise<Scheme|null>{
  if(!valid(id)||!attempt(session))return null;
  const m=await membership();
  if(m.state!=="ok")return null;
  const lock=await m.db.from("myp_mock_sessions").update({submitted_at:new Date().toISOString()})
    .eq("user_id",m.userId).eq("paper_id",id).eq("id",session).is("submitted_at",null);
  if(lock.error)return null;
  const own=await m.db.from("myp_mock_sessions").select("id").eq("user_id",m.userId)
    .eq("paper_id",id).eq("id",session).not("submitted_at","is",null).maybeSingle();
  if(own.error || !own.data)return null;
  const key=await m.db.from("myp_mock_papers").select("scheme").eq("id",id).eq("status","published").maybeSingle();
  return key.error || !key.data ? null : key.data.scheme as Scheme;
}

export async function scorePaper(id:string,session:string,scores:Record<string,number>):Promise<boolean>{
  if(!valid(id)||!attempt(session))return false;
  const m=await membership();
  if(m.state!=="ok")return false;
  const p=await m.db.from("myp_mock_papers").select("body").eq("id",id).eq("status","published").maybeSingle();
  if(p.error || !p.data || !validateScores(p.data.body,scores))return false;
  const row=await m.db.from("myp_mock_sessions").update({scores}).eq("user_id",m.userId)
    .eq("paper_id",id).eq("id",session).not("submitted_at","is",null).is("scores",null).select("id").maybeSingle();
  return !row.error && !!row.data;
}
