import type { ReactNode } from 'react';
import type { Module } from '../citadelIdentity';
import { coil, orbit, points, polar, polygon, range, wave } from './geometry';
import { Assembly, Callout, Dimension, Graduations, Sphere } from './primitives';

type Drawing = (hatch:string) => ReactNode;
type Plate = {title:string; description:string; draw:Drawing};

function Reactor(hatch:string) {
  return <>
    <Assembly x={170} y={170} w={217} h={19} d={32} fill={hatch}/>
    <path d="M196 169V98h33m133 0h22v71M207 149h22m133 0h22"/>
    {range(7).map(i=><ellipse key={i} cx={238+i*17} cy="119" rx="18" ry="49" className={i===3?'plate-accent':'plate-metal'}/>)}
    <path d={coil(204,119,170,10,9)} className="plate-accent plate-active"/>
    <ellipse cx="290" cy="119" rx="105" ry="58" className="plate-guide"/>
    <Callout from={[239,74]} to={[82,60]}>Field winding</Callout><Callout from={[340,119]} to={[545,68]}>Coupled core</Callout>
    <Callout from={[383,181]} to={[540,201]}>Isolation rail</Callout>
  </>;
}

function Vault(hatch:string) {
  return <>
    <Assembly x={274} y={59} w={125} h={135} d={59} fill={hatch}/>
    <rect x="292" y="77" width="90" height="99" rx="5" fill={hatch}/>
    {range(4).map(i=><path key={i} d={`M302 ${97+i*18}h70m-67 4h64`} className="plate-fine"/>)}
    <path className="plate-guide" d="M177 61h92m-92 130h92m-92-65h114"/>
    <g className="plate-removable"><path d="M161 59l72 15v105l-72 15-15-20V79z" fill={hatch}/><ellipse cx="181" cy="126" rx="24" ry="35" className="plate-face"/>
    {range(5).map(i=>{const [x,y]=polar(181,126,28,i*72,1.25);return <line key={i} x1="181" y1="126" x2={x} y2={y}/>;})}
    </g><Dimension from={158} to={273} y={207}>Door travel axis</Dimension>
    <Callout from={[159,80]} to={[51,62]}>Locking door</Callout><Callout from={[338,152]} to={[551,205]}>Ledger compartments</Callout>
  </>;
}

function Orrery(hatch:string) {
  return <>
    <Assembly x={215} y={194} w={151} h={13} d={25} fill={hatch}/><path d="M295 193V88m10 105V88"/>
    <g className="plate-orrery-tracks">{[62,101,139,182].map((r,i)=><path key={r} pathLength="1" d={orbit(300,112,r,.31,-13+i*7)} className={i%2?'plate-fine':'plate-guide'}/>)}</g>
    <Sphere x={300} y={112} r={23}/><Sphere x={399} y={89} r={12}/><circle cx="162" cy="109" r="10" fill={hatch}/><circle cx="458" cy="151" r="7" className="plate-accent"/>
    <Callout from={[162,109]} to={[28,69]}>Reference body</Callout><Callout from={[399,89]} to={[562,55]}>Orbital carriage</Callout><Callout from={[305,182]} to={[550,201]}>Shared axis</Callout>
  </>;
}

export const plates: Partial<Record<Module,Plate>> = {
  'Trainer Overview': {title:'Portal Reactor',description:'Section through the field windings, coupled core, and support rail.',draw:Reactor},
  'PokéBank Vault': {title:'Dimensional Vault',description:'Exploded view of the locking door and ledger compartments.',draw:Vault},
  'Central Finite Curve': {title:'Multiverse Orrery',description:'A mechanical analogy for comparing paths around a shared reference.',draw:Orrery},
  'Send PokéCoins': {title:'Portal Transmitter',description:'An exploded assembly from the intent cartridge to the emission horn.',draw:h=><>
    <Assembly x={98} y={94} w={75} h={61} d={33} fill={h}/><path d="M190 122h267" className="plate-guide"/>
    {[204,228,252,276].map((x,i)=><ellipse key={x} cx={x} cy="122" rx="9" ry={17+i*5} fill={h}/>)}
    <path d="M317 105l142-55v144l-142-55z" fill={h}/><ellipse cx="459" cy="122" rx="21" ry="72" className="plate-face"/>
    <Callout from={[133,95]} to={[52,66]}>Intent cartridge</Callout><Callout from={[458,79]} to={[571,54]}>Emission horn</Callout></>},
  'Multiverse Nexus': {title:'Dimensional Cartography',description:'An illustrative chart of bearings and relays. The observatory above shows the recorded network.',draw:()=> <>
    <path d={orbit(301,124,201,.37,-10)} className="plate-guide"/><path d={orbit(301,124,163,.44,13)} className="plate-fine"/>
    {[0,1,2,3,4,5].map(i=>{const [x,y]=polar(301,124,160,i*60+15,.38);return <g key={i}><path d={points([[301,124],[x,y]])} className="plate-guide"/><path d={polygon(x,y,8,i%2?4:6)} className="plate-metal"/></g>;})}
    <Graduations x={302} y={124} r={44}/><Sphere x={302} y={124} r={21}/><Callout from={[302,102]} to={[110,50]}>Reference bearing</Callout><Callout from={[456,140]} to={[560,191]}>Survey waypoints</Callout></>},
  'R.I.C.K. Intelligence': {title:'Cognitive Core',description:'Three rule paths pass through a shared evidence bus.',draw:h=><>
    <Assembly x={245} y={55} w={117} h={129} d={29} fill={h}/><path d="M295 61v115m18-115v115" className="plate-accent"/>
    {[79,119,159].map(y=><g key={y}><path d={`M112 ${y}h75l24 10h83m20 0h70l24-10h72`}/><rect x="97" y={y-6} width="17" height="12" fill={h}/><path d={polygon(488,y,9,4)} className="plate-metal"/></g>)}
    <Callout from={[211,129]} to={[68,195]}>Evidence bus</Callout><Callout from={[488,79]} to={[563,48]}>Rule outputs</Callout></>},
  'Cryptography Lab': {title:'Cryptographic Processor',description:'An exploded stack separates message input, digest logic, and signer verification.',draw:h=><>
    {[158,118,78].map((y,i)=><g key={y}><Assembly x={186+i*20} y={y} w={176} h={19} d={60} fill={h}/>{range(8).map(j=><path key={j} d={`M${199+i*20+j*20} ${y+20}v9`} className="plate-fine"/>)}</g>)}
    <path d="M306 43v150M270 43v150" className="plate-guide"/><Callout from={[223,79]} to={[48,55]}>Message input</Callout><Callout from={[385,120]} to={[569,105]}>Digest layer</Callout><Callout from={[355,176]} to={[561,198]}>Verification pins</Callout></>},
  'Consensus Council': {title:'Consensus Chamber',description:'Validator stations look inward on a single proposal table.',draw:h=><>
    <path d={orbit(299,125,162,.46)} fill={h}/><path d={orbit(299,125,139,.46)} className="plate-face"/>
    {range(7).map(i=>{const [x,y]=polar(299,125,118,i*360/7,.48);return <g key={i}><path d={points([[x,y],[299,125]])} className="plate-guide"/><path d={polygon(x,y,12,5)} className="plate-metal"/></g>;})}
    <ellipse cx="299" cy="125" rx="37" ry="23" className="plate-face"/><path d="M285 125h28m-14-9v18" className="plate-accent"/>
    <Callout from={[299,126]} to={[567,65]}>Proposal table</Callout><Callout from={[191,150]} to={[33,192]}>Validator station</Callout></>},
  'Interdimensional Cable': {title:'Analog Signal Receiver',description:'A cutaway showing the tuner, deflection coils, and phosphor face.',draw:h=><>
    <Assembly x={98} y={99} w={65} h={48} d={22} fill={h}/><path d="M163 113h51l152-56v131l-152-56h-51" fill={h}/><ellipse cx="366" cy="122" rx="20" ry="66" className="plate-face"/>
    <path d={coil(194,123,77,19,5)} className="plate-accent"/><path d={wave(391,123,117,24)} className="plate-guide plate-active"/>
    <Callout from={[124,98]} to={[32,66]}>Tuner</Callout><Callout from={[233,146]} to={[155,199]}>Deflection coils</Callout><Callout from={[369,70]} to={[557,56]}>Phosphor face</Callout></>},
  'Trainer Story': {title:'Scientific Field Journal',description:'An open field notebook separating observed evidence from interpretation.',draw:h=><>
    <path d="M300 70Q230 36 104 65v113q124-26 196 9 73-35 197-9V65Q371 36 300 70Z" fill={h}/>
    <path d="M300 64Q229 29 112 59v110q116-24 188 12 72-36 188-12V59q-117-30-188 5Z" className="plate-face"/>
    <path d="M300 64v117"/><path d={orbit(208,112,45,.38,-16)} className="plate-guide"/><Sphere x={208} y={111} r={23}/>
    {range(5).map(i=><path key={i} d={`M334 ${82+i*15}h${i%2?110:123}`} className="plate-fine"/>)}
    <Callout from={[183,133]} to={[46,198]}>Observation</Callout><Callout from={[410,142]} to={[561,202]}>Interpretation</Callout></>},
  'Blockchain Explorer': {title:'Spectral Radar',description:'A reference graticule demonstrating how range rings and bearing marks organize a trace.',draw:()=> <>
    <Graduations x={301} y={121} r={94} count={56}/>{[22,44,66,85].map(r=><circle key={r} cx="301" cy="121" r={r} className="plate-fine"/>)}
    <path d="M205 121h192m-96-95v190M301 121l65-50m-65 50 80-25" className="plate-accent"/><path d="M113 153h63m248-64h62" className="plate-guide"/>
    <Callout from={[366,71]} to={[559,53]}>Bearing index</Callout><Callout from={[235,121]} to={[42,172]}>Range ring</Callout></>},
  'Transaction History': {title:'Mechanical Data Storage',description:'A stack of indexed recording media with a separate read carriage.',draw:h=><>
    {range(6).map(i=><g key={i}><path d={`M181 ${68+i*19}v8a100 18 0 0 0 200 0v-8`} fill={h}/><ellipse cx="281" cy={68+i*19} rx="100" ry="18" className="plate-face"/></g>)}
    <path d="M420 67v110m-12-98h24v72h-24zm0 37h-34l-27 14" fill={h}/><path d="M281 40v157" className="plate-guide"/>
    <Callout from={[184,106]} to={[34,67]}>Indexed platters</Callout><Callout from={[433,123]} to={[560,169]}>Read carriage</Callout></>},
  'Gym Rewards': {title:'Energy Accumulator',description:'Sections through insulated cells, a busbar, and a discharge terminal.',draw:h=><>
    <Assembly x={134} y={151} w={317} h={29} d={33} fill={h}/>
    {range(5).map(i=><g key={i}><path d={`M${171+i*56} 78v73q20 16 40 0V78Z`} fill={h}/><ellipse cx={191+i*56} cy="78" rx="20" ry="8" className="plate-face"/><path d={`M${191+i*56} 78V56`} className="plate-fine"/></g>)}
    <path d="M191 56h224l26 22h31" className="plate-accent"/><Callout from={[191,56]} to={[44,38]}>Busbar</Callout><Callout from={[361,116]} to={[553,121]}>Insulated cells</Callout><Callout from={[472,78]} to={[556,61]}>Terminal</Callout></>},
  'Achievements': {title:'Scientific Insignia',description:'A construction drawing for the research clearance seal.',draw:h=><>
    <Graduations x={300} y={110} r={89} count={60}/><path d={polygon(300,110,72,12)} fill={h}/><path d={polygon(300,110,56,6)} className="plate-face"/>
    <path d="M267 159l-18 58 43-18 8-34m33-6 18 58-43-18-8-34" fill={h}/><path d={polygon(300,110,37,5,18)} className="plate-accent"/>
    <circle cx="300" cy="110" r="17"/><Callout from={[337,74]} to={[566,60]}>Engraved face</Callout><Callout from={[269,190]} to={[44,199]}>Ribbon fold</Callout></>},
};
