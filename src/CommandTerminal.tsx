import { useId, useState, type ReactNode } from 'react';
import { stageNames, useBackend, type NetworkEvent } from './backend';
import { ArrowRight } from './InstrumentIcons';
import { SegmentedReadout } from './InstrumentDisplay';
import { GarageSwitchSymbol } from './GarageHardware';
import { moduleTitle, type Module } from './citadelIdentity';
import { format } from './domain';

const routes = [
  ['Multiverse Nexus','Trace propagation and consensus.'],
  ['PokéBank Vault','Review deposits and allowances.'],
  ['Trainer Story','Practice transfers and verification.'],
  ['Interdimensional Cable','Tune in to recorded events.'],
  ['Cryptography Lab','Hash and verify signed data.'],
  ['Blockchain Explorer','Inspect blocks and receipts.'],
] as const satisfies readonly (readonly [Module,string])[];

const anchors: Record<string, {x:number;y:number;tilt:number;scale:number}> = {
  gateway:{x:153,y:193,tilt:-18,scale:1},
  north:{x:341,y:60,tilt:-38,scale:.82},
  south:{x:331,y:254,tilt:30,scale:.78},
  east:{x:535,y:117,tilt:22,scale:1.08},
};
const rings = Array.from({length:5},(_,ring)=>Array.from({length:97},(_,step)=>{
  const angle=step*Math.PI/48;
  const radius=49+ring*5+Math.sin(5*angle+ring*.8)*4+Math.cos(8*angle-ring*.9)*2;
  return (step===0?'M':'L')+(Math.cos(angle)*radius).toFixed(2)+' '+(Math.sin(angle)*radius*.77).toFixed(2);
}).join('')+'Z');

function Screw() {
  return <i className="mount-screw" aria-hidden="true"/>;
}

function Radar({graph, events, synced, close}:{graph?:Record<string,string[]>;events:NetworkEvent[];synced:boolean;close:boolean}) {
  const uid=useId();
  const lastSignal=events.filter(event=>event.type==='peer.received'||event.type==='peer.offline'||event.type==='block.formed').at(-1);
  const focusTransaction=events.filter(event=>event.transactionId).at(-1)?.transactionId;
  const signals=new Map<string,NetworkEvent>();
  for (const event of events) {
    if (event.transactionId===focusTransaction && typeof event.payload.node==='string' && (event.type==='peer.received'||event.type==='peer.offline')) {
      signals.set(event.payload.node,event);
    }
  }
  const links=Object.entries(graph??{}).flatMap(([from,targets])=>targets.map(to=>({from,to})))
    .filter(({from,to})=>anchors[from]&&anchors[to]);
  const peers=Object.keys(graph??{}).filter(node=>anchors[node]);
  return <svg className="command-radar-art" role="img" aria-label={'Dimensional radar showing simulator peers. '+peers.map(peer=>peer+': '+(signals.get(peer)?.type==='peer.offline'?'offline':signals.has(peer)?'receipt recorded':'no signal recorded')).join('; ')} viewBox="0 0 660 310">
    <defs>
      <pattern id={uid+'-grid'} width="26" height="26" patternUnits="userSpaceOnUse">
        <path d="M26 0H0v26" fill="none" stroke="#49948b" strokeOpacity=".24"/>
      </pattern>
      <radialGradient id={uid+'-field'} cx=".53" cy=".50" r=".7">
        <stop stopColor="#173d3b"/><stop offset=".62" stopColor="#102830"/><stop offset="1" stopColor="#0a151f"/>
      </radialGradient>
      <clipPath id={uid+'-trim'}><rect x="8" y="8" width="644" height="294" rx="6"/></clipPath>
    </defs>
    <rect width="660" height="310" fill={'url(#'+uid+'-field)'}/>
    <g clipPath={'url(#'+uid+'-trim)'}>
      <rect width="660" height="310" fill={'url(#'+uid+'-grid)'}/>
      <path className="radar-graticule" d="M22 57V22h35m546 0h35v35m0 196v35h-35m-546 0H22v-35M22 155h616M350 22v266"/>
      <g className={close?'radar-world close-range':'radar-world'}>
        <g transform="translate(350 155)" fill="none">
          <g className="radar-orbits">
            <ellipse rx="233" ry="92" transform="rotate(-17)"/><ellipse rx="237" ry="99" transform="rotate(13)"/>
            <ellipse rx="148" ry="110" transform="rotate(-35)"/><ellipse rx="101" ry="116" transform="rotate(42)"/>
          </g>
          <g className="radar-portal" data-sync={synced}>
            {rings.map((path,index)=><path key={path} d={path} strokeWidth={index%2===0?1.4:.7} opacity={1-index*.13}/>)}
            <path d="m0-27 17 10 10 17-10 17L0 27l-17-10-10-17 10-17Z M-23 0H23M0-23V23m-12-8 12 16 12-16-12-16Z"/>
            {synced&&lastSignal&&<circle key={lastSignal.seq} r="66" className="radar-echo"/>}
          </g>
        </g>
        {links.map(({from,to})=>{
          const start=anchors[from], end=anchors[to];
          const packet=synced && lastSignal?.type==='peer.received' && lastSignal.transactionId===focusTransaction &&
            lastSignal.payload.from===from && lastSignal.payload.node===to;
          const route='M'+start.x+' '+start.y+' L'+end.x+' '+end.y;
          return <g key={from+'-'+to}>
            <path d={route} className={packet?'radar-link is-traced':'radar-link'}/>
            {packet&&<circle key={lastSignal?.seq} r="3.5" className="radar-packet"><animateMotion path={route} dur=".37s" fill="freeze"/></circle>}
          </g>;
        })}
        {peers.map(name=>{
          const {x,y,tilt,scale}=anchors[name];
          const event=signals.get(name);
          const status=event?.type==='peer.offline'?'offline':event?'received':'idle';
          return <g className="radar-peer" data-signal={status} key={name} transform={'translate('+x+' '+y+')'}>
            <g transform={'rotate('+tilt+') scale('+scale+')'}>
              <circle r="26"/><ellipse rx="12" ry="26"/><ellipse rx="26" ry="10"/><ellipse rx="34" ry="13" transform="rotate(-16)" strokeDasharray="17 4"/>
              <path d="M-20-17q20 8 40 0M-20 17q20-8 40 0"/>
            </g>
            <text x="0" y="43" textAnchor="middle">{name.toUpperCase()}</text>
          </g>;
        })}
      </g>
      <g className="radar-annotations">
        <text x="29" y="37">SIMULATOR TOPOLOGY</text>
        <text x="29" y="277">FIELD GUIDE · BENCH C-137</text>
        <text x="630" y="277" textAnchor="end">{close?'FOCUS / 140%':'WIDE / 100%'}</text>
        <path d="M601 36h28m-14-10v20m-7 0 7-10 7 10-7 7Z"/>
      </g>
    </g>
  </svg>;
}

function Meter({label,value,unit}:{label:string;value?:string;unit?:string}) {
  return <div><dt>{label}</dt><dd>{value===undefined?'—':<SegmentedReadout display={value} spoken={value}/>}{unit&&value!==undefined&&<span>{' '+unit}</span>}</dd></div>;
}

export function CommandDesk({open,balances}:{open:(page:Module,transaction?:string)=>void;balances:ReactNode}) {
  const {view,events,stream}=useBackend();
  const [closeRange,setCloseRange]=useState(false);
  const simulation=view?.simulatedNetworks;
  const simulatedEvents=events.filter(event=>event.origin==='simulation');
  const latest=events.at(-1);
  const lastTransaction=events.filter(event=>event.transactionId && event.stage).at(-1);
  const source=latest?.origin==='simulation'?'Simulator':'Local Hardhat';
  return <div className="command-desk garage-terminal">
    <div className="terminal-rack">
      <section className="terminal-bezel briefing-bezel">
        <div className="terminal-plate"><span><Screw/> GX-137 / COMMAND DISPLAY</span><span className="hardware-vent" aria-hidden="true"/></div>
        <div className="terminal-phosphor terminal-brief">
          <span className="terminal-tag">WORKBENCH C-137</span>
          <h1>Command Terminal</h1>
          <p>Practice a transfer, then follow the evidence through the network.</p>
          <div className="command-actions"><button className="btn primary" onClick={()=>open('Multiverse Nexus')}>Open Nexus <ArrowRight size={17}/></button><button className="btn secondary" onClick={()=>open('Trainer Story')}>Open academy</button></div>
        </div>
      </section>
      <section className="terminal-bezel radar-bezel" aria-labelledby="terminal-radar-title">
        <div className="terminal-plate"><h2 id="terminal-radar-title"><Screw/> DIMENSIONAL RADAR <span className="plate-rev">DR-06 / REV G</span></h2><Screw/></div>
        <div className="terminal-phosphor radar-glass"><Radar graph={simulation?.peers} events={simulatedEvents} synced={stream} close={closeRange}/></div>
        <div className="radar-controls">
          <div className="radar-legend"><span><i className="legend-received"/> Peer receipt</span><span><i className="legend-offline"/> Peer offline</span></div>
          <div className="radar-tuning" role="group" aria-label="Radar calibration">
            <span className="radar-tune-label">RANGE</span><span className="range-dial" data-close={closeRange} aria-hidden="true"/>
            <button className="btn secondary" aria-pressed={!closeRange} onClick={()=>setCloseRange(false)}>Wide</button>
            <button className="btn secondary" aria-pressed={closeRange} onClick={()=>setCloseRange(true)}>Focus</button>
          </div>
        </div>
        <div className="terminal-service"><span><i aria-hidden="true"/> SERVICE NOTE / KNOCKING VOIDS CALIBRATION</span><svg className="service-traces" aria-hidden="true" viewBox="0 0 123 13" fill="none" stroke="currentColor"><path d="M4 7h19l5-5h35l7 8h43M12 11h15l6-5h24l6 6h57"/><circle cx="2" cy="7" r="1.5"/><circle cx="115" cy="10" r="1.5"/></svg><span className="hardware-vent" aria-hidden="true"/></div>
      </section>
      <section className="terminal-bezel diagnostic-bezel">
        <div className="terminal-plate"><span><Screw/> BACKEND DIAGNOSTICS</span><span className="hardware-vent" aria-hidden="true"/></div>
        <div className="terminal-phosphor terminal-diagnostics">
          <div className="terminal-stream" role="status"><span className={'command-lamp '+(stream?'online':'')} aria-hidden="true"/>{stream?'Event stream synchronized':'Event stream disconnected'}</div>
          <dl className="terminal-meters">
            <Meter label="Simulator chain" value={simulation?.chainId.toString()}/>
            <Meter label="Campaign height" value={simulation?.campaign.height.toString()}/>
            <Meter label="Campaign wallet" value={view ? format(view.simulation.wallet) : undefined} unit="PC"/>
          </dl>
          <div className="terminal-event">
            <div><span>{stream?'Latest event':'Last received event'}</span><strong className="terminal-event-name">{latest?.type ?? 'Waiting for session events'}</strong></div>
            {latest&&<span className="terminal-source">{source} · #{latest.seq}</span>}
          </div>
          {lastTransaction?.transactionId&&lastTransaction.stage&&<button className="text-btn terminal-inspect" onClick={()=>open('Multiverse Nexus',lastTransaction.transactionId!)}>Inspect latest transaction · {stageNames[lastTransaction.stage]} <ArrowRight size={14}/></button>}
        </div>
      </section>
    </div>
    <section className="terminal-bezel terminal-patch" aria-labelledby="patchbay-title">
      <div className="terminal-plate"><h2 id="patchbay-title"><Screw/> APPLICATION PATCH BAY</h2><span className="hardware-vent" aria-hidden="true"/></div>
      <div className="terminal-ports">{routes.map(([page,detail])=><button type="button" key={page} onClick={()=>open(page)}><GarageSwitchSymbol page={page}/><span><strong>{moduleTitle(page)}</strong><small>{detail}</small></span><ArrowRight size={15}/></button>)}</div>
    </section>
    {balances}
  </div>;
}
