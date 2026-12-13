import { ZeroAddress, formatEther, getAddress, parseEther } from 'ethers';

export const UNIT = 10n ** 18n;
export const thresholds = [0, 100, 500, 1000, 5000, 10000];
export const ranks = ['Lab Intern', 'Field Operator', 'Senior Analyst', 'Protocol Engineer', 'Principal Engineer', 'Research Director'];
export const demoAddress = '0x0000000000000000000000000000000000001001';
export const demoPeer = '0x0000000000000000000000000000000000001002';
export const demoBank = '0x0000000000000000000000000000000000001003';
export const runeAddress = '0x0000000000000000000000000000000000001004';
export const ashenAddress = '0x0000000000000000000000000000000000001005';
export const outpostAddress = '0x0000000000000000000000000000000000001007';
export const demoDestinations = [
  { name: 'Operations Center', address: demoPeer, purpose: 'Contribute practice PC for first-aid supplies.' },
  { name: 'Fabrication Supply Desk', address: runeAddress, purpose: 'Pay for replacement training equipment.' },
  { name: 'Research Lab', address: ashenAddress, purpose: 'Support a survey of neighboring dimensions.' },
  { name: 'Dimensional Relief Station', address: '0x0000000000000000000000000000000000001006', purpose: 'Help restock food and shelter supplies.' },
  { name: 'Relay Outpost', address: outpostAddress, purpose: 'Cover the cost of replacing survey beacons.' },
  { name: 'Expedition Depot', address: '0x0000000000000000000000000000000000001008', purpose: 'Pay for a shipment of maps and field gear.' }
];
export const trainingRanks = [
  { name: 'Rookie Trainer', xp: 0 },
  { name: 'Transfer Apprentice', xp: 25 },
  { name: 'Field Trainer', xp: 75 },
  { name: 'Network Guide', xp: 100 },
  { name: 'Ledger Steward', xp: 150 },
  { name: 'Vault Guide', xp: 200 },
  { name: 'Network Mentor', xp: 250 }
];
export const trainingRank = (xp: number) => trainingRanks.filter(rank => xp >= rank.xp).at(-1) ?? trainingRanks[0];
export type Operation = 'Deposit' | 'Withdrawal' | 'Wallet transfer' | 'Internal transfer';
export type Approval = { to: string; amount: string; type: Operation };
export type Activity = { hash: string; id: string; type: Operation; amount: bigint; from: string; to: string; time: number; status: 'Confirmed' | 'Pending' | 'Rejected' | 'Failed'; label?: string; approval?: Approval; sourceBalance?: bigint; destinationBalance?: bigint; invoiceId?: string; relatedHash?: string; origin?: 'simulation'|'local_evm'; proof?: import('./backend').LocalProof; contractEvent?: { name: string; address: string; logIndex: number } };
export type Snapshot = { wallet: bigint; deposited: bigint; total: bigint; reserves: bigint; allowance: bigint; supply: bigint; block: number; solvent: boolean };
export const zero: Snapshot = { wallet: 0n, deposited: 0n, total: 0n, reserves: 0n, allowance: 0n, supply: 0n, block: 0, solvent: true };
export const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const short = (value: string) => value.length > 14 ? value.slice(0, 6) + '…' + value.slice(-4) : value || '—';
export const number = (value: bigint) => Number(formatEther(value));
export function format(value: bigint) {
  const [whole, fraction] = formatEther(value).split('.');
  const decimals = fraction.replace(/0+$/, '');
  const shown = decimals.slice(0, 4);
  const integer = BigInt(whole).toLocaleString('en-US');
  if (decimals.length <= 4) return integer + (shown ? '.' + shown : '');
  return value < 10n ** 14n ? '<0.0001' : integer + '.' + shown + '…';
}
export const date = (time: number) => time ? new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
export const rankOf = (deposit: bigint) => thresholds.reduce((rank, value, index) => deposit >= BigInt(value) * UNIT ? index : rank, 0);
export const involves = (item: Activity, address: string) => same(item.from, address) || same(item.to, address);

export function validate(type: Operation, raw: string, recipient: string, actor: string, balance: bigint, bank: string) {
  if (!actor) throw Error('Connect a operator account first.');
  if (!/^(?:\d+(?:\.\d{0,18})?|\.\d{1,18})$/.test(raw.trim()) || raw.trim().length > 30) throw Error('Enter a PC amount with up to 18 decimal places.');
  const amount = parseEther(raw.trim());
  if (amount <= 0n) throw Error('Enter an amount greater than zero.');
  if (amount > balance) throw Error('This amount exceeds your available balance.');
  if (type === 'Deposit') return { amount, to: bank };
  if (type === 'Withdrawal') return { amount, to: actor };
  let to: string;
  try { to = getAddress(recipient.trim()); } catch { throw Error('Enter a valid 0x wallet address.'); }
  if (same(to, ZeroAddress) || same(to, bank)) throw Error('Choose a trainer wallet as the recipient.');
  if (type === 'Internal transfer' && same(to, actor)) throw Error('Choose a different trainer for an internal transfer.');
  return { amount, to };
}

export function errorMessage(error: unknown) {
  const issue = error as { code?: string | number; shortMessage?: string; message?: string };
  if (issue.code === 'ACTION_REJECTED' || issue.code === 4001) return 'Request declined in the wallet.';
  if (issue.code === 'CALL_EXCEPTION') return 'The contract rejected the transaction. Check your balance and allowance.';
  return issue.shortMessage || issue.message || 'Something went wrong. Try again.';
}

export function progression(items: Activity[], address: string, current: bigint) {
  let balance = current;
  const points = [{ label: 'Now', power: number(balance * 5n) }];
  for (const item of items.filter(item => item.status === 'Confirmed' && item.type !== 'Wallet transfer').slice(0, 12)) {
    points.unshift({ label: date(item.time), power: number(balance * 5n) });
    if (item.type === 'Deposit' || (item.type === 'Internal transfer' && same(item.to, address))) balance -= item.amount;
    else balance += item.amount;
  }
  points.unshift({ label: 'Start', power: number(balance * 5n) });
  return points;
}

export const badges = [
  { title: 'First Deposit', detail: 'Deposit Portal Credits into the vault.', color: '#4ade80' },
  { title: 'First Withdrawal', detail: 'Withdraw Portal Credits from the vault.', color: '#3b82f6' },
  { title: 'First Transfer', detail: 'Send Portal Credits to another trainer.', color: '#ffcb05' },
  { title: 'Blockchain Explorer', detail: 'Visit the Blockchain Explorer.', color: '#3bc6da' },
  { title: 'Smart Contract Scholar', detail: 'Read how the token and vault communicate.', color: '#b392ff' },
  { title: 'Senior Analyst', detail: 'Reach a 500 PC deposit balance.', color: '#f58859' },
  { title: 'Principal Engineer', detail: 'Reach a 5,000 PC deposit balance.', color: '#ee6060' },
  { title: 'Research Director', detail: 'Reach a 10,000 PC deposit balance.', color: '#ffcb05' }
];
export const trainingBadges = [
  ...badges.slice(0, 6),
  { title: 'Transfer Safety', detail: 'Complete all five checks in Spot the mistake.', color: '#78d4f3' },
  { title: 'Outpost Supplier', detail: 'Verify the invoice and complete the Relay Outpost mission.', color: '#ffd467' },
  { title: 'Signal Tracer', detail: 'Trace a payment through the Relay Station network lesson.', color: '#77adf8' },
  { title: 'Invoice Reconciler', detail: 'Match both Research Lab payments to the correct invoice.', color: '#7ddeaa' },
  { title: 'Refund Recorded', detail: 'Return the extra Research Lab payment and keep both receipts.', color: '#ffd467' },
  { title: 'Permission Check', detail: 'Review and revoke the sample Vault allowance.', color: '#78d4f3' },
  { title: 'Ledger Verified', detail: 'Match a receipt to the correct network record.', color: '#7ddeaa' }
];

export function earnedBadges(items: Activity[], address: string, deposit: bigint, visited: Record<string, number>) {
  const confirmed = items.filter(item => item.status === 'Confirmed');
  const oldestFirst = [...confirmed].reverse();
  const first = (test: (item: Activity) => boolean) => oldestFirst.find(test)?.time;
  const earliest = [undefined, undefined, undefined] as (number | undefined)[];
  let balance = deposit;
  for (const item of confirmed) {
    if (item.type === 'Wallet transfer') continue;
    [500, 5000, 10000].forEach((target, index) => {
      if (balance >= BigInt(target) * UNIT) earliest[index] = item.time;
    });
    if (item.type === 'Deposit' || (item.type === 'Internal transfer' && same(item.to, address))) balance -= item.amount;
    else balance += item.amount;
  }
  return [
    first(item => item.type === 'Deposit'),
    first(item => item.type === 'Withdrawal'),
    first(item => item.type.endsWith('transfer') && same(item.from, address) && !same(item.to, address)),
    visited.explorer, visited.scholar, ...earliest
  ];
}

