import { useState } from 'react';
import { useBackend } from './backend';
import { OUTPOST_BUDGET, OUTPOST_COST } from './demo';
import { errorMessage, format, outpostAddress, type Activity, type Snapshot } from './domain';
import { Modal } from './ui';

type Source='Wallet transfer'|'Internal transfer';
const suppliedAddress=outpostAddress.slice(0,19)+'8'+outpostAddress.slice(20);

export function OutpostMission({data,completed,close,pay,history}:{
  data:Snapshot; completed:boolean; close:()=>void; pay:(source:Source)=>Promise<Activity|undefined>; history:()=>void;
}) {
  const backend=useBackend();
  const [review,setReview]=useState(false);
  const [source,setSource]=useState<Source>('Wallet transfer');
  const [checked,setChecked]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [busy,setBusy]=useState(false);
  const [receipt,setReceipt]=useState<Activity>();
  const balance=source==='Wallet transfer'?data.wallet:data.deposited;
  async function verify(choice:string) {
    setBusy(true);
    try {const result=await backend.exercise('outpost_check',choice);setReview(result.correct);setFeedback(result.feedback);}
    catch(error){setFeedback(errorMessage(error));}
    finally{setBusy(false);}
  }
  async function send() {
    setBusy(true);
    try {setReceipt(await pay(source));setFeedback('');}
    catch(error){setFeedback(errorMessage(error));}
    finally{setBusy(false);}
  }
  return <Modal title="Restock the Relay Outpost" close={close}><div className="docs mission-content">
    <div className="mission-budget"><span>Mission budget <strong>{format(OUTPOST_BUDGET)} PC</strong></span>
      <span>Invoice <strong>{format(OUTPOST_COST)} PC</strong></span><span>Budget remaining <strong>{format(completed?OUTPOST_BUDGET-OUTPOST_COST:OUTPOST_BUDGET)} PC</strong></span></div>
    {completed ? <>
      <h3>Survey beacons delivered</h3><p>The backend recorded the payment. You earned 50 XP and the Outpost Supplier badge.</p>
      {receipt && <p>Simulation reference <span className="mono">{receipt.hash}</span></p>}
      <button className="btn secondary" onClick={history}>Open Transaction History</button>
    </> : !review ? <>
      <h3>Check the recipient</h3><p>Compare the supply request with the outpost directory.</p>
      <dl className="receipt-details"><div><dt>Relay Outpost directory address</dt><dd className="mono">{outpostAddress}</dd></div><div><dt>Address on the request</dt><dd className="mono">{suppliedAddress}</dd></div></dl>
      <div className="lesson-answers"><button className="btn secondary" disabled={busy} onClick={()=>void verify('match')}>Addresses match</button>
        <button className="btn primary" disabled={busy} onClick={()=>void verify('correct')}>Stop and request a correction</button></div>
    </> : <>
      <h3>Review the corrected invoice</h3><dl className="receipt-details"><div><dt>Recipient · Relay Outpost</dt><dd className="mono">{outpostAddress}</dd></div><div><dt>Network</dt><dd>Simulated network</dd></div></dl>
      <label htmlFor="outpost-source">Pay from</label>
      <select id="outpost-source" className="destination-select" value={source} disabled={busy} onChange={event=>{setSource(event.target.value as Source);setChecked(false);}}>
        <option value="Wallet transfer">Wallet balance · {format(data.wallet)} PC</option><option value="Internal transfer">Vault balance · {format(data.deposited)} PC</option>
      </select>
      <p>Selected balance · {format(balance)} PC</p>
      <label className="transfer-review-check"><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)}/><span>I checked the full address, network, and amount.</span></label>
      <button className="btn primary" disabled={!checked||busy} onClick={()=>void send()}>Pay 25 practice PC</button>
    </>}
    <div role="status">{feedback}</div>
  </div></Modal>;
}

