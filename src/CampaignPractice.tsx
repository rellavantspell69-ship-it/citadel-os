import { useEffect, useState } from 'react';
import { useBackend } from './backend';
import { ashenAddress, demoBank, errorMessage, format, type Activity } from './domain';
import type { Demo } from './demo';
import { Modal } from './ui';

export function RefundChapter({demo,close,history}:{demo:Demo;close:()=>void;history:()=>void}) {
  const backend=useBackend();
  const [review,setReview]=useState(false);
  const [checked,setChecked]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [busy,setBusy]=useState(false);
  const {training}=demo;
  async function act(choice:string) {
    setBusy(true);
    try {const result=await backend.exercise('refund',choice);setFeedback(result.feedback);if(choice==='review')setReview(result.correct);}
    catch(error){setFeedback(errorMessage(error));}
    finally{setBusy(false);}
  }
  return <Modal title="Return the Lab’s overpayment" close={close}><div className="docs">
    <p>After Iona settles the 40 PC invoice, check for a separate 5 PC overpayment.</p>
    {training.invoice!=='closed' ? <p>Complete the Research Lab invoice in Chapter 3 to continue.</p> :
      training.refund ? <><h3>Overpayment returned</h3><button className="btn secondary" onClick={history}>Open Transaction History</button></> :
      !training.overpayment ? <button className="btn primary" disabled={busy} onClick={()=>void act('receive')}>Check for the extra payment</button> :
      !review ? <div className="lesson-answers"><button className="btn secondary" disabled={busy} onClick={()=>void act('all')}>Return all 45 PC</button><button className="btn primary" disabled={busy} onClick={()=>void act('review')}>Review 5 PC refund</button></div> : <>
        <dl className="receipt-details"><div><dt>Recipient · Research Lab</dt><dd className="mono">{ashenAddress}</dd></div><div><dt>Sending network</dt><dd>Simulated network</dd></div><div><dt>Refund amount</dt><dd>5 PC from your wallet</dd></div></dl>
        <label className="transfer-review-check"><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)}/><span>I matched the address and amount to the extra payment.</span></label>
        <button className="btn primary" disabled={!checked||busy} onClick={()=>void act('return')}>Send 5 PC refund</button>
      </>}
    <div role="status" className="story-feedback">{feedback}</div>
  </div></Modal>;
}

export function ApprovalChapter({close}:{close:()=>void}) {
  const backend=useBackend();
  const [state,setState]=useState<{phase?:string; wallet?:number; allowance?:number; feedback:string}>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function act(choice:string) {
    setBusy(true);setError('');
    try{setState(await backend.exercise('approval',choice));}
    catch(issue){setError(errorMessage(issue));}
    finally{setBusy(false);}
  }
  useEffect(()=>{void act('start');},[]);
  return <Modal title="Review the Vault’s token approval" close={close}><div className="docs">
    <p>Review a sample approval for a separate practice wallet.</p>
    <dl className="receipt-details"><div><dt>Spender · Citadel Bank</dt><dd className="mono">{demoBank}</dd></div></dl>
    {state && <div className="mission-budget"><span>Practice wallet <strong>{state.wallet} PC</strong></span><span>Vault allowance <strong>{state.allowance} PC</strong></span></div>}
    <div className="lesson-answers">
      {state?.phase==='request' && <><button className="btn secondary" disabled={busy} onClick={()=>void act('25')}>Approve 25 PC</button><button className="btn primary" disabled={busy} onClick={()=>void act('15')}>Approve 15 PC</button></>}
      {state?.phase==='approved' && <button className="btn primary" disabled={busy} onClick={()=>void act('deposit')}>Simulate a 10 PC deposit</button>}
      {state?.phase==='spent' && <><button className="btn secondary" disabled={busy} onClick={()=>void act('keep')}>Leave 5 PC approved</button><button className="btn primary" disabled={busy} onClick={()=>void act('revoke')}>Revoke remaining approval</button></>}
      {state?.phase==='revoked' && <button className="btn secondary" onClick={close}>Return to the story</button>}
    </div>
    <div role="status" className="story-feedback">{state?.feedback}</div>{error && <p role="alert">{error}</p>}
  </div></Modal>;
}

const records=[['pending','Simulator · Pending'],['wrong_network','Other training network · Confirmed'],['confirmed_demo','Simulator · Confirmed']] as const;
export function RecordChapter({item,close}:{item:Activity;close:()=>void}) {
  const backend=useBackend();
  const [result,setResult]=useState<{correct:boolean;feedback:string}>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function verify(choice:string) {
    setBusy(true);
    try{setResult(await backend.exercise('record',choice));setError('');}
    catch(issue){setError(errorMessage(issue));}
    finally{setBusy(false);}
  }
  return <Modal title="Match the receipt at the Explorer Desk" close={close}><div className="docs">
    <p>Select the example search result that matches this confirmed entry in your training ledger.</p>
    <dl className="receipt-details"><div><dt>Reference</dt><dd className="mono">{item.hash}</dd></div><div><dt>Network and status</dt><dd>Simulator · {item.status}</dd></div><div><dt>Amount</dt><dd>{format(item.amount)} PC</dd></div></dl>
    <div className="story-records">{records.map(([id,text])=><button key={id} className="btn secondary" disabled={busy||result?.correct} onClick={()=>void verify(id)}>{text}</button>)}</div>
    <div className="story-feedback" role="status">{result?.feedback}</div>{error && <p role="alert">{error}</p>}
    {result?.correct && <button className="btn secondary" onClick={close}>Return to the story</button>}
  </div></Modal>;
}

