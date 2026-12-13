import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, CircleHelp, Copy, Network, Shield, Sparkles, Terminal, Vault, X } from './InstrumentIcons';
import { format, short } from './domain';
import { Insignia, PortalInstrument } from './CitadelArt';
import { SegmentedReadout } from './InstrumentDisplay';

export function Brand() { return <span className="brand"><Insignia/><span>CITADEL <span>OS</span><small>PROTOCOL WORKSTATION</small></span></span>; }

export function Boot({ finish, ready, stream, intelligence, problem }: {finish: () => void; ready:boolean; stream:boolean; intelligence?:string; problem:string}) {
  useEffect(() => { if (ready) { const timer=setTimeout(finish,2300); return ()=>clearTimeout(timer); } }, [finish,ready]);
  return <motion.div className="boot citadel-boot" initial={{opacity:1}} exit={{opacity:0}} transition={{duration:.18}}>
    <div className="boot-beam"/>
    <div className="boot-console">
      <pre aria-hidden="true">{'╔═◇═╗\n║ ╳ ║\n╚═══╝'}</pre>
      <strong>CITADEL BIOS v1.37</strong>
      <div className="boot-messages" aria-live="polite">
        <p>INITIALIZING DIMENSIONAL INTERFACE<span className="terminal-cursor">_</span></p>
        <p>BACKEND SESSION {ready?'ESTABLISHED':problem?'UNAVAILABLE':'CONNECTING'}</p>
        <p>SIMULATION {ready?'LEDGER LOADED':'AWAITING SESSION'}</p>
        <p>R.I.C.K. {intelligence==='rules'?'RULE ENGINE AVAILABLE':'AWAITING STATUS'}</p>
        <p>NETWORK STREAM {stream?'SYNCED':'AWAITING CONNECTION'}</p>
        <p>DIMENSION C-137 {stream?'INTERFACE READY':'AWAITING STREAM'}</p>
      </div>
      {ready && <div className="boot-ring" aria-hidden="true"/>}
      <button className="btn secondary" onClick={finish}>Skip boot <ArrowRight size={15}/></button>
    </div>
  </motion.div>;
}

const features = [
  {icon: Network, title:'Multiverse Nexus', text:'Follow signed intent, mempool admission, peer propagation, and block inclusion.'},
  {icon: Vault, title:'Citadel Bank', text:'Review wallet transfers, deposits, withdrawals, and scoped token approvals.'},
  {icon: Terminal, title:'R.I.C.K. Intelligence', text:'Inspect explanations and choose the next exercise with a transparent rule engine.'},
];
export function Landing({ enter, local, docs, ready, problem, retry, stream, drive }: {enter: () => void; local: () => void; docs: () => void; ready:boolean; problem:string; retry:()=>void; stream:boolean; drive:(index:number)=>void}) {
  return <div className="citadel-landing">
    <header className="citadel-mast"><Brand/><div><span className="mast-release">FIRMWARE 1.37</span><button className="text-btn" onClick={docs}>Documentation <ArrowUpRight size={14}/></button></div></header>
    <main className="citadel-landing-body">
      <section className="citadel-hero" aria-labelledby="protocol-title">
        <div className="citadel-hero-copy">
          <div className="citadel-eyebrow"><i/> INTERDIMENSIONAL BLOCKCHAIN LAB</div>
          <h1 id="protocol-title">CITADEL<br/><em>PROTOCOL</em></h1>
          <h2>Infinite realities. One decentralized protocol.</h2>
          <p>Run a practice transfer, follow it across a simulated peer network, and check what the ledger actually recorded.</p>
          <div className="citadel-hero-actions"><button className="btn primary" onClick={enter}>Launch workspace <ArrowRight size={17}/></button><button className="btn secondary" onClick={local}>Connect local Hardhat</button></div>
          <div className="citadel-connect" role="status"><i className={ready?'connected':''}/>{problem|| (ready ? stream?'BACKEND CONNECTED · STREAM SYNCED':'SESSION READY · SYNCING STREAM':'CONNECTING TO LOCAL BACKEND')}{problem && <button className="text-btn" onClick={retry}>Retry</button>}</div>
        </div>
        <div className="portal-housing"><div className="hardware-band"><span>FIELD APERTURE / PF-0137</span><span className="hardware-vent" aria-hidden="true"/></div>
          <div className="portal-glass"><PortalInstrument/></div>
          <div className="portal-footplate"><span>CALIBRATION ILLUSTRATION</span><span aria-hidden="true" className="mount-screw"/></div></div>
      </section>
      <section className="landing-modules" aria-label="Workspace modules">{features.map(({icon:Icon,title,text},index)=><button type="button" key={title} onClick={()=>drive(index)}><Icon size={23}/><span><strong>{title}</strong><small>{text}</small></span><ArrowUpRight size={16}/></button>)}</section>
    </main>
    <footer className="citadel-landing-foot"><span>EDUCATIONAL ENVIRONMENT</span><span>Portal Credits have no monetary value.</span><span>DIMENSION C-137</span></footer>
  </div>;
}

export function Modal({ title, children, close }: {title: string; children: ReactNode; close: () => void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    };
  }, []);
  return <dialog ref={ref} aria-labelledby={headingId} onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-inner"><div className="dialog-title"><h2 id={headingId}>{title}</h2><button className="icon-btn" aria-label="Close dialog" onClick={close}><X size={19}/></button></div>{children}</div>
  </dialog>;
}

export function Value({ amount, segmented=false }: {amount: bigint;segmented?:boolean}) {
  const [display, setDisplay] = useState(amount);
  const prior = useRef(amount);
  const reduced = useReducedMotion();
  useEffect(() => {
    const start = prior.current;
    prior.current = amount;
    if (reduced || document.documentElement.dataset.citadelMotion==='reduced' || start === amount) { setDisplay(amount); return; }
    const animation = animate(0, 1000, {duration: .55, onUpdate: tick => setDisplay(start + (amount - start) * BigInt(Math.floor(tick)) / 1000n), onComplete: () => setDisplay(amount)});
    return () => animation.stop();
  }, [amount, reduced]);
  return segmented ? <SegmentedReadout display={format(display)} spoken={format(amount)}/> : <>{format(display)}</>;
}

export function Clip({ value }: {value: string}) {
  const [state, setState] = useState('');
  return <button className="clip mono" title={value} aria-label={(state || short(value)) + ' · Copy ' + value} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setState('Copied'); }
    catch { setState('Copy blocked'); }
    setTimeout(() => setState(''), 1500);
  }}>{state || short(value)} <Copy size={12}/></button>;
}
export function Empty({ title, children }: {title: string; children?: ReactNode}) {
  return <div className="empty"><CircleHelp size={22}/><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
export function PageHead({ section, title, children, heading: Heading = 'h1' }: {section: string; title: string; children: ReactNode; heading?: 'h1'|'h2'}) {
  return <div className="page-head"><span className="pixel-tag"><i/>{section}</span><Heading>{title}</Heading><p>{children}</p></div>;
}
export function Proof({ status }: {status: boolean}) { return <span className={'pill '+(status ? 'ok' : 'error')}><Shield size={14}/> {status ? 'Solvent' : 'Reserves below deposits'}</span>; }
export function Burst({ text, close }: {text: string; close: () => void}) {
  useEffect(() => { const t = setTimeout(close, 4100); return () => clearTimeout(t); }, [close]);
  return <motion.div className="burst" role="status" initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:20}}><motion.span animate={{rotate:[-12, 12, 0], scale:[.8,1.15,1]}}><Sparkles size={24}/></motion.span><div><small>SYSTEM UPDATE</small><strong>{text}</strong></div><button className="icon-btn" onClick={close} aria-label="Dismiss notification"><X size={15}/></button></motion.div>;
}
