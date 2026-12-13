import { useId } from 'react';

type Geometry = 'planet'|'radar'|'discs'|'contract'|'capsule'|'core'|'fragment'|'gateway';
const rotation = .33;
const planetLines = Array.from({length:9},(_,index)=>{
  const horizontal=index<4;
  const angle=horizontal ? [-.9,-.35,.35,.9][index] : (index-4)*Math.PI/5;
  return Array.from({length:33},(_,sample)=>{
    const t=sample*Math.PI/16;
    const x=horizontal?Math.cos(t)*Math.cos(angle):Math.cos(angle)*Math.cos(t);
    const y=horizontal?Math.sin(angle):Math.sin(t);
    const z=horizontal?Math.sin(t)*Math.cos(angle):Math.sin(angle)*Math.cos(t);
    const px=(x*Math.cos(rotation)-y*Math.sin(rotation))*27;
    const py=(x*Math.sin(rotation)+y*Math.cos(rotation))*22-z*7;
    return (sample===0?'M':'L')+px.toFixed(2)+' '+py.toFixed(2);
  }).join('');
});
const ticks=Array.from({length:12},(_,index)=>index*30);

const peerProfiles:Record<string,{tilt:number;tracks:string;mark:string}> = {
  gateway:{tilt:0,tracks:'M-36-13v-8h10m52 0h10v8m0 26v8H26m-52 0h-10v-8',mark:'M-7 0H7M0-7V7'},
  north:{tilt:-42,tracks:'M-32 12a35 35 0 0 1 8-33m50 42a35 35 0 0 0 7-33',mark:'m-6 5 6-10 6 10z'},
  south:{tilt:47,tracks:'M-34-14c-9 26 59 54 66 27m-62-35C-39-3 26 31 36 11',mark:'m-5-4 5 9 5-9z'},
  east:{tilt:78,tracks:'M-38-12h12m52 24h12m-70-24v-8m64 32v8',mark:'m-6-5 11 5-11 5'},
};

export function NexusGlyph({kind,active=false,peer=''}:{kind:Geometry;active?:boolean;peer?:string}) {
  const profile=peerProfiles[peer]??peerProfiles.gateway;
  if (kind==='planet') return <g className="nexus-glyph glyph-planet">
    <circle r="29" className="glyph-boundary"/><g className="planet-mesh" transform={'rotate('+profile.tilt+')'}>{planetLines.map((line,index)=><path key={index} d={line}/>)}</g>
    <path d={profile.tracks} className="glyph-track"/>
    <path d={profile.mark} className="glyph-mark"/>
  </g>;
  if (kind==='gateway') return <g className="nexus-glyph glyph-gateway">
    <circle r="30" className="glyph-boundary"/><circle r="23" className="glyph-track"/>
    <ellipse rx="18" ry="25" transform="rotate(-35)"/><ellipse rx="18" ry="25" transform="rotate(35)"/>
    <path d="m0-10 10 10-10 10-10-10Z" className="glyph-mark"/>
  </g>;
  if (kind==='radar') return <g className="nexus-glyph glyph-radar">
    <path d="M-25-32H25L32-25v50l-7 7h-50l-7-7v-50Z" className="glyph-boundary"/>
    {[9,17,25].map(radius=><circle key={radius} r={radius} className="glyph-track"/>)}
    {ticks.map(angle=><path key={angle} transform={'rotate('+angle+')'} d="M0-24V-28"/>)}
    <path className={active?'radar-sweep radar-active':'radar-sweep'} d="M0 0V-24a24 24 0 0 1 15 5Z"/>
    <circle r="2.8" className="glyph-lamp"/>
  </g>;
  if (kind==='discs') return <g className="nexus-glyph glyph-discs">
    {[-17,-3,11,24].map((y,index)=><g key={y} opacity={1-index*.13}>
      <path d={'M-27 '+y+'v6c0 5 12 9 27 9s27-4 27-9v-6'}/>
      <ellipse cy={y} rx="27" ry="9" className="glyph-boundary"/>
      {index===0&&<><ellipse cy={y} rx="17" ry="5"/><path d="M-12-17H12"/></>}
    </g>)}
    <path d="M-32-27v60m64-60v60" className="glyph-track"/>
  </g>;
  if (kind==='contract') return <g className="nexus-glyph glyph-contract">
    <path d="m0-31 29 15v31L0 31l-29-16v-31Z" className="glyph-boundary"/>
    <path d="m0-31 0 30 29 16M0-1l-29 16m29 16V-1m0 0 29-15M0-1l-29-15"/>
    <path d="m0-15 14 7v15L0 14l-14-7V-8Z" className="glyph-track"/>
    <circle r="3" className="glyph-lamp"/>
  </g>;
  if (kind==='capsule') return <g className="nexus-glyph glyph-capsule">
    <path d="M-36-10l9-13h54l9 13v20l-9 13h-54l-9-13Z" className="glyph-boundary"/>
    <path d="M-24-23v46m48-46v46m-19-4h12m-12-38h12M-16-10h32v20h-32Z"/>
    <path d="M-8-1h4m4 0h4m4 0h4" className="glyph-mark"/>
    <path d="M-32-5v10m64-10v10" className="glyph-track"/>
  </g>;
  if (kind==='fragment') return <g className="nexus-glyph glyph-fragment">
    <path d="m-13-27-12 8-7 17 7 15m10 13 17 6 13-8m12-11 6-18-9-13m-7-8-15-6-7 7" className="glyph-boundary"/>
    <path d="m-25-19 15 12-7 11 16 6-1 20m4-61 5 14 13-2-8 14 12 12m-57-15 13 3m34 12 13 7m-31 7-6 13"/>
    <path d="M-39-19l5 4m66 40 6 7m-10-67 5-4" className="glyph-track"/>
  </g>;
  return <g className="nexus-glyph glyph-core">
    <path d="m0-29 25 14v30L0 29l-25-14v-30Z" className="glyph-boundary"/>
    {[-55,-15,30,75].map(angle=><ellipse key={angle} rx="32" ry="13" transform={'rotate('+angle+')'}/>)}
    <path d="m0-9 9 9-9 9-9-9Z" className="glyph-mark"/>
  </g>;
}

export function NexusPlate({local=false}:{local?:boolean}) {
  const id=useId();
  return <g aria-hidden="true" className="nexus-plate">
    <defs>
      <pattern id={id+'-minor'} width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0v18" fill="none" stroke="#436787" strokeWidth=".65" opacity=".38"/></pattern>
      <pattern id={id+'-major'} width="90" height="90" patternUnits="userSpaceOnUse"><path d="M90 0H0v90" fill="none" stroke="#7393b8" strokeWidth=".8" opacity=".34"/></pattern>
      <radialGradient id={id+'-light'} cx=".48" cy=".55" r=".72"><stop stopColor="#1a3453"/><stop offset="1" stopColor="#080f21"/></radialGradient>
    </defs>
    <rect width="740" height="410" fill={'url(#'+id+'-light)'}/>
    <path d="M22 22h696v366H22z" fill={'url(#'+id+'-minor)'}/>
    <path d="M22 22h696v366H22z" fill={'url(#'+id+'-major)'}/>
    <g className="orbital-guides" fill="none" transform="translate(419 206)">
      <ellipse rx="280" ry="111" transform="rotate(-13)"/><ellipse rx="245" ry="88" transform="rotate(15)"/>
      <ellipse rx="159" ry="148" transform="rotate(-18)"/><ellipse rx="112" ry="157" transform="rotate(28)"/>
      <path d="M-284 0H283M0-163v326M-188-132 182 137m-364 0 370-269"/>
    </g>
    <path d="M22 52V22h31m634 0h31v30M22 358v30h31m634 0h31v-30" className="scope-corners"/>
    <path d="M22 206H718M369 22v366M22 79h8m-8 60h8m-8 132h8m-8 60h8m680-252h8m-8 60h8m-8 132h8m-8 60h8" className="scope-ticks"/>
    <text x="35" y="44">{local?'LOCAL EXECUTION / VECTOR PLATE':'PEER RELAY / VECTOR PLATE'}</text><text x="35" y="376">CAL. GRID · ART REFERENCE</text>
    <text x="701" y="376" textAnchor="end">X +013.7 / Y −024.0</text>
  </g>;
}
