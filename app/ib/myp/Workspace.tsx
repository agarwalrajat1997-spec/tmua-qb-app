"use client";
import {useState,useRef,useId,type PointerEvent} from "react";
import {ChartNoAxesCombined, Table2, PenTool, Calculator, ChartColumn, Undo2} from "lucide-react";
import {parseRows,axis,statistics,type GraphMode} from "./measure";
import s from "./tools.module.css";
type Ink={pts:string; color:string};
type Book={fields?:Record<string,string>;ink?:Ink[];cells?:Record<string,string>};
type Props={value:string;edit:(v:string)=>void;locked:boolean;hint?:string};
const tabs=[["Graph",ChartNoAxesCombined],["Histogram",ChartColumn],["Table",Table2],["Sketch",PenTool],["Statistics",Calculator]] as const;
type Tab=(typeof tabs)[number][0];
const fmt=(x:number)=>String(Number(x.toPrecision(7)));
function read(text:string):Book{
 if(!text)return {};
 try{const b=JSON.parse(text); if(b && typeof b==="object")return b;}catch{}
 // Upgrade old plot drafts from the same tab.
 const [x,y,...rows]=text.split("\n");
 return {fields:{gx:x,gy:y,graw:rows.join("\n")}};
}
export function hasWork(value:string){
 const b=read(value),fields=b.fields||{};
 return !!(b.ink?.length||Object.values(b.cells||{}).some(x=>x.trim())||
   [fields.graw,fields.hraw,fields.stats].some(x=>x?.trim()));
}
export default function Workspace({value,edit,locked,hint=""}:Props){
 const first:Tab=/histogram/i.test(hint)?"Histogram":/graph|plot/i.test(hint)?"Graph":/table|tabulate/i.test(hint)?"Table":/draw|sketch|annotate/i.test(hint)?"Sketch":"Graph";
 const [tab,choose]=useState<Tab>(first);
 const [stroke,draw]=useState("");
 const [colour,pick]=useState("#185c76");
 const pointer=useRef<number|null>(null);
 const seq=useId();
 const b=read(value),f=b.fields||{},ink=b.ink||[],cells=b.cells||{};
 const patch=(change:Partial<Book>)=>{if(!locked)edit(JSON.stringify({...b,...change}))};
 const update=(fields:Record<string,string>)=>patch({fields:{...f,...fields}});
 const bars=tab==="Histogram",pre=bars?"h":"g";
 const val=(k:string)=>f[pre+k]||"";
 const field=(k:string,label:string,tip="",n=34)=><label>{label}<input disabled={locked} maxLength={n} placeholder={tip} value={val(k)} onChange={e=>update({[pre+k]:e.target.value})}/></label>;
 const mode:GraphMode=bars?"bars":f.path==="yes"?"path":"points";
 const {data,error}=parseRows(val("raw"),mode);
 const X=axis(bars?data.flatMap(v=>[v[0],v[1]]):data.map(v=>v[0]),val("x0"),val("x1"),val("dx"));
 const Y=axis(bars?[0,...data.map(v=>v[2]!)]:data.flatMap(v=>v.slice(1) as number[]),val("y0"),val("y1"),val("dy"));
 const x=(a:number)=>68+520*X!.ratio(a),y=(a:number)=>288-250*Y!.ratio(a);
 const endpoints=(f.trend||"").trim().split(/[,\s]+/).map(Number);
 const trendOK=X&&Y&&endpoints.length===4&&endpoints.every((v,i)=>Number.isFinite(v)&&(i%2?Y:X).ratio(v)>=0&&(i%2?Y:X).ratio(v)<=1);
 const count=(n:number)=>Array.from({length:n},(_,i)=>i);
 const rows=Number(f.nr)||6,cols=Number(f.nc)||3;
 const stats=statistics(f.stats||"",f.kind||"single");
 function pt(ev:PointerEvent<SVGSVGElement>){
  const p=ev.currentTarget.getBoundingClientRect();
  const n=(v:number,m:number)=>Math.max(0,Math.min(m,Math.round(v)));
  return n((ev.clientX-p.left)*640/p.width,640)+","+n((ev.clientY-p.top)*320/p.height,320);
 }
 function stop(ev:PointerEvent<SVGSVGElement>){
  if(pointer.current!==ev.pointerId)return;
  pointer.current=null;
  if(!locked&&stroke)patch({ink:[...ink,{pts:stroke+" "+pt(ev),color:colour}]});
  draw("");
 }
 function transfer(to:Tab){
  const raw=count(rows).map(i=>count(cols).map(j=>cells[i+"."+j]?.trim()||"").join(",")).filter(t=>t.replaceAll(",","")).join("\n");
  const key=to==="Histogram"?"h":"g";
  update({[key+"x"]:cells["-1.0"]||"",[key+"y"]:cells["-1."+(cols-1)]||"",[key+"raw"]:raw});
  choose(to);
 }
 return <details className={s.tools}>
   <summary>Working tools{hasWork(value)?" · work recorded":""}</summary>
   <div className={s.tabs}>{tabs.map(([name,Icon])=>{
    const mark=name==="Graph"?f.graw:name==="Histogram"?f.hraw:name==="Statistics"?f.stats:name==="Table"?Object.values(cells).some(Boolean):ink.length>0;
    return <button key={name} type="button" aria-pressed={name===tab} onClick={()=>choose(name)}><Icon size={16}/>{name}{mark?" •":""}</button>
   })}</div>
   {(tab==="Graph"||bars)&&<>
   <div className={s.inputs}>{field("x","Horizontal axis","Quantity (unit)")}{field("y","Vertical axis",bars?"Frequency":"Quantity (unit)")}</div>
   <label>{bars?"Lower boundary, upper boundary, frequency":"x, y or x, y₁, y₂"}
    <textarea disabled={locked} spellCheck={false} maxLength={4500} rows={4} placeholder={bars?"0, 5, 3\n5, 10, 7":"1, 4\n2, 6\n3, 9"} value={val("raw")} onChange={e=>update({[pre+"raw"]:e.target.value})}/></label>
   <p className={s.help}>Enter one {bars?"equal-width class":"point"} per row. Blank scale fields use automatic values. Choose a scale yourself when the task asks for it.</p>
   <div className={s.axes}>{["x","y"].flatMap(k=>["0","1","d"].map((a,i)=><div key={k+a}>{field(a==="d"?"d"+k:k+a,k+" "+["min","max","step"][i],"Auto",14)}</div>))}</div>
   {!bars&&<div className={s.inputs}><label>Display<select disabled={locked} value={f.path||"no"} onChange={e=>update({path:e.target.value})}><option value="no">Points</option><option value="yes">Join in row order</option></select></label>{field("series","Series key","Circle, square",60)}</div>}
   {!bars&&<label>Trend segment · optional. Enter two endpoints (x₁, y₁, x₂, y₂)
     <input maxLength={88} value={f.trend||""} placeholder="0, 1, 6, 13" disabled={locked} onChange={e=>update({trend:e.target.value})}/></label>}
   {!bars&&f.trend&&!trendOK&&<p role="alert">Choose two points inside your graph limits.</p>}
   {error?<p role="alert">{error}</p>:!X||!Y?<p role="alert">Check the scale. Include all values and choose 1 to 12 tick intervals per axis.</p>:
    <svg viewBox="0 0 640 350" className={s.canvas} role="img" aria-label={tab+" of "+val("y")+" against "+val("x")}>
    {X.ticks.map((v,i)=><g key={"x"+i}><path d={"M"+x(v)+" 38v250"} stroke="#dfe7e8"/><text x={x(v)} y={307} textAnchor="middle" fontSize="12">{fmt(v)}</text></g>)}
    {Y.ticks.map((v,i)=><g key={"y"+i}><path d={"M68 "+y(v)+"h520"} stroke="#dfe7e8"/><text x={62} y={y(v)+4} textAnchor="end" fontSize="12">{fmt(v)}</text></g>)}
    <path d="M68 38v250h520" fill="none" stroke="#334045" strokeWidth={1.7}/>
    {bars?data.map(([a,h,n],i)=><rect key={i} x={x(a)} y={y(n!)} width={x(h)-x(a)} height={y(0)-y(n!)} fill="#c7e6e3" stroke="#08655f" strokeWidth={1.5}/>):[1,2].map((j)=><g key={j}>
    {mode==="path"&&<polyline points={data.filter(v=>v[j]!==undefined).map(v=>x(v[0])+","+y(v[j]!)).join(" ")} stroke={j===1?"#006e70":"#8d2130"} strokeWidth="2" fill="none"/>}
    {data.map((v,i)=>v[j]===undefined?null:j===1?<circle key={i} r={4} cx={x(v[0])} cy={y(v[1])} fill="#006e70"/>:<rect key={i} width={8} height={8} x={x(v[0])-4} y={y(v[2]!)-4} fill="none" stroke="#8d2130" strokeWidth={2}/>)}</g>)}
    {!bars&&trendOK&&<line stroke="#a35b14" strokeWidth="2.5" strokeDasharray="7 3" x1={x(endpoints[0])} y1={y(endpoints[1])} x2={x(endpoints[2])} y2={y(endpoints[3])}/>}
    <text x="328" y="337" textAnchor="middle" fontSize={15}>{val("x")}</text><text x={68} y={20} fontSize={15}>{val("y")}</text></svg>}
    {!bars&&val("series")&&<small>● / □ &nbsp; {val("series")}</small>}
   </>}

   {tab==="Table"&&<>
    <p className={s.help}>Put quantities and units in the first row. Use two columns for x and y, three for two series or a histogram.</p>
    <div className={s.scroll}><table><tbody>{[-1,...count(rows)].map(i=><tr key={i}>{count(cols).map(j=>{
     const k=i+"."+j;return <td key={j}><input disabled={locked} maxLength={i<0?34:28} value={cells[k]||""} placeholder={i<0?"Column "+(j+1):""}
      aria-label={(i<0?"Header":"Row "+(i+1))+" column "+(j+1)}
      onChange={e=>patch({cells:{...cells,[k]:e.target.value}})}/></td>})}</tr>)}</tbody></table></div>
    {!locked&&<div className={s.tabs}>
     <button type="button" disabled={rows>=24} onClick={()=>update({nr:String(rows+1)})}>+ Row</button>
     <button type="button" disabled={cols>=8} onClick={()=>update({nc:String(cols+1)})}>+ Column</button>
     <button type="button" disabled={cols<=2||Object.entries(cells).some(([k,v])=>k.endsWith("."+(cols-1))&&v)} onClick={()=>update({nc:String(cols-1)})}>Remove empty last column</button>
     {cols<=3&&<button type="button" disabled={!!f.graw||!Object.values(cells).some(Boolean)} onClick={()=>transfer("Graph")}>Copy to empty graph</button>}
     {cols===3&&<button type="button" disabled={!!f.hraw||!Object.values(cells).some(Boolean)} onClick={()=>transfer("Histogram")}>Copy to empty histogram</button>}
    </div>}
   </>}
   {tab==="Sketch"&&<>
    <p className={s.help}>Use a mouse, pen or finger. For keyboard entry, describe the labels and coordinates in your answer.</p>
    <svg className={s.ink} viewBox="0 0 640 320" role="img" aria-label={"Your diagram with "+ink.length+" strokes"}
     onPointerDown={ev=>{if(locked||pointer.current!==null||ink.length>=120)return;
       ev.currentTarget.setPointerCapture(ev.pointerId);pointer.current=ev.pointerId;draw(pt(ev));}}
     onPointerMove={ev=>{if(locked||pointer.current!==ev.pointerId)return;const p=pt(ev);draw(old=>old.length<5000?old+" "+p:old);}}
     onLostPointerCapture={stop} onPointerUp={stop} onPointerCancel={stop}>
     <defs><pattern id={seq} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#deeaed" fill="none"/></pattern></defs>
     <rect width={640} height={320} fill={"url(#"+seq+")"}/>
     {ink.concat(stroke?[{pts:stroke,color:colour}]:[]).map((l,i)=><polyline key={i} stroke={l.color} fill="none" points={l.pts} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.3}/>)}
    </svg>
    {!locked&&<div className={s.tabs}>
     {["#185c76","#9b2739","#212932"].map((v,i)=><button type="button" style={{color:v}} key={v} aria-pressed={colour===v} onClick={()=>pick(v)}>{["Blue","Red","Black"][i]}</button>)}
     <button type="button" disabled={!ink.length} onClick={()=>patch({ink:ink.slice(0,-1)})}><Undo2 size={15}/> Undo</button>
     {ink.length>=120&&<span>120 strokes reached. Undo a stroke to continue.</span>}
    </div>}
   </>}
   {tab==="Statistics"&&<>
    <div className={s.inputs}><label>Data format<select value={f.kind||"single"} disabled={locked} onChange={e=>update({kind:e.target.value})}><option value="single">Single values</option><option value="freq">Value, frequency</option><option value="pairs">Paired values (x, y)</option></select></label>
    <label>One record per row<textarea disabled={locked} maxLength={3000} rows={5} placeholder={f.kind==="freq"?"5, 3\n15, 8":f.kind==="pairs"?"2, 6\n3, 8":"5\n10\n15"} value={f.stats||""} onChange={e=>update({stats:e.target.value})}/></label></div>
    {!stats?<p className={s.help}>{f.stats?"Check each value and the selected format. Frequencies must be non-negative integers with a positive total.":"For grouped estimates enter class midpoints and their frequencies."}</p>:<div className={s.results}>{Object.entries(stats).map(([label,v])=><div key={label}><small>{label}</small><b>{v===null?"Undefined":fmt(v)}</b></div>)}</div>}
   </>}
   <small className={s.help}>Work stays in this tab. Include your conclusion and any method the question asks for in your response.</small>
 </details>;
}
