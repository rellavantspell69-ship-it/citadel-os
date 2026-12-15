import { useEffect, useState, type FormEvent } from 'react';
import { concat, hashMessage, keccak256, sha256, toUtf8Bytes, verifyMessage, Wallet } from 'ethers';
import { ArrowRight } from './InstrumentIcons';
import { terminal, useBackend, type NetworkEvent } from './backend';
import { modules, moduleTitle, presentation, type Module } from './citadelIdentity';
import { PlateReference, ScientificPlate } from './illustrations/ScientificPlate';
import { EventReadout } from './Nexus';
import { Clip, Modal } from './ui';

type Navigator = (page:Module, transaction?:string)=>void;
const learning: Record<string,Module> = {safety:'Trainer Story',outpost:'Trainer Story',relay:'Multiverse Nexus',invoiceClosed:'Trainer Story',refund:'Trainer Story',approval:'Trainer Story',record:'Blockchain Explorer',replay:'Multiverse Nexus'};

const concepts = [
  {name:'Signature validity', question:'Does a valid signature guarantee a transfer settled?', correct:1, answers:['Yes, the signature is a receipt','No, check inclusion and execution'],
   beginner:'A signature authorizes an exact message. A receipt tells you what executed.', developer:'Recovered signer identity and digest validation establish authorization. A mined receipt with successful status and the expected contract event is separate evidence.'},
  {name:'Mempool rejection', question:'What changes when the simulator rejects an intent?', correct:0, answers:['The simulator records the rejection','The ledger deducts the transfer amount'],
   beginner:'The simulator records why it rejected the request. Simulated balances stay as they were.', developer:'Validation failure ends the transaction before ledger application. The rejected event retains the cause for replay.'},
  {name:'Token allowance', question:'What does a token approval grant?', correct:1, answers:['Payment to the vault','Permission for the vault to spend a limited amount'],
   beginner:'Approval gives a contract permission. The deposit is a second action.', developer:'ERC-20 approve updates the allowance for a spender. A subsequent transferFrom consumes that allowance and moves the tokens.'},
];

const knowledgeBranches = [
  ['Signature', 'Authorization', 'Execution receipt'],
  ['Signed intent', 'Validation', 'Admit or reject'],
  ['Allowance', 'Spend limit', 'Token transfer'],
];

function KnowledgeGraph({selected}:{selected:number}) {
  return <figure className="knowledge-graph">
    <svg viewBox="0 0 410 222" role="img" aria-label={`${knowledgeBranches[selected].join(' connects to ')}. Concept diagram.`}>
      <path d="M24 32v157m362-157v157" className="graph-rail"/>
      {knowledgeBranches.map(([topic,rule,result],index)=>{
        const y=48+index*63;
        return <g key={topic} className={index===selected?'graph-active':undefined}>
          <path d={`M24 ${y}h12m88 0h10m107 0h11m122 0h12`} className="graph-line"/>
          <rect x="36" y={y-13} width="88" height="26"/>
          <rect x="134" y={y-13} width="107" height="26"/>
          <rect x="252" y={y-13} width="122" height="26"/>
          <text x="80" y={y+4}>{topic}</text><text x="187" y={y+4}>{rule}</text><text x="313" y={y+4}>{result}</text>
        </g>;
      })}
    </svg>
    <figcaption>Concept map · {concepts[selected].name}</figcaption>
  </figure>;
}

export function Intelligence({open}:{open:Navigator}) {
  const {view,events}=useBackend();
  const [concept,setConcept]=useState(0);
  const [answer,setAnswer]=useState<number>();
  const [developer,setDeveloper]=useState(false);
  const [selected,setSelected]=useState('');
  const card=concepts[concept];
  const recommendation=view?.recommendation;
  const event=selected?events.filter(e=>e.transactionId===selected).at(-1):events.filter(e=>e.transactionId).at(-1);
  return <>
    <div className="citadel-screen-head"><div><h1>R.I.C.K. Intelligence</h1><p>Use transaction evidence to decide what to investigate next.</p></div><button className="btn secondary" aria-pressed={developer} onClick={()=>setDeveloper(!developer)}>{developer?'Developer view':'Beginner view'}</button></div>
    <div className="citadel-two"><section className="instrument intelligence-core"><div className="core-housing">
      <KnowledgeGraph selected={concept}/>
    </div><div><h2>{recommendation?.method==='rules'?'Rule-based recommendations':'Awaiting backend status'}</h2><p>Recommendations use the lessons completed in this session.</p></div></section>
      <section className="instrument"><h2>Next recommended exercise</h2>{recommendation?<><h3>{presentation(recommendation.objective)}</h3><p>{presentation(recommendation.reason)}</p><button className="btn primary" onClick={()=>open(learning[recommendation.lesson??'']??'Trainer Story')}>Open application <ArrowRight size={15}/></button></>:<p>Connect to the backend to load an exercise.</p>}
        <label htmlFor="intelligence-record">Transaction context</label><select id="intelligence-record" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Most recent event</option>{(view?.attempts??[]).map(tx=><option key={tx.id} value={tx.id}>{tx.operation} · {tx.id.slice(0,8)}</option>)}</select>
        {event&&<EventReadout event={event} developer={developer}/>}</section></div>
    <section className="instrument"><h2>Misconception check</h2><div className="tabs">{concepts.map((item,index)=><button key={item.name} aria-pressed={concept===index} onClick={()=>{setConcept(index);setAnswer(undefined);}}>{item.name}</button>)}</div>
      <p>{card.question}</p><div className="lesson-answers">{card.answers.map((value,index)=><button key={value} className="btn secondary" aria-pressed={answer===index} onClick={()=>setAnswer(index)}>{value}</button>)}</div>
      {answer!==undefined&&<p role="status"><strong>{answer===card.correct?'Correct.':'Review the evidence. '}</strong> {developer?card.developer:card.beginner}</p>}
    </section>
    <PlateReference page="R.I.C.K. Intelligence" readout={`Selected concept · ${card.name}`}/>
  </>;
}

export function CryptographyLab() {
  const [message,setMessage]=useState('Citadel coordinates: C-137');
  const [signed,setSigned]=useState<{address:string;publicKey:string;signature:string}>();
  const [tier,setTier]=useState<'hash'|'sign'|'merkle'>('hash');
  const [useKeccak,setUseKeccak]=useState(true);
  const [signing,setSigning]=useState(false);
  const [signError,setSignError]=useState(false);
  const [second,setSecond]=useState('Vault allowance: 2 PC');
  const [sealedRoot,setSealedRoot]=useState<string>();
  const first=keccak256(toUtf8Bytes(message));
  const secondHash=keccak256(toUtf8Bytes(second));
  const root=keccak256(concat([first,secondHash]));
  const matches=signed&&verifyMessage(message,signed.signature)===signed.address;
  async function sign() {
    setSigning(true);setSignError(false);
    try {
      const key=Wallet.createRandom();
      setSigned({address:key.address,publicKey:key.signingKey.publicKey,signature:await key.signMessage(message)});
    } catch {setSignError(true);}
    finally{setSigning(false);}
  }
  return <><div className="citadel-screen-head"><div><span className="instrument-label">08 / GARAGE WORKBENCH</span><h1>Cryptography Lab</h1><p>Change the input and inspect how its proof changes.</p></div></div>
    <div className="tabs">{(['hash','sign','merkle'] as const).map((option,i)=><button key={option} aria-pressed={tier===option} onClick={()=>setTier(option)}>{['Hashing','Signatures and addresses','Merkle integrity'][i]}</button>)}</div>
    <section className="instrument crypto-bench">
      <label htmlFor="crypto-message">Demonstration message</label><textarea id="crypto-message" maxLength={1000} value={message} onChange={e=>setMessage(e.target.value)}/>
      {tier==='hash' && <><div className="tabs"><button aria-pressed={useKeccak} onClick={()=>setUseKeccak(true)}>Keccak-256</button><button aria-pressed={!useKeccak} onClick={()=>setUseKeccak(false)}>SHA-256</button></div>
        <Hex title={useKeccak?'Keccak-256 digest':'SHA-256 digest'} value={useKeccak?first:sha256(toUtf8Bytes(message))}/>
        <p>SHA-256 belongs to the SHA-2 family. Ethereum uses Keccak-256 for addresses and many execution-layer hashes. The same input produces different digests under these algorithms.</p></>}
      {tier==='sign'&&<><button className="btn primary" disabled={signing} onClick={()=>void sign()}>{signing?'Signing…':'Sign with a disposable key'}</button>{signError&&<p role="alert">Could not sign the demonstration message.</p>}{signed&&<>
        <Hex title="EIP-191 message digest" value={hashMessage(message)}/><Hex title="Public key" value={signed.publicKey}/><Hex title="Derived wallet address" value={signed.address}/><Hex title="Signature" value={signed.signature}/>
        <p role="status">{matches?'Signature matches the current message.':'Signature belongs to a different message.'}</p>
      </>}<p>The private key signs the message. The public key can be used to derive its Ethereum address, and the signing address can be recovered from a valid signature and message.</p></>}
      {tier==='merkle'&&<><label htmlFor="second-merkle-leaf">Second demonstration record</label><textarea id="second-merkle-leaf" value={second} maxLength={1000} onChange={e=>setSecond(e.target.value)}/>
        <div className="citadel-two"><Hex title="Leaf A" value={first}/><Hex title="Leaf B" value={secondHash}/></div><Hex title="Root of the two leaves" value={root}/>
        <button className="btn secondary" onClick={()=>setSealedRoot(root)}>Record this root</button>
        {sealedRoot&&<p role="status">{root===sealedRoot?'The records match the saved root.':'The records differ from the saved root.'}</p>}
        <p>Each leaf hashes an input. The root hashes the two leaf digests in order. Editing either record changes the root. An inclusion proof for one leaf supplies the sibling hash and its position.</p></>}
    </section></>;
}

function Hex({title,value}:{title:string;value:string}) {return <div className="hex-screen"><span className="instrument-label">{title}</span><output>{value}</output><Clip value={value}/></div>;}

const channels:[string,(event:NetworkEvent)=>boolean][]=[
  ['Transactions',e=>e.type.startsWith('transaction.')],
  ['Block production',e=>e.type.startsWith('block.')||e.type.startsWith('consensus.')||e.stage==='included'],
  ['Network communication',e=>e.type.startsWith('peer.')||e.stage==='propagated'||e.stage==='pooled'],
  ['Smart contracts',e=>e.origin==='local_evm'],
  ['System diagnostics',e=>e.type==='ledger.updated'||e.stage==='unknown'],
  ['Educational explanations',e=>Boolean(e.explanation)],
];
export function Cable({open}:{open:Navigator}) {
  const backend=useBackend();
  const [channel,setChannel]=useState(0), [cursor,setCursor]=useState<number|null>(null), [playing,setPlaying]=useState(false);
  const [filter,setFilter]=useState<'all'|'simulation'|'local_evm'>('all');
  const events=backend.events.filter(event=>channels[channel][1](event)&&(filter==='all'||event.origin===filter));
  const event=cursor===null?events.at(-1):events[cursor];
  useEffect(()=>{if(!playing)return;const timer=setInterval(()=>setCursor(value=>Math.min((value??-1)+1,events.length-1)),720);return()=>clearInterval(timer);},[playing,events.length]);
  useEffect(()=>{if(playing && cursor===events.length-1)setPlaying(false);},[cursor,playing,events.length]);
  return <><div className="citadel-screen-head"><div><h1>Interdimensional Cable</h1><p>Tune each channel to a different part of the event stream.</p></div></div>
    <div className="cable-unit"><aside aria-label="Cable channels"><div className="cable-tuner" aria-hidden="true"><span>{String(channel+1).padStart(2,'0')}</span><i/></div>{channels.map(([name],index)=><button key={name} aria-pressed={channel===index} onClick={()=>{setChannel(index);setCursor(null);setPlaying(false);}}><span>{String(index+1).padStart(2,'0')}</span>{name}</button>)}</aside>
      <section className="cable-display"><h2>{channels[channel][0]}</h2><label htmlFor="cable-origin">Event source</label>
        <select id="cable-origin" value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);setCursor(null);setPlaying(false);}}><option value="all">All sources</option><option value="simulation">Simulator</option><option value="local_evm">Local Hardhat</option></select>
        <div key={channel} className="cable-picture">{event?<><EventReadout event={event} developer/>{event.transactionId&&<button className="btn secondary" onClick={()=>open('Multiverse Nexus',event.transactionId!)}>Inspect transaction in Nexus</button>}</>:<p>No events on this channel. Run a scenario or submit a practice transaction.</p>}</div>
        <div className="instrument-buttons"><button className="btn secondary" disabled={!events.length} onClick={()=>{setPlaying(false);setCursor(Math.max(0,(cursor??events.length-1)-1));}}>Previous</button>
          <button className="btn secondary" disabled={!events.length} onClick={()=>{if(!playing&&(cursor===null||cursor>=events.length-1))setCursor(0);setPlaying(!playing);}}>{playing?'Pause':'Play recording'}</button>
          <button className="btn secondary" disabled={cursor===null||cursor>=events.length-1} onClick={()=>{setPlaying(false);setCursor((cursor??-1)+1);}}>Next</button>
          <button className="text-btn" onClick={()=>{setPlaying(false);setCursor(null);}}>Live</button></div>
        {events.length>0&&<ol className="cable-journal" aria-label="Channel events">{events.slice(-24).map((row,index)=><li key={row.seq}>
          <button aria-pressed={row.seq===event?.seq} onClick={()=>{setPlaying(false);setCursor(Math.max(0,events.length-24)+index);}}>
            <span>#{row.seq}</span><span>{row.type}</span><span>{row.origin==='simulation'?'Simulator':'Hardhat'}</span>
          </button>
        </li>)}</ol>}
      </section></div><PlateReference page="Interdimensional Cable" mode="crt" pulse={event?.seq}
        readout={event?`${channels[channel][0]} · ${event.origin==='simulation'?'Simulator':'Local Hardhat'} · event ${event.seq}`:`${channels[channel][0]} · no recorded event`}/></>;
}

const consensus = [
  ['Proof of Work','Miners compete to solve a computational puzzle. Nodes verify both the proof and the proposed block rules.'],
  ['Proof of Stake','Validators are selected to propose or attest under protocol rules that depend on stake. Finality rules vary by chain.'],
  ['Simulator quorum','Gateway, North, South and East can vote. The Citadel simulator requires three votes to include a block.'],
  ['DAO governance','Token holders or other eligible members can vote on proposals about policy. Governance choices do not attest to an individual block.'],
];
const curve = [
  ['Layer 1','A base chain supplies execution or settlement rules. Hardhat lets this lab observe a local execution environment.'],
  ['Layer 2','A separate execution system can settle onto a base chain under rules that define what that base chain verifies.'],
  ['Rollups','Transactions are batched. A rollup posts data and uses a proof or dispute mechanism according to its design.'],
  ['Interoperability','A bridge or messaging protocol relays state or a verified message between independent networks. Each system has its own trust assumptions.'],
  ['Sharding','Partitioning distributes the work or data that the network must handle. Cross-partition activity introduces coordination requirements.'],
  ['Isolation and forks','Competing proposals can share a parent. The simulator includes only the branch that meets quorum. The campaign and relay ledgers are independent.'],
];
export function ResearchLab({council,open}:{council:boolean;open:Navigator}) {
  const backend=useBackend();
  const list=council?consensus:curve;
  const [selected,setSelected]=useState(0);
  const [id,setId]=useState('');
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  const stage=backend.events.filter(event=>event.transactionId===id&&event.stage).at(-1);
  async function run() {
    setWorking(true);setError('');
    try {const result=await backend.lab(council?'no_quorum':'competing_proposals');setId(result.id);}
    catch {setError('The simulator could not start this experiment.');}
    finally{setWorking(false);}
  }
  return <><div className="citadel-screen-head"><div>{council?<h1>Council of Ricks</h1>:<h2>Network boundaries</h2>}<p>{council?'Compare validator duties, block inclusion, finality and governance.':'Compare network layers, trust boundaries and competing histories.'}</p></div></div>
    <div className={'citadel-two '+(!council?'curve-instrument':'')}><ScientificPlate page={council?'Consensus Council':'Central Finite Curve'} mode={council?'blueprint':'engraving'}/>
      <section className="instrument"><div className="tabs">{list.map(([name],index)=><button key={name} aria-pressed={selected===index} onClick={()=>setSelected(index)}>{name}</button>)}</div><h2>{list[selected][0]}</h2><p>{list[selected][1]}</p>
        <h3>{council?'Quorum experiment':'Competing-proposal experiment'}</h3>
        <button className="btn primary" disabled={!backend.stream||working||Boolean(stage?.stage&&!terminal.has(stage.stage))} onClick={()=>void run()}>{council?'Run with offline peers':'Run competing proposals'}</button>
        {error&&<p role="alert">{error}</p>}{stage&&<EventReadout event={stage}/>}
        {id&&<button className="btn secondary" onClick={()=>open('Multiverse Nexus',id)}>Follow in Nexus <ArrowRight size={15}/></button>}
      </section></div></>;
}

export function CommandPrompt({close,open}:{close:()=>void;open:Navigator}) {
  const backend=useBackend();
  const [input,setInput]=useState('');
  const [lines,setLines]=useState(['Type help to list commands.']);
  function execute(event:FormEvent) {
    event.preventDefault();
    const command=input.trim().toLowerCase();
    if(!command)return;
    const match=(Object.keys(modules) as Module[]).find(page=>modules[page][1]===command.replace(/^open /,''));
    if(command.startsWith('open ')&&match){open(match);close();return;}
    const response=command==='help'?'help · status · apps · open <slug> · clear':command==='apps'?(Object.values(modules).map(module=>module[1]).join(' · ')):command==='status'?
      [backend.view?'Backend session ready':'No backend session',backend.stream?'stream synced':'stream offline','dimension C-137'].join(' · '):'Unknown command. Type help.';
    setLines(items=>command==='clear'?[]:[...items,'> '+command,response].slice(-20));setInput('');
  }
  return <Modal title="Command prompt" close={close}><div className="terminal-output" role="log" aria-live="polite">{lines.map((line,i)=><p key={i}>{line}</p>)}</div>
    <form className="terminal-form" onSubmit={execute}><label htmlFor="citadel-command">C-137 &gt;</label><input id="citadel-command" maxLength={100} value={input} onChange={e=>setInput(e.target.value)}/><button className="btn primary">Run</button></form>
  </Modal>;
}
