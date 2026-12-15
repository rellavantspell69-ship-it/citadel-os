import { useEffect, useState, type FormEvent } from 'react';
import { formatEther } from 'ethers';
import { ArrowDownToLine, ArrowUpFromLine, Send, Vault, Wallet } from './InstrumentIcons';
import { stageNames, terminal, useBackend, type FeeQuote, type LocalState, type NetworkEvent, type PaymentOperation } from './backend';
import { demoDestinations, errorMessage, format, same, short, type Operation, type Snapshot } from './domain';
import type { Demo } from './demo';
import { TransferLesson } from './TransferLesson';
import { PlateReference } from './illustrations/ScientificPlate';
import { Clip, Modal, PageHead, Value } from './ui';
import { SignalAperture } from './InstrumentDisplay';

export type Intent = { type: PaymentOperation; amount: bigint; to: string; label?: string };

type Props = { send?: boolean; address: string; bank: string; data: Snapshot; demo: boolean; blocked: boolean; busy: boolean;
  submit: (intent:Intent)=>Promise<string|undefined>; progress: NetworkEvent|null; local: LocalState|null; follow:(id:string)=>void;
  peerBalances?: Pick<Demo,'peerWallet'|'peerVault'>; outpost?:()=>void };

function Progress({ event }: {event: NetworkEvent}) {
  if (!event.stage) return null;
  const done = terminal.has(event.stage);
  return <div className={'tx-progress '+(event.stage==='confirmed'?'ok':done?'error':'wait')} role="status">
    <SignalAperture state={event.stage==='confirmed'?'success':done?'failure':'pending'}/>
    <div><strong>{stageNames[event.stage]}</strong> · {event.origin==='simulation'?'Simulated network':'Local Hardhat'}
      <div>{typeof event.payload.reason==='string' ? event.payload.reason : event.explanation}</div>
      {event.hash && <Clip value={event.hash}/>}
    </div>
  </div>;
}

export function Transactions({send,address,data,demo,blocked,busy,submit,progress,local,peerBalances,outpost,follow}:Props) {
  const backend=useBackend();
  const [mode,setMode]=useState(0);
  const [raw,setRaw]=useState('');
  const [recipient,setRecipient]=useState('');
  const [preset,setPreset]=useState('');
  const [label,setLabel]=useState('');
  const [message,setMessage]=useState('');
  const [confirm,setConfirm]=useState<Intent|null>(null);
  const [reviewed,setReviewed]=useState(false);
  const [working,setWorking]=useState(false);
  const [lesson,setLesson]=useState(false);
  const [fee,setFee]=useState<FeeQuote|null>();
  const [quoteVersion,setQuoteVersion]=useState(0);
  const [approvalId,setApprovalId]=useState<string>();
  const [approvalConfirmed,setApprovalConfirmed]=useState(false);
  const [approvalProblem,setApprovalProblem]=useState('');
  const operation: Operation=send ? (mode?'Internal transfer':'Wallet transfer') : (mode?'Withdrawal':'Deposit');
  const balance=mode?data.deposited:data.wallet;
  const destination=demo?demoDestinations.find(place=>place.address===preset):undefined;
  const choices=demo?demoDestinations:(local?.accounts.filter(account=>!same(account,address)).map(account=>({
    address:account,name:'Hardhat account '+short(account),purpose:'Disposable account on local chain 31337.'
  })) ?? []);

  useEffect(()=>{
    if (demo || !confirm || approvalId) return;
    let active=true;
    void backend.estimate(confirm.type,confirm.amount,confirm.to).then(value=>{
      if (active) setFee(value.feeWei && (value.action===confirm.type || (confirm.type==='Deposit' && value.action==='Token approval')) ? value : null);
    }).catch(()=>{if(active)setFee(null);});
    return ()=>{active=false;};
  },[demo,confirm,quoteVersion,approvalId]);

  useEffect(()=>{
    if (!approvalId || progress?.transactionId!==approvalId || !progress.stage || !terminal.has(progress.stage)) return;
    setApprovalId(undefined);
    setReviewed(false);
    setFee(undefined);
    if (progress.stage==='confirmed') setApprovalConfirmed(true);
    else setApprovalProblem(typeof progress.payload.reason==='string'?progress.payload.reason:progress.explanation);
  },[approvalId,progress]);

  function closeReview() {
    setConfirm(null);setApprovalId(undefined);
  }

  async function confirmAction() {
    if (!confirm || !reviewed || unavailable || (!demo && !fee) || approvalId) return;
    setWorking(true);setMessage('');setApprovalProblem('');
    try {
      if (!demo && fee?.action==='Token approval') {
        const id=await submit({...confirm,type:'Token approval',to:fee.recipient});
        if (id) {setReviewed(false);setApprovalId(id);}
        else closeReview();
      } else {
        closeReview();
        await submit(confirm);
      }
    } catch(error) {
      closeReview();setMessage(errorMessage(error));
    }
    finally {setWorking(false);}
  }
  async function handle(event:FormEvent) {
    event.preventDefault();
    setWorking(true);setMessage('');
    try {
      const plan=await backend.preview(demo?'simulation':'local_evm',operation,raw.trim(),recipient.trim());
      const intent={type:operation,amount:BigInt(plan.amount),to:plan.recipient,label:label.trim()||destination?.name};
      setReviewed(false);setFee(undefined);setApprovalConfirmed(false);setApprovalProblem('');setConfirm(intent);
    } catch(error) {setMessage(errorMessage(error));}
    finally {setWorking(false);}
  }
  const unavailable = blocked || busy || working;
  const approvalStep = !demo && (fee?.action==='Token approval' || Boolean(approvalId));
  const source = confirm?.type==='Withdrawal' || confirm?.type==='Internal transfer' ? 'Vault balance' : 'Dimension wallet balance';
  const target = confirm?.type==='Deposit' ? 'Vault balance' : confirm?.type==='Internal transfer' ? 'Recipient vault balance' : 'Dimension wallet balance';
  const amount = confirm ? formatEther(confirm.amount).replace(/\.0$/,'') : '';
  const vaultStats = [
    ['Dimension wallet balance',data.wallet],['Deposited balance',data.deposited],['Total holdings',data.wallet+data.deposited],
    ['Bank contract reserves',data.reserves],['Available withdrawal',data.deposited],['Current allowance',data.allowance]
  ] as const;

  return <>
    <div className={send?'send-heading':undefined}>
      <PageHead section={send?'Transfers':'Practice vault'} title={send?'Send Portal Credits':'Citadel Bank'}>
        {send?'Move practice PC between wallets or between vault accounts.':'Manage deposited practice PC and review the vault ledger.'}
      </PageHead>
      {send && <div className="lesson-answers"><button className="btn secondary" onClick={()=>setLesson(true)}>Spot the mistake</button>
        {outpost && <button className="btn secondary" onClick={outpost}>Relay Outpost mission</button>}</div>}
    </div>
    <div className="split banking-rack">
      <section className="panel tx-form" aria-label={send?'Transfer controls':'Vault controls'}>
        <h2>{send?'Transfer controls':'Move funds'}</h2>
        <div className="tabs">{(send?['Wallet to wallet','Internal account']:['Deposit','Withdraw']).map((name,index)=><button key={name} aria-pressed={mode===index} disabled={busy||working} onClick={()=>{setMode(index);setMessage('');}}>{name}</button>)}</div>
        <p>{send?(mode?'Move recorded vault deposits.':'Send practice PC directly from your wallet.'):(mode?'Move deposited PC back to your wallet.':'Move PC into the vault. Hardhat deposits may require a separate approval.')}</p>
        <form onSubmit={handle}>
          {send && <>
            <label htmlFor="demo-destination">{demo?'Demo destination':'Local training recipient'}</label>
            <select id="demo-destination" className="destination-select" value={preset} disabled={unavailable} onChange={event=>{
              setPreset(event.target.value);setRecipient(event.target.value);setMessage('');
            }}>
              <option value="">Enter an address manually</option>{choices.map(place=><option key={place.address} value={place.address}>{place.name}</option>)}
            </select>
            {destination && <p>{destination.purpose}{peerBalances && <><br/>Recipient {mode?'vault':'wallet'} balance · {format((mode?peerBalances.peerVault:peerBalances.peerWallet)[destination.address]??0n)} PC</>}</p>}
            <label>Recipient wallet address<input value={recipient} spellCheck={false} readOnly={Boolean(preset)} placeholder="0x…" disabled={busy||working} onChange={event=>{setRecipient(event.target.value);setMessage('');}}/></label>
          </>}
          <label htmlFor="amount">Amount <small>Available {format(balance)} PC</small></label>
          <div className="amount-input"><input id="amount" inputMode="decimal" placeholder="0.00" value={raw} disabled={busy||working} onChange={event=>{setRaw(event.target.value);setMessage('');}}/><span>PC</span><button type="button" className="max" disabled={busy||working} onClick={()=>setRaw(formatEther(balance))}>MAX</button></div>
          {send && <label>Local-only label <small>Optional</small><input value={label} maxLength={64} disabled={busy||working} onChange={event=>setLabel(event.target.value)}/></label>}
          {message && <p className="form-error" role="alert">{message}</p>}
          <button type="submit" className="btn primary tx-button" disabled={unavailable}>{send?<Send size={18}/>:mode?<ArrowUpFromLine size={18}/>:<ArrowDownToLine size={18}/>} {send?'Preview transfer':operation==='Deposit'?'Preview deposit':'Preview withdrawal'}</button>
        </form>
        {progress && <Progress event={progress}/>}
        {progress?.transactionId && <button className="btn secondary follow-payment" onClick={()=>follow(progress.transactionId!)}>Follow in Nexus</button>}
      </section>
      <section className="panel accounting-instrument">
        <div className="panel-title"><div><h2>{send?'Transfer preview':'Vault accounting'}</h2><p>{demo?'Simulated network':'Local Hardhat'}</p></div><div className="feature-icon gold">{send?<Wallet size={20}/>:<Vault size={20}/>}</div></div>
        {send ? <dl className="preview-list"><div><dt>Source</dt><dd>{mode?'Vault balance':'Dimension wallet balance'}</dd></div><div><dt>Recipient</dt><dd className="mono">{recipient?short(recipient.trim()):'—'}</dd></div><div><dt>Amount</dt><dd>{raw||'0'} PC</dd></div></dl> :
          <dl className="bank-meters">{vaultStats.map(([name,value],index)=><div key={name}><dt>{name}</dt><dd>{index<2?<Value amount={value} segmented/>:format(value)} <span className="readout-unit">PC</span></dd></div>)}</dl>}
        {!send&&<PlateReference page="PokéBank Vault" mode="engraving" readout={demo?`Simulated vault deposits · ${format(data.deposited)} PC`:local?`Local Hardhat deposits · ${format(data.deposited)} PC`:undefined}/>}
      </section>
    </div>
    {lesson && <TransferLesson close={()=>setLesson(false)}/>}
    {confirm && <Modal title={send?'Confirm transfer':confirm.type==='Deposit'?'Review deposit':'Review withdrawal'} close={closeReview}><div className="docs">
      {destination && <h3>{destination.name}</h3>}
      {approvalStep && <p><strong>Step 1 of 2 · Token approval.</strong> This gives the vault permission to spend exactly {amount} PC from your wallet. No PC moves in this step.</p>}
      {approvalConfirmed && !approvalStep && <p role="status"><strong>Step 2 of 2 · Deposit.</strong> Approval confirmed. No PC has been deposited yet.</p>}
      {approvalProblem && <p role="alert">{approvalProblem}</p>}
      <dl className="transfer-review">
        <div><dt>Network</dt><dd>{demo?'Simulated network':'Local Hardhat · 31337'}</dd></div>
        <div className="review-address"><dt>{approvalStep?'Vault (spender)':'Destination address'}</dt><dd className="mono">{confirm.to}</dd></div>
        <div><dt>Source</dt><dd>{source}</dd></div>
        {!approvalStep && <div><dt>Destination balance</dt><dd>{target}</dd></div>}
        <div><dt>{approvalStep?'Allowance to grant':'Amount to move'}</dt><dd>{amount} PC</dd></div>
        {fee?.allowance!=null && <div><dt>Current vault allowance</dt><dd>{formatEther(fee.allowance)} PC</dd></div>}
        <div><dt>{demo?'Network fee':approvalStep?'Estimated approval fee':'Estimated fee'}</dt><dd>{demo?'No network fee':fee===undefined?'Estimating…':fee===null?'Unavailable':formatEther(fee.feeWei)+' test ETH'}</dd></div>
      </dl>
      {fee===null && <div className="notice warning" role="status"><span>Hardhat could not estimate the fee. Try again before confirming.</span><button type="button" className="text-btn" onClick={()=>{setFee(undefined);setReviewed(false);setQuoteVersion(value=>value+1);}}>Retry estimate</button></div>}
      {approvalId && progress?.transactionId===approvalId && <Progress event={progress}/>}
      <label className="transfer-review-check"><input type="checkbox" checked={reviewed} disabled={Boolean(approvalId)||(!demo&&!fee)} onChange={event=>setReviewed(event.target.checked)}/><span>{approvalStep?'I checked the vault address, allowance, and approval fee.':'I checked the address, network, amount, and network fee.'}</span></label>
      <div className="dialog-actions"><button className="btn secondary" onClick={closeReview}>Back</button>
        <button className="btn primary" disabled={!reviewed||unavailable||Boolean(approvalId)||(!demo&&!fee)} onClick={()=>void confirmAction()}>{approvalStep?'Approve '+amount+' PC for the vault':send?'Send Portal Credits':(confirm.type==='Deposit'?'Deposit ':'Withdraw ')+amount+' PC'}</button></div>
    </div></Modal>}
  </>;
}

