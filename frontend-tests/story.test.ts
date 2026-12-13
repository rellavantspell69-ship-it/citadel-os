import test from 'node:test';
import assert from 'node:assert/strict';
import { freshDemo, LAB_INVOICE_TOTAL, LAB_OVERPAYMENT, labPayments, loadDemo, saveDemo, trainingXp, updateLabInvoice, updateLabRefund } from './legacy-demo';
import { ashenAddress, demoAddress, UNIT } from '../src/domain';

test('Research Lab invoice records two payments and closes only after both arrive', () => {
  const demo = freshDemo();
  assert.equal(updateLabInvoice(demo, 'collect', 'early'), demo);
  const open = updateLabInvoice(demo, 'request', 'request');
  assert.equal(open.wallet, demo.wallet);
  const partial = updateLabInvoice(open, 'collect', 'lab-first');
  assert.equal(partial.wallet, demo.wallet + 30n * UNIT);
  assert.equal(partial.peerWallet[ashenAddress], 15n * UNIT);
  assert.equal(updateLabInvoice(partial, 'collect', 'double'), partial);
  assert.equal(trainingXp(partial.training), 0);
  const checked = updateLabInvoice(partial, 'reconcile', 'check');
  assert.equal(checked.training.invoice, 'partial-verified');
  const paid = updateLabInvoice(checked, 'collect', 'lab-final');
  assert.deepEqual(labPayments(paid).map(item => item.amount), [30n * UNIT, 10n * UNIT]);
  assert.equal(paid.wallet, demo.wallet + LAB_INVOICE_TOTAL);
  assert.equal(paid.peerWallet[ashenAddress], LAB_OVERPAYMENT);
  assert.equal(paid.history[0].to, demoAddress);
  assert.equal(trainingXp(paid.training), 0);
  const closed = updateLabInvoice(paid, 'reconcile', 'close');
  assert.equal(closed.training.invoice, 'closed');
  assert.equal(trainingXp(closed.training), 50);
  assert.equal(updateLabInvoice(closed, 'collect', 'replay'), closed);
  assert.equal(updateLabInvoice(closed, 'request', 'replay'), closed);
});

test('existing story saves retain progress and receive the lab reserve only once', () => {
  const old = {...freshDemo(), version:2, training:{outpost:100}, peerWallet:{[ashenAddress]:7n * UNIT}};
  let storage = JSON.stringify(old, (_, value) => typeof value === 'bigint' ? 'pkc:' + (value / UNIT) : value);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value:{getItem:()=>storage, setItem:(_key: string,value: string)=>{storage=value;}}
  });
  try {
    const migrated = loadDemo();
    assert.equal(migrated.training.outpost, 100);
    assert.equal(migrated.peerWallet[ashenAddress], 52n * UNIT);
    saveDemo(migrated);
    assert.equal(loadDemo().peerWallet[ashenAddress], 52n * UNIT);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('the refund links to a distinct overpayment without reopening the settled invoice', () => {
  const demo = freshDemo();
  assert.equal(updateLabRefund(demo, 'receive', 'early'), demo);
  const settled = {...demo, training:{invoice:'closed' as const,invoiceClosed:1}, peerWallet:{[ashenAddress]:LAB_OVERPAYMENT}};
  assert.equal(updateLabRefund(settled, 'return', 'early-refund'), settled);
  const received = updateLabRefund(settled, 'receive', 'extra');
  assert.equal(received.wallet, settled.wallet + LAB_OVERPAYMENT);
  assert.equal(updateLabRefund(received, 'receive', 'duplicate'), received);
  const refunded = updateLabRefund(received, 'return', 'refund');
  assert.equal(refunded.wallet, settled.wallet);
  assert.equal(refunded.peerWallet[ashenAddress], LAB_OVERPAYMENT);
  assert.equal(refunded.history[0].relatedHash, received.history[0].hash);
  assert.equal(refunded.history[1].hash, received.history[0].hash);
  assert.equal(refunded.training.invoice, 'closed');
  assert.equal(trainingXp(refunded.training), 100);
  assert.equal(updateLabRefund(refunded, 'return', 'duplicate'), refunded);
});

test('version 3 saves are seeded with only the new refund reserve', () => {
  const old = {...freshDemo(), version:3, training:{invoice:'closed',invoiceClosed:100}, peerWallet:{[ashenAddress]:0n}};
  let storage = JSON.stringify(old, (_, value) => typeof value === 'bigint' ? 'pkc:' + (value / UNIT) : value);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value:{getItem:()=>storage, setItem:(_key: string,value: string)=>{storage=value;}}
  });
  try {
    const migrated = loadDemo();
    assert.equal(migrated.training.invoice, 'closed');
    assert.equal(migrated.peerWallet[ashenAddress], LAB_OVERPAYMENT);
    saveDemo(migrated);
    assert.equal(loadDemo().peerWallet[ashenAddress], LAB_OVERPAYMENT);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

