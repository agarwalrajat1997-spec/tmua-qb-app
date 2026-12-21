"use client";

type Props={value:string; locked:boolean; edit:(v:string)=>void};

export default function Plot({value,locked,edit}:Props) {
  const [xName="",yName="",...lines]=value.split("\n");
  const rows=lines.map(s=>s.trim()).filter(Boolean);
  const xy=rows.map(s=>s.split(/[,\s]+/).map(Number)).filter(p=>(p.length===2||p.length===3) && p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e10));
  function scale(i:number) {
    const vals=i===0?xy.map(p=>p[0]):xy.flatMap(p=>p.slice(1));
    const low=Math.min(0,...vals),high=Math.max(0,...vals);
    const spread=high-low || 1;
    return {at:(v:number)=>(v-low)/spread,label:(k:number)=>Number((low+k*spread/4).toPrecision(4))};
  }
  const X=scale(0),Y=scale(1);
  return <details open={locked?!!value:undefined}>
    <summary>Graph workspace · optional</summary>
    <p>Name the axes with units. Enter x, y on each line. For two series, enter x, y₁, y₂. Circles show the first series and squares the second. Give the key and describe any fitted line in your answer.</p>
    <label>Horizontal axis<input disabled={locked} maxLength={42} value={xName} onChange={e=>edit([e.target.value,yName,...lines].join("\n"))}/></label>
    <label>Vertical axis<input disabled={locked} maxLength={42} value={yName} onChange={e=>edit([xName,e.target.value,...lines].join("\n"))}/></label>
    <label>Coordinates<textarea disabled={locked} rows={4} maxLength={600} value={lines.join("\n")} onChange={e=>edit([xName,yName,e.target.value].join("\n"))} /></label>
    {xy.length!==rows.length && <p role="alert">Use two or three numbers per row.</p>}
    {!!xy.length && <svg viewBox="0 0 600 340" role="img" aria-label={yName+" against "+xName}>
      {[0,1,2,3,4].map(i=><g key={i} fontSize={13}>
        <path d={"M"+(98+i*113)+" 26v240M98 "+(26+i*60)+"h452"} stroke="#cbd5df"/>
        <text x={98+i*113} y={288} textAnchor="middle">{X.label(i)}</text>
        <text x={88} y={271-i*60} textAnchor="end">{Y.label(i)}</text>
      </g>)}
      <path d={"M98 "+(266-240*Y.at(0))+"h452M"+(98+452*X.at(0))+" 26v240"} stroke="#263548" />
      {xy.map(([x,y],i)=><circle key={i} r={4.5} cx={98+452*X.at(x)} cy={266-240*Y.at(y)} fill="#006e70"/>)}
      {xy.map(([x,,v],i)=>v===undefined?null:<rect key={"s"+i} width={8} height={8} x={94+452*X.at(x)} y={262-240*Y.at(v)} stroke="#923024" fill="none" strokeWidth={2}/>)}
      <text x={320} y={321} textAnchor="middle">{xName}</text>
      <text x={10} y={15} fontSize={14}>{yName}</text>
    </svg>}
  </details>;
}
