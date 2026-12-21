import type { Metadata } from "next";
import { Suspense } from "react";
import IBLoginClient from "./IBLoginClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "IB Sign in | Thriving Scholars", robots: { index: false, follow: false } };
import MypLogin from "../ib/myp/MypLogin";
import { safeLoginDestination } from "@/lib/auth/login-destination";

export default async function IbLoginPage({searchParams}:{searchParams:Promise<{next?:string;e?:string}>}) {
  const {next,e} = await searchParams;
  const path = safeLoginDestination(next).split("?")[0];
  if (path === "/ib/myp" || path === "/ib/myp/") return <MypLogin callbackError={Boolean(e)} />;
  return <Suspense fallback={<p>Loading your IB portal…</p>}><IBLoginClient /></Suspense>;
}
