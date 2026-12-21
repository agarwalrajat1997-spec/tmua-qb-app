import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { membership, loadBank } from "./data";
import { Unavailable } from "./Frame";
import Portal from "./Portal";

export const dynamic = "force-dynamic";
export const metadata:Metadata = {title:"IB MYP 4 & 5 | Thriving Scholars",robots:{index:false,follow:false}};

export default async function MypPage() {
  const member = await membership();
  if (member.state==="signin") redirect("/ib-login?next=%2Fib%2Fmyp");
  if (member.state!=="ok") return <Unavailable email={member.email}/>;
  const bank = await loadBank(member).catch(()=>null);
  return bank ? <Portal bank={bank}/> : <Unavailable/>;
}
