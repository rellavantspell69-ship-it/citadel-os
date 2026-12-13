import { useEffect, useMemo, useState } from 'react';
import { CircleDot, GitBranch, Pause, Play, StepBack, StepForward } from './InstrumentIcons';
import { stageNames, terminal, useBackend, type NetworkEvent, type Scenario } from './backend';
import { presentation } from './citadelIdentity';
import { errorMessage } from './domain';
import { Clip } from './ui';
import { projectFrame } from './nexus/frame';
import { Observatory } from './nexus/Observatory';
import { NodeInspector } from './nexus/NodeInspector';

export const scenarios: [Scenario,string][] = [
  ['normal','Normal propagation'], ['wrong_network','Wrong chain ID'], ['invalid_signature','Altered signed intent'],
  ['insufficient_funds','Insufficient funds'], ['no_quorum','Peers offline'], ['competing_proposals','Competing block proposals'],
];
export function EventReadout({event,developer=false}:{event:NetworkEvent;developer?:boolean}) {
  const failure=event.stage && terminal.has(event.stage) && event.stage!=='confirmed';
  return <div className={'event-readout '+(failure?'event-failure':'')}>
    <div className="instrument-label">{event.origin==='local_evm'?'LOCAL HARDHAT':'SIMULATED NETWORK'} · #{event.seq}</div>
    <h3>{developer?event.type:event.stage?stageNames[event.stage]:event.type}</h3>
    <p>{presentation(typeof event.payload.reason==='string'?event.payload.reason:event.explanation)}</p>
    {event.hash && <Clip value={event.hash}/>}
    {developer && <pre>{JSON.stringify(event.payload,null,2)}</pre>}
  </div>;
}

export function Nexus({initialTx,compact=false}:{initialTx?:string;compact?:boolean}) {
  const backend=useBackend();
  const [id,setId]=useState(initialTx??'');
  const [scenario,setScenario]=useState<Scenario>('normal');
  const [cursor,setCursor]=useState<number|null>(null);
  const [playing,setPlaying]=useState(false);
  const [developer,setDeveloper]=useState(false);
  const [showWorkers,setShowWorkers]=useState(true);
  const [selected,setSelected]=useState('gateway');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [recorded,setRecorded]=useState<NetworkEvent[]>([]);
  const live=useMemo(()=>backend.events.filter(event=>event.transactionId===id&&event.type!=='ledger.updated'),[backend.events,id]);
  const history=live.length>=recorded.length ? live : recorded;
  const portion=useMemo(()=>cursor===null?history:history.slice(0,cursor+1),[cursor,history]);
  const graph=backend.view?.simulatedNetworks?.peers;
  const frame=useMemo(()=>projectFrame(graph,portion),[graph,portion]);
  const selectedNode=frame.nodes.find(node=>node.id===selected)??frame.nodes.find(node=>node.id==='gateway')??frame.nodes[0];
  const current=frame.current;
  const newest=history.at(-1);
  const running=Boolean(id && newest?.stage && !terminal.has(newest.stage));
  const activeWorkers = [...new Map(backend.events.filter(event=>event.transactionId && event.type.startsWith('transaction.'))
    .map(event=>[event.transactionId,event])).values()].filter(event=>event.stage&&!terminal.has(event.stage));

  useEffect(()=>{setId(initialTx??'');setRecorded([]);setCursor(null);setPlaying(false);},[initialTx,backend.view?.id]);
  useEffect(()=>{
    if (!id || live.length) return;
    let on=true;
    void backend.inspect(id).then(tx=>{if(on)setRecorded((tx.events??[]).filter(event=>event.type!=='ledger.updated'));}).catch(issue=>{if(on)setError(errorMessage(issue));});
    return ()=>{on=false;};
  },[id,backend.view?.id]); // Live events continue through the shared session stream.
  useEffect(()=>{
    if (!playing) return;
    const timer=setInterval(()=>setCursor(step=>step===null?0:Math.min(step+1,Math.max(0,history.length-1))),620);
    return ()=>clearInterval(timer);
  },[playing,history.length]);
  useEffect(()=>{if(playing && cursor!==null && cursor>=history.length-1)setPlaying(false);},[playing,cursor,history.length]);

  async function run() {
    setBusy(true);setError('');
    try {const result=await backend.lab(scenario);setRecorded([]);setId(result.id);setCursor(null);setPlaying(false);}
    catch(issue){setError(errorMessage(issue));}
    finally{setBusy(false);}
  }
  function choose(tx:string) {setId(tx);setRecorded([]);setCursor(null);setPlaying(false);setError('');}
  const tone=frame.signal==='failed'?'failure':current?.stage==='confirmed'?'success':'pending';
  const chain=frame.origin==='simulation'?backend.view?.simulatedNetworks?.chainId:backend.view?.local?.chainId;

  return <section className={'nexus-module '+(compact?'nexus-compact':'')}>
    {!compact && <div className="citadel-screen-head"><div><span className="instrument-label">NETWORK INSTRUMENT / NX-06</span><h1>Multiverse Nexus</h1><p>Inspect simulated propagation and local Hardhat execution in 2D or 3D.</p></div><span className={'instrument-chip '+(backend.stream?'is-online':'is-offline')}><CircleDot size={14}/>{backend.stream?'STREAM SYNCED':'STREAM OFFLINE'}</span></div>}
    <div className="nexus-layout">
      <Observatory frame={frame} selected={selectedNode?.id??''} select={setSelected} compact={compact} replaying={cursor!==null} chain={chain}/>
      <aside className="nexus-controls" aria-label="Observatory controls and inspection">
        <section className="instrument"><h2>Transaction control</h2>
          <label htmlFor="nexus-scenario">Scenario</label><select id="nexus-scenario" value={scenario} onChange={event=>setScenario(event.target.value as Scenario)}>{scenarios.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
          <button className="btn primary" disabled={busy||running||!backend.stream} onClick={()=>void run()}><Play size={15}/> Run simulation</button>
          <label htmlFor="nexus-follow">Recorded transaction</label><select id="nexus-follow" value={id} onChange={event=>choose(event.target.value)}>
            <option value="">Select transaction</option>{(backend.view?.attempts??[]).map(tx=><option key={tx.id} value={tx.id}>{tx.operation} · {tx.id.slice(0,9)}</option>)}
          </select>
          {error && <p role="alert">{error}</p>}
        </section>
        <NodeInspector frame={frame} node={selectedNode} stream={backend.stream}/>
      </aside>
    </div>
    <section className="nexus-journal instrument">
      <div className="citadel-screen-head"><div><span className="instrument-label">SESSION EVENT JOURNAL</span><h2>Transaction telemetry</h2></div><button className="btn secondary" aria-pressed={developer} onClick={()=>setDeveloper(!developer)}>{developer?'Developer view':'Beginner view'}</button></div>
      <div className="instrument-buttons">
        <button className="icon-btn" aria-label="Previous event" disabled={!history.length} onClick={()=>{setPlaying(false);setCursor(step=>Math.max(0,(step??history.length)-1));}}><StepBack size={17}/></button>
        <button className="icon-btn" aria-label={playing?'Pause replay':'Play replay'} disabled={!history.length} onClick={()=>{if(!playing&&(cursor===null||cursor>=history.length-1))setCursor(0);setPlaying(!playing);}}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
        <button className="icon-btn" aria-label="Next event" disabled={cursor===null||cursor>=history.length-1} onClick={()=>{setPlaying(false);setCursor((cursor??-1)+1);}}><StepForward size={17}/></button>
        <button className="text-btn" onClick={()=>{setCursor(null);setPlaying(false);}}>Follow live</button><span>{cursor===null?'Live':('Event '+(cursor+1)+' of '+history.length)}</span>
      </div>
      {current ? <div className={'telemetry-current '+tone}><EventReadout event={current} developer={developer}/></div>:<p>Run a scenario or select a recorded transaction to inspect its events.</p>}
      {frame.branches && <div className="branch-readout"><GitBranch size={18}/><span>{frame.block?'Competing proposals share a parent. The backend included the branch that reached quorum.':'Competing proposals share a parent. Inspect the subsequent votes and inclusion event.'}</span></div>}
      <details open={showWorkers} onToggle={event=>setShowWorkers(event.currentTarget.open)} className="worker-monitor">
        <summary>Worker monitor · {activeWorkers.length} active</summary>
        {activeWorkers.length?activeWorkers.map(worker=><div className="worker-signal" key={worker.transactionId}>
          <span className="worker-glyph" aria-hidden="true"/> {worker.origin==='simulation'?'Simulator':'Hardhat'} · {worker.stage&&stageNames[worker.stage]} · {worker.transactionId?.slice(0,8)}
        </div>):<p>The session has no active transaction tasks.</p>}
      </details>
    </section>
  </section>;
}
