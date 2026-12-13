import { useEffect, useState } from 'react';
import { formatEther, parseEther } from 'ethers';
import { useBackend, type LocalProof } from './backend';
import { EventReplay } from './NetworkLab';
import { same, type Activity } from './domain';
import { Clip, Modal } from './ui';

export function TransferReceipt({ item, demo, close, openRelated, follow }: { item: Activity; demo: boolean; close: () => void; openRelated?: () => void; follow?:(id:string)=>void }) {
  const backend = useBackend();
  const [chain, setChain] = useState<LocalProof | null>(item.proof ?? null);
  useEffect(() => {
    if (demo || !item.hash || item.proof) return;
    let active = true;
    void backend.receipt(item.hash).then(receipt => {
      if (active) setChain(receipt);
    }).catch(() => { if (active) setChain(null); });
    return () => {active = false;};
  }, [demo, item.hash, item.status, item.proof]);

  const amount = formatEther(item.amount);
  const moved = item.status === 'Confirmed' && !same(item.from, item.to);
  const fromBalance = item.type === 'Withdrawal' || item.type === 'Internal transfer' ? 'vault' : 'wallet';
  const toBalance = item.type === 'Deposit' || item.type === 'Internal transfer' ? 'vault' : 'wallet';
  const approvalMatches = item.approval && same(item.approval.to, item.to) &&
    parseEther(item.approval.amount) === item.amount && item.approval.type === item.type;
  return <Modal title={item.type==='Deposit'?'Deposit receipt':item.type==='Withdrawal'?'Withdrawal receipt':'Transfer receipt'} close={close}>
    <div className="docs">
      {item.label && <h3>{item.label}</h3>}
      <div className="receipt-comparison">
        <section>
          <h3>Reviewed details</h3>
          {item.approval ? <dl className="receipt-details">
            <div><dt>Recipient</dt><dd className="mono">{item.approval.to}</dd></div>
            <div><dt>Amount</dt><dd>{item.approval.amount} PC</dd></div>
            <div><dt>Type</dt><dd>{item.approval.type}</dd></div>
          </dl> : <p>{demo && item.invoiceId ? 'The Research Lab sent this payment to your wallet.' : 'The ledger details are shown alongside this entry.'}</p>}
        </section>
        <section>
          <h3>{item.status === 'Confirmed' ? 'Confirmed in ledger' : 'Recorded attempt'}</h3>
          <dl className="receipt-details">
            <div><dt>Recipient</dt><dd className="mono">{item.to}</dd></div>
            <div><dt>Amount</dt><dd>{amount} PC</dd></div>
            <div><dt>Type</dt><dd>{item.type}</dd></div>
          </dl>
        </section>
      </div>
      {item.status === 'Confirmed' && item.approval && <p role="status">{approvalMatches ? 'The receipt matches the reviewed recipient, amount, and operation.' : 'The receipt differs from the recorded review.'}</p>}
      <dl className="receipt-details">
        <div><dt>Status</dt><dd>{item.status}</dd></div>
        <div><dt>Network</dt><dd>{demo ? 'Simulated network · 71337' : 'Local Hardhat · 31337'}</dd></div>
        <div><dt>Network fee</dt><dd>{demo ? 'None in simulation' : chain ? formatEther(chain.feeWei) + ' test ETH' : 'Unavailable'}</dd></div>
        {chain && <div><dt>Block</dt><dd>{chain.block}</dd></div>}
        {item.contractEvent && <div><dt>Contract event</dt><dd>{item.contractEvent.name} · Log {item.contractEvent.logIndex}</dd></div>}
        {item.hash && <div><dt>{demo ? 'Demo reference' : 'Transaction hash'}</dt><dd><Clip value={item.hash}/></dd></div>}
        {item.relatedHash && <div><dt>Original payment</dt><dd>{openRelated ? <button type="button" className="text-btn" onClick={openRelated}>View original payment receipt</button> : <Clip value={item.relatedHash}/>}</dd></div>}
        {item.status === 'Confirmed' && <>
          <div><dt>Source {fromBalance}</dt><dd>{moved ? '−' + amount : '0'} PC{item.sourceBalance !== undefined && ' · ' + formatEther(item.sourceBalance) + ' PC remaining'}</dd></div>
          <div><dt>Destination {toBalance}</dt><dd>{moved ? '+' + amount : '0'} PC{item.destinationBalance !== undefined && ' · ' + formatEther(item.destinationBalance) + ' PC balance'}</dd></div>
        </>}
      </dl>
      {!item.id.startsWith('seed-') && <EventReplay transactionId={item.id}/>}
      {follow && !item.id.startsWith('seed-') && <button className="btn secondary" onClick={()=>follow(item.id)}>Follow in Nexus</button>}
    </div>
  </Modal>;
}

