import { UNIT, type Activity } from './domain';

export type Training = {
  safety?: number; outpost?: number; relay?: number; invoice?: 'open'|'partial'|'partial-verified'|'paid'|'closed';
  invoiceClosed?: number; approval?: number; record?: number; overpayment?: string; refund?: number;
  explorer?: number; scholar?: number;
};

export type Demo = {
  version: number; training: Training; xp: number; wallet: bigint; deposited: bigint;
  peerWallet: Record<string,bigint>; peerVault: Record<string,bigint>; history: Activity[];
  created: number; starter: number;
};

export const OUTPOST_BUDGET = 80n * UNIT;
export const OUTPOST_COST = 25n * UNIT;
export const LAB_INVOICE_TOTAL = 40n * UNIT;
export const labPayments = (demo:Demo) => demo.history.filter(item=>item.invoiceId==='research-field-notes').reverse();

