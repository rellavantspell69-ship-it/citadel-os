import { useState } from 'react';
import { useBackend } from './backend';
import { errorMessage } from './domain';
import { Modal } from './ui';

const fields=[{key:'address',label:'Recipient address'},{key:'network',label:'Network'},{key:'amount',label:'Amount'},{key:'fee',label:'Network fee'}] as const;
const instructions={address:'0x'+'0'.repeat(36)+'1004',network:'Training network · 71337',amount:'25 PC',fee:'0.001 test ETH'};
const drafts=[
  {...instructions,address:'0x'+'0'.repeat(17)+'8'+'0'.repeat(18)+'1004'},
  {...instructions,network:'Different training chain · 1337'},
  {...instructions,amount:'250 PC'},
  {...instructions,fee:'0.01 test ETH'},
  instructions
];

export function TransferLesson({close}:{close:()=>void}) {
  const backend=useBackend();
  const [step,setStep]=useState(0);
  const [result,setResult]=useState<{correct:boolean;feedback:string}>();
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [error,setError]=useState('');
  const draft=drafts[step];
  async function check(choice:string) {
    setBusy(true);setError('');
    try {setResult(await backend.exercise('safety',choice,step));}
    catch(issue){setError(errorMessage(issue));}
    finally{setBusy(false);}
  }
  return <Modal title="Spot the mistake" close={close}><div className="transfer-lesson">
    {done ? <><h3>Transfer review complete</h3><p>The backend saved your training progress.</p><button className="btn primary" onClick={close}>Return to Send Portal Credits</button></> : <>
      <p className="lesson-step">Practice check {step+1} of {drafts.length}</p><p>Compare the payment instructions with the transfer draft.</p>
      <table className="lesson-details"><thead><tr><th>Detail</th><th>Expected</th><th>Your draft</th></tr></thead>
        <tbody>{fields.map(({key,label})=><tr key={key}><th scope="row">{label}</th><td>{instructions[key]}</td><td>{draft[key]}</td></tr>)}</tbody>
      </table>
      <div className="lesson-answers">{fields.map(({key,label})=><button key={key} className="btn secondary" disabled={busy||result?.correct} onClick={()=>void check(key)}>{label}</button>)}
        <button className="btn secondary" disabled={busy||result?.correct} onClick={()=>void check('match')}>Everything matches</button></div>
      <div role="status" className="story-feedback">{result?.feedback}</div>{error && <p role="alert">{error}</p>}
      {result?.correct && <button className="btn primary" onClick={()=>{if(step===drafts.length-1)setDone(true);else{setStep(step+1);setResult(undefined);}}}>{step===drafts.length-1?'Finish lesson':'Next check'}</button>}
    </>}
  </div></Modal>;
}

