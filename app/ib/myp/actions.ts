"use server";

import { isCourse } from "@/lib/myp/catalog";
import { membership } from "./data";

const validId = (id:unknown):id is string => typeof id==="string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{1,79}$/.test(id);

export async function saveProfile(year:number,course:string):Promise<boolean> {
  if ((year!==4 && year!==5) || !isCourse(course)) return false;
  const member = await membership();
  if (member.state!=="ok") return false;
  const {error} = await member.db.from("myp_profiles")
    .upsert({user_id:member.userId,year,course},{onConflict:"user_id"});
  return !error;
}

export async function getQuestion(id:string):Promise<{prompt:string;options:string[]|null}|null> {
  if (!validId(id)) return null;
  const member = await membership();
  if (member.state!=="ok") return null;
  const {data,error} = await member.db.from("myp_questions")
    .select("prompt,options").eq("id",id).eq("status","published").maybeSingle();
  return error || !data ? null : {prompt:data.prompt,options:data.options};
}

export async function submitAnswer(id:string,answer:string):Promise<{
  solution:string;correct_index:number|null;attempt:string;
}|null> {
  if (!validId(id) || typeof answer!=="string" || !answer.trim() || answer.length>6000) return null;
  const member = await membership();
  if (member.state!=="ok") return null;
  const {db,userId} = member;
  const {data:q,error} = await db.from("myp_questions")
    .select("marks,options,correct_index,solution").eq("id",id).eq("status","published").maybeSingle();
  if (error || !q?.solution) return null;
  if (q.options && (!/^[0-5]$/.test(answer) || Number(answer)>=q.options.length)) return null;
  const score = q.options ? (Number(answer)===q.correct_index ? q.marks : 0) : null;
  // Keep marks and timing only. Written work stays out of the database.
  const saved = await db.from("myp_attempts").insert({
    question_id:id,user_id:userId,self_marked:!q.options,score,max_marks:q.marks,
  }).select("id").single();
  if (saved.error || !saved.data) return null;
  return {solution:q.solution,correct_index:q.correct_index,attempt:saved.data.id};
}

export async function markWritten(attempt:string,score:number):Promise<boolean> {
  if (typeof attempt!=="string" || !/^[a-f0-9-]{36}$/i.test(attempt) ||
      !Number.isInteger(score) || score<0 || score>25) return false;
  const member = await membership();
  if (member.state!=="ok") return false;
  const {data,error} = await member.db.from("myp_attempts").update({score})
    .eq("id",attempt).eq("user_id",member.userId).eq("self_marked",true)
    .is("score",null).gte("max_marks",score).select("id").maybeSingle();
  return !error && !!data;
}

export async function saveObjective(id:string,save:boolean):Promise<boolean> {
  if (!validId(id) || typeof save!=="boolean") return false;
  const member=await membership();
  if (member.state!=="ok") return false;
  const table=member.db.from("myp_saved_objectives");
  if (save) {
    const {error}=await table.insert({user_id:member.userId,objective_id:id});
    return !error || error.code==="23505";
  }
  const {error}=await table.delete().eq("user_id",member.userId).eq("objective_id",id);
  return !error;
}
