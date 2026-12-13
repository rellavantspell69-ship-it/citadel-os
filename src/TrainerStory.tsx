import { useState } from 'react';
import { useBackend } from './backend';
import { ApprovalChapter, RecordChapter, RefundChapter } from './CampaignPractice';
import { LAB_INVOICE_TOTAL, labPayments, type Demo } from './demo';
import { ashenAddress, demoAddress, errorMessage, format } from './domain';
import { NetworkLab } from './NetworkLab';
import { TransferLesson } from './TransferLesson';
import { Modal, PageHead } from './ui';

function ResearchInvoice({demo,close,history}:{demo:Demo;close:()=>void;history:()=>void}) {
  const backend=useBackend();
  const [feedback,setFeedback]=useState('');
  const [busy,setBusy]=useState(false);
  const stage=demo.training.invoice;
  const payments=labPayments(demo);
  const received=payments.reduce((sum,item)=>sum+item.amount,0n);
  async function act(choice:string) {
    setBusy(true);
    try {setFeedback((await backend.exercise('invoice',choice)).feedback);}
    catch(error){setFeedback(errorMessage(error));}
    finally{setBusy(false);}
  }
  return <Modal title="Reconcile the Research Lab invoice" close={close}><div className="docs">
    <p>Iona’s team owes you 40 practice Portal Credits for cataloguing its dimensional samples. Match the ledger payments with the invoice before closing it.</p>
    <div className="mission-budget"><span>Invoice total <strong>{format(LAB_INVOICE_TOTAL)} PC</strong></span><span>Received <strong>{format(received)} PC</strong></span><span>Outstanding <strong>{format(LAB_INVOICE_TOTAL-received)} PC</strong></span></div>
    <dl className="receipt-details"><div><dt>Expected sender · Research Lab</dt><dd className="mono">{ashenAddress}</dd></div><div><dt>Receiving wallet</dt><dd className="mono">{demoAddress}</dd></div><div><dt>Network</dt><dd>Simulated network</dd></div></dl>
    {payments.length>0 && <section className="story-payments"><h3>Payments in the backend ledger</h3>
      {payments.map(item=><p key={item.id}>{format(item.amount)} PC received <span className="mono">{item.hash}</span></p>)}</section>}
    {feedback && <div className="story-feedback" role="status">{feedback}</div>}
    <div className="lesson-answers">
      {stage===undefined && <button className="btn primary" disabled={busy} onClick={()=>void act('request')}>Create payment request</button>}
      {(stage==='open'||stage==='partial-verified') && <button className="btn primary" disabled={busy} onClick={()=>void act('collect')}>{stage==='open'?'Check for first payment':'Check for remaining payment'}</button>}
      {stage==='partial' && <><button className="btn secondary" disabled={busy} onClick={()=>void act('paid_in_full')}>Mark paid in full</button>
        <button className="btn primary" disabled={busy} onClick={()=>void act('reconcile')}>Record 10 PC outstanding</button></>}
      {stage==='paid' && <button className="btn primary" disabled={busy} onClick={()=>void act('reconcile')}>Close paid invoice</button>}
      {stage==='closed' && <button className="btn secondary" onClick={history}>Open Transaction History</button>}
    </div>
  </div></Modal>;
}

export function TrainerStory({demo,offline,useDemo,outpost,history}:{
  demo:Demo; offline:boolean; useDemo:()=>void; outpost:()=>void; history:()=>void;
}) {
  const backend=useBackend();
  const [chapter,setChapter]=useState<'safety'|'relay'|'invoice'|'refund'|'approval'|'record'>();
  const record=demo.history.find(item=>item.status==='Confirmed' && item.hash);
  const close=()=>setChapter(undefined);
  const toHistory=()=>{close();history();};
  const t=demo.training;
  const chapters=[
    {id:'outpost',title:'Restock the Relay Outpost',role:'Voss · Relay Outpost',detail:'Catch a lookalike address before paying for replacement survey beacons.',done:!!t.outpost,open:outpost},
    {id:'relay',title:'Follow the signal at Relay Station',role:'Voss · Relay Station',detail:'Run a backend network and compare signed, pending, included, and rejected transactions.',done:!!t.relay,open:()=>setChapter('relay')},
    {id:'invoiceClosed',title:'Reconcile the Research Lab invoice',role:'Iona · Research Lab',detail:'Request 40 practice Portal Credits and settle the invoice using incoming ledger entries.',done:t.invoice==='closed',open:()=>setChapter('invoice')},
    {id:'refund',title:'Return the Lab’s overpayment',role:'Iona · Research Lab',detail:'Link a separate refund to the extra payment.',done:!!t.refund,open:()=>setChapter('refund'),prerequisite:t.invoice!=='closed'?'Complete Chapter 3, the Research Lab invoice.':undefined},
    {id:'approval',title:'Review the Vault’s token approval',role:'Voss · Vault',detail:'Authorize a limited allowance and remove unused permission.',done:!!t.approval,open:()=>setChapter('approval')},
    {id:'record',title:'Match the receipt at the Explorer Desk',role:'Voss · Explorer Desk',detail:'Verify the network and status for a known receipt.',done:!!t.record,open:()=>setChapter('record'),prerequisite:!record?'Confirm a training transaction first.':undefined}
  ];
  const recommendation=backend.view?.recommendation;
  const suggestedChapter=chapters.find(item=>item.id===recommendation?.lesson);
  const startSuggested = recommendation?.lesson==='safety' ? ()=>setChapter('safety')
    : recommendation?.lesson==='replay' ? ()=>setChapter('relay') : suggestedChapter?.open;
  const completed=chapters.filter(item=>item.done).length;
  return <>
    <PageHead section="INTERDIMENSIONAL ACADEMY" title="Interdimensional Academy">Help Voss and Iona move practice Portal Credits. Follow a payment through the network, settle an invoice, and verify the result.</PageHead>
    <div className="story-overview"><div><p>{completed} of {chapters.length} chapters completed</p>
      <progress aria-label="Chapters completed" value={completed} max={chapters.length}/></div>
      {!offline && <button className="btn secondary" onClick={useDemo}>Switch to simulation</button>}</div>
    {recommendation && <section className="panel story-next"><div><span className="pixel-tag">NEXT LESSON</span><h2>{recommendation.objective}</h2><p>{recommendation.reason}</p></div>
      {offline && startSuggested && !suggestedChapter?.prerequisite && <button className="btn primary" onClick={startSuggested}>Start {recommendation.objective}</button>}
    </section>}
    <div className="story-chapters">{chapters.map((item,index)=>{
      const current=item===suggestedChapter;
      const action=item.done?'Review chapter':current?'Continue chapter':'Open chapter';
      return <article className={'panel story-chapter'+(current?' story-current':'')} key={item.id}>
        <div><span className="pixel-tag">CHAPTER {index+1} · {item.role}</span><h2>{item.title}</h2><p>{item.detail}</p>
          {item.prerequisite && <p className="story-prerequisite">{item.prerequisite}</p>}</div>
        <div>{item.done && <span className="pill ok">Complete</span>}
          {item.prerequisite ? <span className="pill wait">Locked</span> : <button className="btn secondary" disabled={!offline} aria-label={action+' · '+item.title} onClick={item.open}>{action}</button>}</div>
      </article>;
    })}</div>
    {offline && chapter==='safety' && <TransferLesson close={close}/>}
    {offline && chapter==='relay' && <NetworkLab close={close}/>}
    {offline && chapter==='invoice' && <ResearchInvoice demo={demo} close={close} history={toHistory}/>}
    {offline && chapter==='refund' && <RefundChapter demo={demo} close={close} history={toHistory}/>}
    {offline && chapter==='approval' && <ApprovalChapter close={close}/>}
    {offline && chapter==='record' && record && <RecordChapter item={record} close={close}/>}
  </>;
}

