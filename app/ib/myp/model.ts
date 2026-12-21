import type { Course, Row } from "@/lib/myp/catalog";
export const levels = ["Foundation","Exam Standard","Advanced"] as const;
export type Summary = {
  id:string;
  objective_id:string;
  title:string;
  level:typeof levels[number];
  criterion:"A"|"B"|"C"|"D";
  marks:number;
};
export type Profile = {year:4|5;course:Course};
export type Bank = {
  email:string;
  profile:Profile|null;
  objectives:Row[];
  saved?:string[];
  questions:Summary[];
  scores:Record<string,number>;
};
