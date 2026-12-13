import { useEffect, useRef, useState } from 'react';
import { stageNames, terminal, useBackend, type NetworkEvent, type Scenario } from './backend';
import { errorMessage } from './domain';
import { EventDetail } from './NetworkLab';
import { Clip, Modal } from './ui';
import './scanner-mission.css';

const recipient='0x'+'0'.repeat(36)+'1004';

export function MissionTransfer({close,follow}:{close:()=>void;follow:(id:string)=>void}) {
  const backend=useBackend();
  const [checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const pending=useRef(false);
  async function send(){
    if(!checked||pending.current)return;
    pending.current=true;setBusy(true);setError('');
    try{const transaction=await backend.lab('normal');follow(transaction.id);}
    catch(issue){setError(errorMessage(issue));}
    finally{pending.current=false;setBusy(false);}
  }
  return <Modal title="First mission · Review a transfer" close={()=>{if(!pending.current)close();}}>
    <p>Review the details before running this sandbox transfer. The lab uses isolated balances.</p>
    <dl className="receipt-details">
      <div><dt>Recipient address</dt><dd className="mono">{recipient}</dd></div>
      <div><dt>Network</dt><dd>Simulator · {backend.view?.simulatedNetworks?.chainId??'—'}</dd></div>
      <div><dt>Amount</dt><dd>5 PC</dd></div>
      <div><dt>Network fee</dt><dd>No network fee</dd></div>
    </dl>
    <label className="transfer-review-check"><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)}/> I checked the recipient, network, and amount.</label>
    {!backend.stream&&<p role="status">Waiting for the simulator connection.</p>}
    {error&&<p role="alert">{error}</p>}
    <button className="btn primary" disabled={!checked||busy||!backend.stream} onClick={()=>void send()}>Confirm practice transfer</button>
  </Modal>;
}

function useTrace(id?: string) {
  const { events, inspect, stream, view } = useBackend();
  const [record,setRecord]=useState<{id:string; events:NetworkEvent[]; error?:string}>();
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if (!id) return;
    let active=true;
    void inspect(id).then(tx=>{
      if (active) setRecord({id,events:tx.events??[]});
    }).catch(issue=>{
      if (active) setRecord(previous=>({id,events:previous?.id===id?previous.events:[],error:errorMessage(issue)}));
    });
    return ()=>{active=false;};
  },[id,stream,view?.id,retry]); // Reload on reconnect to recover any missed events.

  const saved=record?.id===id?record:undefined;
  const combined=[...(saved?.events??[]),...events.filter(event=>event.transactionId===id)];
  const stages=[...new Map(combined.filter(event=>event.type.startsWith('transaction.')&&event.stage)
    .map(event=>[event.seq,event])).values()].sort((a,b)=>a.seq-b.seq);
  return {stages, latest:stages.at(-1), error:saved?.error, retry:()=>setRetry(value=>value+1)};
}

function TracePanel({id,title,trace,step}:{id:string;title:string;trace:ReturnType<typeof useTrace>;step:number|null}) {
  const event=step===null?trace.latest:trace.stages[step];
  return <section className="scanner-trace">
    <h3>{title}</h3>
    <Clip value={id}/>
    <p role="status">{trace.latest?.stage?stageNames[trace.latest.stage]:'Waiting for transaction events'}</p>
    {trace.error&&<p role="alert">{trace.error} <button className="text-btn" onClick={trace.retry}>Reload trace</button></p>}
    <ol className="scanner-stages" aria-label={`${title} recorded stages`}>{trace.stages.map(item=><li key={item.seq} aria-current={item===event?'step':undefined}>{stageNames[item.stage!]}</li>)}</ol>
    {event?<EventDetail event={event}/>:step!==null&&<p>No event at this step.</p>}
  </section>;
}

export function ScannerMission({transaction,advance,observe}:{transaction:string;advance:()=>void;observe:(id:string)=>void}) {
  const backend=useBackend();
  const [failed,setFailed]=useState<string>();
  const [recovered,setRecovered]=useState<string>();
  const [step,setStep]=useState<number|null>(null);
  const [chain,setChain]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const pending=useRef(false);
  const original=useTrace(transaction);
  const failure=useTrace(failed);
  const recovery=useTrace(recovered);
  const chainId=backend.view?.simulatedNetworks?.chainId;
  const failureSeen=failure.latest?.stage==='rejected';
  const finished=recovery.latest?.stage==='confirmed';
  const canRetry=recovered&&recovery.latest?.stage&&terminal.has(recovery.latest.stage)&&!finished;
  const count=Math.max(original.stages.length,failure.stages.length);

  async function run(scenario:Scenario,select:(id:string)=>void) {
    if (pending.current) return;
    pending.current=true;setBusy(true);setError('');
    try {const tx=await backend.lab(scenario);select(tx.id);setStep(null);}
    catch (issue) {setError(errorMessage(issue));}
    finally {pending.current=false;setBusy(false);}
  }

  return <section className="instrument scanner-mission" aria-label="Guided transfer">
    <h2>Guided transfer</h2>
    <p>Follow your 5 PC transfer through the Relay Station sandbox. These events come from the simulator. Reality Scanner labels local contract events separately when you inspect a Hardhat transaction.</p>
    {!backend.stream&&<p role="status">Live stream disconnected. Recorded events are still available.</p>}
    <div className="instrument-buttons" aria-label="Replay controls">
      <button className="btn secondary" disabled={!count} onClick={()=>setStep(0)}>Replay from start</button>
      <button className="btn secondary" disabled={step===null||step===0} onClick={()=>setStep(value=>Math.max(0,(value??0)-1))}>Previous event</button>
      <span aria-live="polite">{step===null?'Latest recorded events':`Step ${step+1} of ${count}`}</span>
      <button className="btn secondary" disabled={step===null||step>=count-1} onClick={()=>setStep(value=>(value??-1)+1)}>Next event</button>
      <button className="text-btn" disabled={step===null} onClick={()=>setStep(null)}>Follow live</button>
    </div>
    <div className="scanner-traces">
      <TracePanel id={transaction} title="Reviewed transfer" trace={original} step={step}/>
      {failed&&<TracePanel id={failed} title="Wrong-network attempt" trace={failure} step={step}/>}
    </div>
    {original.latest?.stage==='confirmed'&&!failed&&<div>
      <p>Now sign the same practice transfer for the wrong chain and inspect the result.</p>
      <button className="btn primary" disabled={busy||!backend.stream} onClick={()=>void run('wrong_network',setFailed)}>Run wrong-network attempt</button>
    </div>}
    {failureSeen&&<div>
      <p>Step through both traces. At the validation check, look for the rejection reason on the wrong-network attempt.</p>
      <label htmlFor="scanner-chain">Select the simulator chain to fix the transfer</label>{' '}
      <select id="scanner-chain" value={chain} disabled={!chainId||busy||Boolean(recovered&&!canRetry)} onChange={event=>setChain(event.target.value)}>
        <option value="">Choose chain ID</option>
        {chainId&&<><option value={chainId+1}>{chainId+1}</option><option value={chainId}>{chainId}</option></>}
      </select>
      {chain&&Number(chain)!==chainId&&<p role="status">This chain does not match the simulator. Check its chain ID in the network panel below.</p>}
      <p>Review the same recipient <span className="mono scanner-address">{recipient}</span> and amount of 5 PC before you retry.</p>
      <button className="btn primary" disabled={!chainId||Number(chain)!==chainId||busy||!backend.stream||Boolean(recovered&&!canRetry)} onClick={()=>void run('normal',setRecovered)}>Confirm corrected transfer</button>
    </div>}
    {recovered&&<TracePanel id={recovered} title="Corrected transfer" trace={recovery} step={null}/>}
    {error&&<p role="alert">{error}</p>}
    {finished&&<div>
      <p role="status">Mission complete. The simulator confirmed the corrected transfer.</p>
      <div className="instrument-buttons"><button className="btn secondary" onClick={()=>observe(recovered!)}>View propagation in Multiverse Nexus</button><button className="btn primary" onClick={advance}>Investigate a ShardFlow hotspot</button></div>
    </div>}
  </section>;
}
