export function Mark() {
  return <img className="brand-mark" src="/tmua-studio/brand/thinking.png" alt="" width={54} height={54}/>;
}

function Cube({x,y,face,side,top}:{x:number;y:number;face:string;side:string;top:string}) {
  return <g transform={"translate("+x+" "+y+")"} stroke="#5B0E0E" strokeWidth="1.45" strokeLinejoin="round">
    <path d="M0 0l27 15v31L0 31Z" fill={face}/>
    <path d="M27 15l27 -15v31L27 46Z" fill={side}/>
    <path d="M0 0l27 -15L54 0 27 15Z" fill={top}/>
  </g>;
}

export function Cover({hard}:{hard:boolean}) {
  const orange = {face:"#F39A1E",side:"#C26105",top:"#FFDB90"};
  const gold = {face:"#F7C948",side:"#E39312",top:"#FFF0B8"};
  const burgundy = {face:"#96342B",side:"#5B0E0E",top:"#E79E76"};
  return <svg className="cover-art" viewBox="0 0 202 182" aria-hidden>
    <defs>
      <pattern id={hard?"dotB":"dotA"} width="10" height="10" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1" fill="#985828" opacity=".28"/>
      </pattern>
    </defs>
    <circle cx="102" cy="91" r="83" fill={hard?"#FFF1D8":"#FFF6EB"}/>
    <rect x="3" y="6" width="196" height="169" fill={hard?"url(#dotB)":"url(#dotA)"}/>
    {hard ? <g>
      <path d="M12 99L118 157M24 82l124 69M41 77l104-57M107 163l81-45" fill="none" stroke="#5B0E0E" strokeDasharray="4 4" opacity=".6"/>
      <Cube x={73} y={73} {...burgundy}/><Cube x={46} y={88} {...orange}/>
      <Cube x={100} y={88} {...gold}/><Cube x={73} y={103} {...burgundy}/>
      <Cube x={19} y={103} {...gold}/><Cube x={127} y={103} {...orange}/>
      <Cube x={73} y={42} {...gold}/><Cube x={46} y={57} {...burgundy}/>
      <Cube x={100} y={57} {...orange}/><Cube x={73} y={72} {...orange}/>
    </g> : <g stroke="#5B0E0E" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M20 134H180M40 154V24M18 148L172 21" strokeDasharray="4 4" strokeWidth="1" strokeOpacity=".65"/>
      <circle cx="99" cy="89" r="56" fill="#fff" strokeDasharray="2.5 3.5" strokeWidth="1.2"/>
      <path d="M40 134L120 32 157 134Z" fill="#FFDE91"/>
      <path d="M40 134L120 32 120 134Z" fill="#F39A1E"/>
      <path d="M40 134A59 59 0 0 1 158 134Z" fill="#F7C948"/>
      <path d="M40 134L120 32V134Z" fill="#5B0E0E" opacity=".61" stroke="none"/>
      <path d="M40 134L120 32V134M110 134V124H120" fill="none"/>
      <path d="M40 134H158" strokeWidth="2"/>
      <g fill="white"><circle cx="120" cy="32" r="4"/><circle cx="40" cy="134" r="4"/><circle cx="158" cy="134" r="4"/></g>
    </g>}
  </svg>;
}
