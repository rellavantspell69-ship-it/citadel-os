import { useId } from 'react';

export function Insignia() {
  return <svg aria-hidden="true" viewBox="0 0 42 42" fill="none" className="citadel-mark">
    <path d="M21 2 39 12v18L21 40 3 30V12L21 2Z" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M21 7 34 15v13l-13 7-13-7V15l13-8Z" stroke="currentColor" opacity=".42"/>
    <path d="m11 23 5-9 5 14 5-14 5 9H11Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4"/>
    <circle cx="21" cy="21" r="2.6" fill="currentColor"/>
  </svg>;
}

const apertureRings=Array.from({length:7},(_,ring)=>Array.from({length:97},(_,i)=>{
  const angle=i*Math.PI/48;
  const r=95+ring*12+Math.sin(4*angle+ring*.52)*9+Math.cos(7*angle-ring*.8)*4;
  return (i===0?'M':'L')+(Math.cos(angle)*r).toFixed(1)+' '+(Math.sin(angle)*r*.87).toFixed(1);
}).join('')+'Z');

export function PortalInstrument({ className='' }:{className?:string}) {
  const id=useId();
  const rings=Array.from({length:7},(_,i)=>i);
  return <svg aria-hidden="true" viewBox="0 0 780 620" className={'portal-instrument '+className}>
    <defs>
      <pattern id={id+'-grid'} width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0v28" fill="none" stroke="#385044" strokeWidth=".65" opacity=".48"/></pattern>
      <radialGradient id={id+'-core'}><stop stopColor="#97ce4c" stopOpacity=".22"/><stop offset="1" stopColor="#97ce4c" stopOpacity="0"/></radialGradient>
    </defs>
    <path d="M20 40H745V572H20z" fill={'url(#'+id+'-grid)'}/>
    <path d="M22 103V42h65m600 0h55v61M22 505v63h65m600 0h55v-63" fill="none" stroke="#789282"/>
    <ellipse cx="421" cy="301" rx="265" ry="251" fill={'url(#'+id+'-core)'}/>
    <g fill="none" stroke="#689547">
      <circle cx="421" cy="301" r="231" opacity=".3" strokeDasharray="2 6"/>
      <circle cx="421" cy="301" r="185" opacity=".22"/>
      <circle cx="421" cy="301" r="212" opacity=".4" strokeDasharray="26 10 4 10"/>
      <path d="M128 301h587M421 54v493" stroke="#59735e" strokeDasharray="4 7"/>
      <g transform="translate(421 301)" className="aperture-field">
        {apertureRings.map((path,index)=><path d={path} key={index} stroke={index%3===0?'#b5e78c':'#537f5a'} strokeWidth={index%3===0?1.45:.75} opacity={.31+index*.055}/>)}
      </g>
      <g className="portal-orbits">
        {rings.map(i=><ellipse key={i} cx="421" cy="301" rx={164+i*5.4} ry={120+i*6.8}
          transform={'rotate('+(i*26-34)+' 421 301)'} stroke={i%3===0?'#aee85e':'#75a649'} opacity={.5+i*.07}/>)}
        <ellipse cx="421" cy="301" rx="77" ry="196" transform="rotate(42 421 301)" stroke="#44b5a0" strokeWidth="1.6" strokeDasharray="38 4 5 10"/>
      </g>
      <g className="portal-counter">{rings.map(i=><ellipse key={i} cx="421" cy="301" rx={41+i*13} ry={55+i*12} transform={'rotate('+(i*32)+' 421 301)'} strokeWidth="1.25" stroke="#b8f15d" opacity=".62"/>)}</g>
      <path d="m421 224 67 38v78l-67 38-67-38v-78l67-38Zm0 0v78m67-40-67 40-67-40m67 40v76m-67-38 67-38 67 38" stroke="#cbfa89" strokeWidth="1.4"/>
      <circle cx="421" cy="301" r="23" stroke="#dafc9f" strokeDasharray="14 4"/>
      <path d="m421 287 15 14-15 14-15-14 15-14Z" fill="#d4ff90" opacity=".8"/>
    </g>
    <g fill="#c1f477"><circle cx="578" cy="159" r="4"/><circle cx="263" cy="442" r="4"/><circle cx="600" cy="395" r="3"/></g>
    <g fill="#86a794" fontFamily="monospace" fontSize="11" letterSpacing="2">
      <text x="46" y="73">PORTAL FIELD / CALIBRATION PLATE</text><text x="46" y="550">ART COORD. X +013.7 / Y −024.0</text>
      <text x="657" y="549">FIG. 01</text><text x="624" y="138">YOKE A</text>
    </g>
    <path d="m579 159 40-22m-353 303-59 37m394-82 63 31" stroke="#587061" fill="none"/>
  </svg>;
}

export function DeviceGlyph({ index=0, kind='creature', locked=false, evolved=false }:{index?:number;kind?:'creature'|'trainer';locked?:boolean;evolved?:boolean}) {
  const colors=['#97ce4c','#44b5a0','#a78bfa'];
  const outline=locked?'#56665b':colors[index%3];
  return <svg aria-hidden="true" className="pixel-sprite device-glyph" viewBox="0 0 100 100" fill="none" stroke={outline} strokeWidth="2">
    <path d="M13 13h18m38 0h18v18m0 38v18H69m-38 0H13V69m0-38V13" opacity=".55"/>
    {kind==='trainer'?<><path d="m50 23 24 12v26L50 76 26 61V35l24-12Z"/><path d="M32 45h36v13H32zM39 51h4m14 0h4"/></>:
      <><path d="M27 24h41l12 12v41H20V31z M27 33h36l8 8v23H28z M27 70h45m-40 7v7h36v-7"/>
      {index===0?<path d="m46 39 13 12-13 9-13-9z m0 0v21 m-13-9h26"/>:
        index===1?<path d="M34 55h7l6-13 7 14h9m-24-17h18"/>:<path d="M36 49h26m-22-8v17m16-17v17m-7-19v21"/>}
      {evolved&&<path d="m65 27 4 4m1-4-4 4" strokeWidth="3"/>}</>}
    {kind==='trainer'&&<circle cx="50" cy="50" r="4" fill={outline}/>}
  </svg>;
}
