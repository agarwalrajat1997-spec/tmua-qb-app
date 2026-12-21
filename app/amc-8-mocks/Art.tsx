export function Mark() {
  return <svg width="33" height="33" viewBox="0 0 72 72" aria-hidden>
    <path d="M0 0H72L36 36ZM72 36V72H36Z" fill="#173854"/>
    <path d="M0 0L36 36 0 72Z" fill="#087F78"/>
    <path d="M72 0V36L54 18ZM18 54H54L36 36Z" fill="#F4B94E"/>
    <path d="M54 18L72 36 54 54 36 36Z" fill="#97DCCC"/>
    <path d="M0 72H36L54 54H18Z" fill="#38A69D"/>
  </svg>;
}

function Cube({x,y,face,side,top}:{x:number;y:number;face:string;side:string;top:string}) {
  return <g transform={"translate("+x+" "+y+")"} stroke="#163d52" strokeWidth="1.45" strokeLinejoin="round">
    <path d="M0 0l27 15v31L0 31Z" fill={face}/>
    <path d="M27 15l27 -15v31L27 46Z" fill={side}/>
    <path d="M0 0l27 -15L54 0 27 15Z" fill={top}/>
  </g>;
}

export function Cover({hard}:{hard:boolean}) {
  const sea = {face:"#53beb0",side:"#167d78",top:"#b3ebdb"};
  const gold = {face:"#ffca66",side:"#ed9a45",top:"#ffeaae"};
  const blue = {face:"#5685b0",side:"#26547a",top:"#bdd9ee"};
  return <svg className="cover-art" viewBox="0 0 202 182" aria-hidden>
    <defs>
      <pattern id={hard?"dotB":"dotA"} width="10" height="10" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1" fill="#295778" opacity=".28"/>
      </pattern>
    </defs>
    <circle cx="102" cy="91" r="83" fill={hard?"#fff1d8":"#dcf4ed"}/>
    <rect x="3" y="6" width="196" height="169" fill={hard?"url(#dotB)":"url(#dotA)"}/>
    {hard ? <g>
      <path d="M12 99L118 157M24 82l124 69M41 77l104-57M107 163l81-45" fill="none" stroke="#173854" strokeDasharray="4 4" opacity=".6"/>
      <Cube x={73} y={73} {...blue}/><Cube x={46} y={88} {...sea}/>
      <Cube x={100} y={88} {...gold}/><Cube x={73} y={103} {...blue}/>
      <Cube x={19} y={103} {...gold}/><Cube x={127} y={103} {...sea}/>
      <Cube x={73} y={42} {...gold}/><Cube x={46} y={57} {...blue}/>
      <Cube x={100} y={57} {...sea}/><Cube x={73} y={72} {...sea}/>
    </g> : <g stroke="#173854" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M20 134H180M40 154V24M18 148L172 21" strokeDasharray="4 4" strokeWidth="1" strokeOpacity=".65"/>
      <circle cx="99" cy="89" r="56" fill="#fff" strokeDasharray="2.5 3.5" strokeWidth="1.2"/>
      <path d="M40 134L120 32 157 134Z" fill="#9cdecc"/>
      <path d="M40 134L120 32 120 134Z" fill="#32a69b"/>
      <path d="M40 134A59 59 0 0 1 158 134Z" fill="#f9c05d"/>
      <path d="M40 134L120 32V134Z" fill="#035e6a" opacity=".36" stroke="none"/>
      <path d="M40 134L120 32V134M110 134V124H120" fill="none"/>
      <path d="M40 134H158" strokeWidth="2"/>
      <g fill="white"><circle cx="120" cy="32" r="4"/><circle cx="40" cy="134" r="4"/><circle cx="158" cy="134" r="4"/></g>
    </g>}
  </svg>;
}
