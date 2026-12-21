import { useState } from "react";
import s from "./practice.module.css";

// A single inline figure in a bank item is data, never raw HTML, SVG or an external URL.
// Only local geometry, colours, and plain text can be drawn.
function bounded(v:unknown, min:number, max:number):v is number {
  return typeof v==="number" && Number.isFinite(v) && v>=min && v<=max;
}
function paint(v:unknown):v is string {
  return typeof v==="string" && /^(none|#[0-9a-f]{6})$/i.test(v);
}
function shape(row:unknown,i:number) {
  if (!Array.isArray(row)) return null;
  const [kind,x,y,a,b,c,d,e,f] = row;
  if (kind==="p" && typeof x==="string" && x.length<=5000 &&
      /^[Mm][0-9. ,+A-Za-z-]+$/.test(x) && !/[^MmZzLlHhVvCcSsQqTtAa0-9., +\-]/.test(x) &&
      paint(y) && bounded(a,0,12) && paint(b) && (c===0 || c===1)) {
    return <path key={i} d={x} stroke={y} strokeWidth={a} fill={b}
      strokeDasharray={c ? "6 5" : undefined} strokeLinecap="round" strokeLinejoin="round" />;
  }
  if (!bounded(x,-10,650) || !bounded(y,-10,610)) return null;
  if (kind==="o" && bounded(a,1,300) && paint(b) && paint(c) && bounded(d,0,10))
    return <circle key={i} cx={x} cy={y} r={a} fill={b} stroke={c} strokeWidth={d}/>;
  if (kind==="t" && typeof a==="string" && a.length<=110 && bounded(b,10,36)
      && (c==="middle" || c==="start" || c==="end") && paint(d) && (e===400 || e===700)
      && bounded(f,-180,180))
    return <text key={i} x={x} y={y} fontFamily="Arial, sans-serif" fontSize={b}
      fill={d} fontWeight={e} textAnchor={c} transform={f ? "rotate("+f+" "+x+" "+y+")" : undefined}>{a}</text>;
  return null;
}

export default function Figure({source}:{source:string}) {
  const [larger,setLarger] = useState(false);
  const fallback=<p role="status">Diagram unavailable. Use the information in the question.</p>;
  if (source.length>18000) return fallback;
  try {
    const spec=JSON.parse(source);
    if (!spec || !bounded(spec.h,70,600) || typeof spec.alt!=="string" || !spec.alt ||
        typeof spec.caption!=="string" || !Array.isArray(spec.ink) || !spec.ink.length ||
        spec.ink.length>260) return fallback;
    const drawing=spec.ink.map(shape);
    if (drawing.includes(null)) return fallback;
    return <figure className={s.figure}>
      <div className={s.canvas} tabIndex={0} role="region" aria-label="Question diagram">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox={"0 0 640 "+spec.h} role="img"
          aria-label={spec.alt} style={larger ? {width:"960px",maxWidth:"none"} : undefined}>
          <title>{spec.alt}</title>{drawing}
        </svg>
      </div>
      <figcaption>{spec.caption}<button type="button" aria-pressed={larger}
        onClick={()=>setLarger(!larger)}>{larger ? "Fit diagram" : "Enlarge diagram"}</button></figcaption>
    </figure>;
  } catch { return fallback; }
}
