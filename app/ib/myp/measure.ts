export type Point=[number,number,number?];
export type GraphMode="points"|"path"|"bars";
export function parseRows(raw:string,mode:GraphMode){
 const data=raw.trim().split(/\n/).filter(t=>t.trim()).map(t=>t.trim().split(/[,\s]+/).map(Number));
 if(!data.length) return {data:[] as Point[],error:""};
 const three=data[0].length===3;
 const bad=data.some(row=>row.length!==data[0].length || row.length<2 || row.length>3 || row.some(n=>!Number.isFinite(n)||Math.abs(n)>1e9)) || raw.split("\n").some(t=>/(^\s*,|,\s*,|,\s*$)/.test(t));
 const fail=(error:string)=>({data:[] as Point[],error});
 if(bad||data.length>150)return fail("Enter up to 150 rows with the same number of finite values on each line. Use a decimal point.");
 if(mode==="bars"){
  const step=data[0][1]-data[0][0];
  if(!three||step<=0||data.some(([a,b,f],i)=>b<=a || Math.abs(b-a-step)>1e-7 || f<0 || (i>0&&a!==data[i-1][1])))
   return fail("Enter lower boundary, upper boundary and frequency for adjacent equal-width classes in increasing order. Use zero for an empty class.");
 }
 return {data:data as Point[],error:""};
}
export function axis(values:number[],lo="",hi="",step=""){
 const min=Math.min(0,...values),max=Math.max(0,...values);
 const span=max-min||1;
 const base=10**Math.floor(Math.log10(span/5));
 const auto=([1,2,2.5,5,10].find(n=>n*base>=span/5)??10)*base;
 const unit=step.trim()?Number(step):auto;
 const a=lo.trim()?Number(lo):Math.floor(min/unit)*unit;
 const b=hi.trim()?Number(hi):Math.ceil((max||(!min?1:0))/unit)*unit;
 const ticks=(b-a)/unit;
 if(![a,b,unit,ticks].every(Number.isFinite)||unit<=0||ticks<0.999999||ticks>12.000001||
   values.some(v=>v<a-1e-9 || v>b+1e-9))return null;
 return {ticks:Array.from({length:Math.floor(ticks+1e-7)+1},(_,i)=>a+i*unit),
   ratio:(v:number)=>(v-a)/(b-a)};
}
export function statistics(raw:string,kind:string){
 const rows=raw.trim().split(/\n/).filter(t=>t.trim()).map(t=>t.trim().split(/[,\s]+/).map(Number));
 if(!rows.length||rows.some(r=>r.length!==(kind==="single"?1:2)||r.some(n=>!Number.isFinite(n)||Math.abs(n)>1e9))||
 raw.split("\n").some(t=>/(^\s*,|,\s*,|,\s*$)/.test(t)))return null;
 const pairs=kind==="pairs";
 const weights=rows.map(r=>kind==="freq"?r[1]:1);
 const total=(a:number[])=>a.reduce((s,n)=>s+n,0);
 const n=total(weights);
 if(!n||weights.some(w=>!Number.isInteger(w)||w<0||w>1e7))return null;
 const sum=(fn:(r:number[])=>number)=>total(rows.map((r,i)=>weights[i]*fn(r)));
 const mx=sum(r=>r[0])/n;
 const xx=sum(r=>(r[0]-mx)**2);
 const result:Record<string,number|null>={"Count":n,"Mean x":mx,"Population σ":Math.sqrt(xx/n),"Sample s":n>1?Math.sqrt(xx/(n-1)):null};
 if(pairs){
   const my=sum(r=>r[1])/n,yy=sum(r=>(r[1]-my)**2);
   const xy=sum(r=>(r[0]-mx)*(r[1]-my));
   result["Mean y"]=my;
   result["Correlation r"]=xx>0&&yy>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
 }
 return result;
}
