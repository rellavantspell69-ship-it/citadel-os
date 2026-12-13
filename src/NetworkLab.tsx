import { useState } from 'react';
import { stageNames, useBackend, type NetworkEvent } from './backend';
import { errorMessage } from './domain';
import { Clip, Modal } from './ui';
import { Nexus } from './Nexus';
import { presentation } from './citadelIdentity';

export function EventDetail({event}:{event:NetworkEvent}) {
  return <div className="panel event-detail">
    <p className="pixel-tag">{event.origin==='simulation'?'SIMULATED NETWORK':'LOCAL HARDHAT CONTRACT'}</p>
    <h3>{event.stage?stageNames[event.stage]:event.type}</h3>
    <p>{presentation(event.explanation)}</p>
    {typeof event.payload.reason==='string' && <p role="status">{presentation(event.payload.reason)}</p>}
    {event.hash && <Clip value={event.hash}/>}
    <details><summary>Event payload</summary><pre>{JSON.stringify(event.payload,null,2)}</pre></details>
  </div>;
}

export function EventReplay({ transactionId }: {transactionId:string}) {
  const backend=useBackend();
  const [events,setEvents]=useState<NetworkEvent[]>();
  const [step,setStep]=useState(0);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  async function load() {
    setLoading(true);setError('');
    try {const tx=await backend.inspect(transactionId);setEvents(tx.events??[]);setStep(0);}
    catch(issue){setError(errorMessage(issue));}
    finally{setLoading(false);}
  }
  const event=events?.[step];
  return <section className="replay-panel">
    {!events && <button className="btn secondary" disabled={loading} onClick={()=>void load()}>{loading?'Loading…':'Replay transaction events'}</button>}
    {error && <p role="alert">{error}</p>}
    {event && <>
      <div className="lesson-answers">
        <button className="btn secondary" disabled={step===0} onClick={()=>setStep(step-1)}>Previous event</button>
        <span>{step+1} of {events.length}</span>
        <button className="btn secondary" disabled={step===events.length-1} onClick={()=>setStep(step+1)}>Next event</button>
      </div>
      <EventDetail event={event}/>
    </>}
  </section>;
}

export function NetworkLab({close}:{close:()=>void}) {
  return <Modal title="Relay Station" close={close}><Nexus compact/></Modal>;
}
