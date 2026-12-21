import type { Course } from "@/lib/myp/catalog";
import s from "./myp.module.css";
export const symbols:Record<Course,string> = {MS:"π", ME:"Σ", PHY:"λ", CHE:"H₂", BIO:"α", INT:"Δ"};
export function Orbit({symbol}:{symbol:string}) {
  return <svg viewBox="0 0 220 160" fill="none" aria-hidden="true" className={s.orbit}>
    <g stroke="#d9b65e" strokeWidth="1.1">
      <ellipse cx="110" cy="80" rx="95" ry="40" transform="rotate(-34 110 80)"/>
      <ellipse cx="110" cy="80" rx="95" ry="40" transform="rotate(34 110 80)"/>
      <circle cx="110" cy="80" r="67" strokeDasharray="2 5"/>
    </g>
    <circle cx="52" cy="26" r="5" fill="#fec94f"/><circle cx="186" cy="89" r="4" fill="#7a1f24"/>
    <path fill="#d09b20" d="M190 12q0 12 12 12-12 0-12 12 0-12-12-12 12 0 12-12M30 103q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8"/>
    <text x="109" y="104" fontFamily="Georgia,serif" fontStyle="italic" fill="#7a1f24" textAnchor="middle" fontSize={symbol.length>1 ? "56" : "81"}>{symbol}</text>
  </svg>;
}
