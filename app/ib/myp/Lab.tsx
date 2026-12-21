"use client";
import {useState} from "react";
import s from "./tools.module.css";
export type Cards={label:string;unit:string;options:{setting:string;readings:string[]}[]};
type Setting=[string,number[],number];
const span=(a:number,b:number,step=1)=>Array.from({length:Math.round((b-a)/step)+1},(_,i)=>Number((a+step*i).toFixed(4)));
const models:Record<string,[string,Setting[]]>={
 PHY:["Generator", [["Speed (rev/s)",span(1,8),2],["Coil turns",[100,200,300],200],["Gap (cm)",span(1,5),2],["Magnet strength",span(1,3),2],["Rotations",span(1,10),5]]],
 CHE:["Gas sensor", [["Chip diameter (mm)",[1,2,4,8],1],["Mass (g)",span(0.5,3,0.5),1],["Acid (mol/L)",span(0.25,1,0.25),1],["Temperature (°C)",span(15,45),25],["Reservoir (mL)",[100,250,500],250],["Log interval (s)",[1,5,20],1]]],
 INT:["Floating cylinder",[["Salt (g/kg)",span(0,100),0],["Temperature (°C)",span(10,30),20],["Cylinder mass (g)",span(60,100),90]]],
 BIO:["Pollinator crossings",[["Unlit length (m)",span(0,40,10),0],["Light (lux)",[5,10,20,40],20],["Wind (m/s)",[0,1,2,3],1],["Temperature (°C)",span(10,30),20],["Flowers per m²",[5,10,15,20],10]]],
 IV:["Voltage sweep",[["Voltage (V)",span(0,6),0]]]
};
export function experiment(id:string){
 if(id.startsWith("PHY02.07-TS03C"))return "IV";
 if(id.startsWith("PHY02.04-TS03B"))return "PHY";
 if(id.startsWith("CHE06.11-TS03A"))return "CHE";
 return "";
}
// Read the original values from the authenticated prompt. If its format changes, keep the table.
export function recordsFor(id:string,text:string){
 const cylinder=id==="INT08.03-TS03A";
 if(!cylinder&&id!=="INT08.03-TS03C")return null;
 const table=text.match(/^\|[^\n]+(?:\n\|[^\n]+)+/m)?.[0];
 if(!table)return null;
 const rows=table.split("\n").slice(2).map(s=>s.slice(1,-1).split("|"));
 if(rows.length!==5||rows.some(r=>r.length!==(cylinder?5:4)))return null;
 const options=rows.map(r=>({
   setting:cylinder?r[0]+" · "+r[1]+" g/kg · "+r[2]+" °C · "+r[3]+" g":r[0]+" g/cm³",
   readings:(cylinder?r[4].split(/,\s*/):r.slice(1)).map(s=>s+(cylinder?" cm":" V"))
 }));
 if(options.some(o=>o.readings.length!==3))return null;
 const cards:Cards={label:cylinder?"Cylinder releases":"Density probe at 20 °C",unit:"",options};
 const note=cylinder?"Select a set and a release to read the submerged length.":"Choose each density and collect three readings from the probe at 20 °C.";
 return {cards,table,prompt:text.replace(table,note)};
}
type Row={settings:string[];out:string;detail?:string};
export function takeReading(m:string,v:number[],random=Math.random):Row{
 const [a,b,c,d,h]=v;
 const noisy=()=>random()*2-1;
 const settings=v.map(String);
 if(m==="PHY"){
   const speed=Number((a+noisy()*.05).toFixed(2));
   return {settings,out:speed.toFixed(2)+" rev/s · "+(speed*.5*(b/200)*(2/c)*(d/2)).toFixed(2)+" V peak",detail:"Observation time "+(h/speed).toFixed(3)+" s"};
 }
 if(m==="IV")return {settings,out:Math.min(50,10*a)+" mA"};
 if(m==="INT")return {settings,out:(c/(10*(1+0.00076*a-0.00021*(b-20)))+noisy()*.12).toFixed(1)+" cm submerged"};
 if(m==="CHE"){
  const limit=Math.min(b,h*c/20);
  const cap=240*limit;
  const track=span(0,60).map(t=>t?Math.max(0,cap*(1-Math.exp(-t*.04*c*2**((d-25)/10)/a))+noisy()*.3).toFixed(1):"0.0");
  return {settings,out:(h*c>20*b?"Acid in excess":"Acid not in excess")+" · "+track[60]+" cm³ at 60 s",
    detail:track.map((x,t)=>t+" s → "+x+" cm³").filter((_,i)=>i%(v[5]||1)===0).join("   ·   ")};
 }
 const events:{id:number;t:number}[]=[];
 const p=Math.max(.05,Math.min(.92,.275+a*.008-.003*(b-20)-.034*(c-1)-.001*(d-20)**2+.006*(h-10)));
 for(let i=1;i<=40;i++)if(random()<p){
   const t=1+Math.floor(60*random());
   events.push({id:i,t});
   if(t<52&&random()<.15)events.push({id:i,t:t+1+Math.floor(7*random())});
 }
 return {settings,out:events.length+" logged events · 60 min",detail:events.sort((u,w)=>u.t-w.t).map(e=>e.t+" min · ID "+e.id).join("   /   ")||"No arrivals"};
}

export default function Lab({model="",cards,value,edit,locked}:{model?:string;cards?:Cards;value:string;edit:(v:string)=>void;locked:boolean}){
 const [set,change]=useState<Record<number,number>>({});
 const [selected,select]=useState(0),[trial,selectTrial]=useState(0);
 if(!cards&&!models[model])return null;
 const [title,controls]=models[model]||["",[]];
 const values=controls.map((a,i)=>set[i]??a[2]);
 let runs:Row[]=[];
 try{const z=JSON.parse(value||"[]");if(Array.isArray(z))runs=z;}catch{}
 const chosen=cards?.options[selected];
 const headings=cards?["Setting","Trial"]:controls.map(c=>c[0]);
 function run(){
  if(locked||runs.length>=60)return;
  const rec=chosen?{settings:[chosen.setting,String(trial+1)],out:chosen.readings[trial]}:takeReading(model,values);
  edit(JSON.stringify([...runs,rec]));
 }
 const last=runs.at(-1);
 return <details className={s.lab} open={!!value||undefined}>
  <summary>{cards?"Collect observations · "+cards.label:"Virtual investigation · "+title}</summary>
  <p className={s.help}>{cards?"Choose a setting and a trial to reveal a recorded observation. Reopening the same trial gives the same record.":"Use these simulated readings for your pilot. Each run starts a fresh trial with the selected settings."} Include the evidence you use in your written answer. {cards?.unit}</p>
  <div className={s.settings}>
   {chosen&&cards?<><label>Setting<select disabled={locked} value={selected} onChange={e=>{select(Number(e.target.value));selectTrial(0)}}>{cards.options.map((x,i)=><option key={i} value={i}>{x.setting}</option>)}</select></label>
     <label>Trial<select disabled={locked} value={trial} onChange={e=>selectTrial(Number(e.target.value))}>{chosen.readings.map((_,i)=><option value={i} key={i}>{i+1}</option>)}</select></label></>:controls.map(([name,options],i)=>
     <label key={name}>{name}<select disabled={locked} value={values[i]} onChange={e=>change({...set,[i]:Number(e.target.value)})}>{options.map(x=><option key={x}>{x}</option>)}</select></label>)}
  </div>
  {!locked&&<div className={s.tabs}>
   <button className={s.run} type="button" disabled={runs.length>=60} onClick={run}>{cards?"Read observation":"Run trial"}</button>
   {!cards&&<button type="button" onClick={()=>change({})}>Reset settings</button>}
   {runs.length>0&&<button type="button" onClick={()=>edit(JSON.stringify(runs.slice(0,-1)))}>Undo latest</button>}
   <small>{runs.length} / 60 readings</small>
  </div>}
  {last&&<><p role="status"><b>Latest · {last.out}</b></p>
   {last.detail&&<div className={s.scroll} style={{padding:12,whiteSpace:"pre-wrap",maxHeight:135}}>{last.detail}</div>}
   <div className={s.scroll}><table><thead><tr><th>Record</th>{headings.map(c=><th key={c}>{c}</th>)}<th>Reading</th></tr></thead>
    <tbody>{runs.map((r,i)=><tr key={i}><td>{i+1}</td>{r.settings.map((x,j)=><td key={j}>{x}</td>)}<td>{r.out}{r.detail&&<details><summary>View log</summary>{r.detail}</details>}</td></tr>)}</tbody></table></div>
  </>}
 </details>;
}
