import { formatEther, parseEther } from 'ethers';
import { ashenAddress, demoAddress, demoBank, demoPeer, outpostAddress, runeAddress, same, UNIT, type Activity, type Operation } from '../src/domain';

type InvoiceStage = 'open' | 'partial' | 'partial-verified' | 'paid' | 'closed';
export type InvoiceAction = 'request' | 'collect' | 'reconcile';
export type RefundAction = 'receive' | 'return';
export type PracticeChapter = 'relay' | 'approval' | 'record';
export type Training = Partial<Record<PracticeChapter, number>> & {
  safety?: number; outpost?: number; invoice?: InvoiceStage; invoiceClosed?: number; overpayment?: string; refund?: number; explorer?: number; scholar?: number;
};
export type Demo = { version: 4; training: Training; wallet: bigint; deposited: bigint; peerWallet: Record<string, bigint>; peerVault: Record<string, bigint>; history: Activity[]; created: number; starter: number };
export const OUTPOST_BUDGET = 80n * UNIT;
export const OUTPOST_COST = 25n * UNIT;
export const OUTPOST_LABEL = 'Ranger Outpost supplies';
export const LAB_INVOICE_TOTAL = 40n * UNIT;
export const LAB_OVERPAYMENT = 5n * UNIT;
const firstInstallment = 30n * UNIT;
const labInvoiceId = 'research-field-notes';
export const trainingXp = (training: Training) =>
  (training.safety ? 25 : 0) + (training.outpost ? 50 : 0) + (training.relay ? 25 : 0) + (training.invoiceClosed ? 50 : 0) +
  (training.refund ? 50 : 0) + (training.approval ? 25 : 0) + (training.record ? 25 : 0);
const peerDeposits = { [runeAddress]: 185n * UNIT, [ashenAddress]: 1140n * UNIT };
const key = 'pokebank-demo-v1';
const sample = (type: Operation, amount: bigint, from: string, to: string, time: number, id: string): Activity =>
  ({ id, hash: 'demo-' + id, type, amount, from, to, time, status: 'Confirmed' });
export function freshDemo(): Demo {
  const now = Date.now();
  return {
    version: 4, training: {}, wallet: 1250n * UNIT, deposited: 350n * UNIT, peerWallet: { [demoPeer]: 600n * UNIT, [ashenAddress]: LAB_INVOICE_TOTAL + LAB_OVERPAYMENT }, peerVault: { [demoPeer]: 620n * UNIT, ...peerDeposits }, created: now - 6 * 86400000, starter: -1,
    history: [
      sample('Wallet transfer', 50n * UNIT, demoAddress, demoPeer, now - 3600000, '003'),
      sample('Deposit', 100n * UNIT, demoAddress, demoBank, now - 86400000, '002'),
      sample('Deposit', 250n * UNIT, demoAddress, demoBank, now - 4 * 86400000, '001')
    ]
  };
}
export function loadDemo(): Demo {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return freshDemo();
    const saved = JSON.parse(raw, (_, value) => typeof value === 'string' && value.startsWith('pkc:') ? parseEther(value.slice(4)) : value);
    if (saved.version === 4) return saved;
    const peerVault = { ...saved.peerVault };
    if (saved.version !== 2 && saved.version !== 3) {
      for (const [address, amount] of Object.entries(peerDeposits)) peerVault[address] = (peerVault[address] ?? 0n) + amount;
    }
    const additionalReserve = LAB_OVERPAYMENT + (saved.version === 3 ? 0n : LAB_INVOICE_TOTAL);
    const peerWallet = { ...saved.peerWallet, [ashenAddress]: (saved.peerWallet?.[ashenAddress] ?? 0n) + additionalReserve };
    return { ...saved, version: 4, training: saved.training ?? {}, peerVault, peerWallet };
  } catch { return freshDemo(); }
}
export function saveDemo(demo: Demo) {
  try { localStorage.setItem(key, JSON.stringify(demo, (_, value) => typeof value === 'bigint' ? 'pkc:' + formatEther(value) : value)); } catch { /* storage can be disabled */ }
}
export function demoTransaction(demo: Demo, type: Operation, amount: bigint, to: string, label?: string, id: string = crypto.randomUUID()): Demo {
  const activity = { ...sample(type, amount, type === 'Withdrawal' ? demoBank : demoAddress, to, Date.now(), id), label };
  const receiver = to.toLowerCase();
  const next = { ...demo, history: [activity, ...demo.history] };
  switch (type) {
    case 'Deposit': return { ...next, wallet: next.wallet - amount, deposited: next.deposited + amount };
    case 'Withdrawal': return { ...next, wallet: next.wallet + amount, deposited: next.deposited - amount };
    case 'Wallet transfer':
      Object.assign(activity, { approval: { type, to, amount: formatEther(amount) }, sourceBalance: same(to, demoAddress) ? demo.wallet : demo.wallet - amount, destinationBalance: same(to, demoAddress) ? demo.wallet : (demo.peerWallet[receiver] ?? 0n) + amount });
      if (same(to, demoAddress)) return next;
      return { ...next, wallet: next.wallet - amount, peerWallet: { ...next.peerWallet, [receiver]: (next.peerWallet[receiver] || 0n) + amount } };
    case 'Internal transfer':
      Object.assign(activity, { approval: { type, to, amount: formatEther(amount) }, sourceBalance: demo.deposited - amount, destinationBalance: (demo.peerVault[receiver] ?? 0n) + amount });
      return { ...next, deposited: next.deposited - amount, peerVault: { ...next.peerVault, [receiver]: (next.peerVault[receiver] || 0n) + amount } };
  }
}

export function completeOutpost(demo: Demo, type: 'Wallet transfer' | 'Internal transfer', id?: string): Demo {
  if (demo.training.outpost) return demo;
  const available = type === 'Wallet transfer' ? demo.wallet : demo.deposited;
  if (available < OUTPOST_COST) throw Error('The selected balance cannot cover the invoice.');
  const next = demoTransaction(demo, type, OUTPOST_COST, outpostAddress, OUTPOST_LABEL, id);
  return { ...next, training: { ...demo.training, outpost: next.history[0].time } };
}

export function labPayments(demo: Demo) {
  return demo.history.filter(item => item.invoiceId === labInvoiceId).reverse();
}

export function updateLabInvoice(demo: Demo, action: InvoiceAction, id: string = crypto.randomUUID()): Demo {
  const stage = demo.training.invoice;
  const update = (invoice: InvoiceStage, invoiceClosed?: number): Demo =>
    ({ ...demo, training: { ...demo.training, invoice, invoiceClosed } });

  if (action === 'request' && stage === undefined) return update('open');
  if (action === 'reconcile' && stage === 'partial') return update('partial-verified');
  if (action === 'reconcile' && stage === 'paid' && labPayments(demo).reduce((sum, item) => sum + item.amount, 0n) === LAB_INVOICE_TOTAL) {
    return update('closed', Date.now());
  }
  if (action !== 'collect' || (stage !== 'open' && stage !== 'partial-verified')) return demo;

  const first = stage === 'open';
  const amount = first ? firstInstallment : LAB_INVOICE_TOTAL - firstInstallment;
  const labBalance = demo.peerWallet[ashenAddress] ?? 0n;
  if (labBalance < amount) return demo;
  const wallet = demo.wallet + amount;
  const sourceBalance = labBalance - amount;
  const activity: Activity = {
    ...sample('Wallet transfer', amount, ashenAddress, demoAddress, Date.now(), id),
    invoiceId: labInvoiceId, sourceBalance, destinationBalance: wallet,
    label: first ? 'Research Lab invoice · first payment' : 'Research Lab invoice · final payment'
  };
  return {
    ...update(first ? 'partial' : 'paid'), wallet, peerWallet: { ...demo.peerWallet, [ashenAddress]: sourceBalance },
    history: [activity, ...demo.history]
  };
}

export function updateLabRefund(demo: Demo, action: RefundAction, id: string = crypto.randomUUID()): Demo {
  if (demo.training.invoice !== 'closed' || demo.training.refund) return demo;
  const payment = demo.training.overpayment;
  if (action === 'receive' && !payment) {
    const available = demo.peerWallet[ashenAddress] ?? 0n;
    if (available < LAB_OVERPAYMENT) return demo;
    const wallet = demo.wallet + LAB_OVERPAYMENT;
    const sourceBalance = available - LAB_OVERPAYMENT;
    const activity: Activity = {
      ...sample('Wallet transfer', LAB_OVERPAYMENT, ashenAddress, demoAddress, Date.now(), id),
      label: 'Research Lab overpayment', sourceBalance, destinationBalance: wallet
    };
    return { ...demo, wallet, peerWallet: { ...demo.peerWallet, [ashenAddress]: sourceBalance },
      history: [activity, ...demo.history], training: { ...demo.training, overpayment: activity.hash } };
  }
  if (action === 'return' && payment && demo.wallet >= LAB_OVERPAYMENT) {
    const next = demoTransaction(demo, 'Wallet transfer', LAB_OVERPAYMENT, ashenAddress, 'Research Lab refund', id);
    const [receipt, ...history] = next.history;
    return { ...next, history: [{ ...receipt, relatedHash: payment }, ...history],
      training: { ...demo.training, refund: receipt.time } };
  }
  return demo;
}

