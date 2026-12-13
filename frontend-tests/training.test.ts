import test from 'node:test';
import assert from 'node:assert/strict';
import { completeOutpost, demoTransaction, freshDemo, loadDemo, OUTPOST_COST, saveDemo, trainingXp } from './legacy-demo';
import { ashenAddress, outpostAddress, runeAddress, trainingRank, UNIT } from '../src/domain';

test('training XP and demo rank follow completed objectives rather than ledger entries', () => {
  const demo = freshDemo();
  assert.equal(trainingXp(demo.training), 0);
  assert.equal(trainingRank(0).name, 'Rookie Trainer');
  assert.equal(trainingRank(25).name, 'Transfer Apprentice');
  const completed = completeOutpost({...demo, training:{safety:1}}, 'Wallet transfer', 'outpost-test');
  assert.equal(trainingXp(completed.training), 75);
  assert.equal(trainingRank(trainingXp(completed.training)).name, 'Field Trainer');
});

test('outpost payment records one confirmed receipt, keeps the selected source, and completes once', () => {
  const demo = freshDemo();
  const paid = completeOutpost(demo, 'Internal transfer', 'outpost-test');
  assert.equal(paid.wallet, demo.wallet);
  assert.equal(paid.deposited, demo.deposited - OUTPOST_COST);
  assert.equal(paid.peerVault[outpostAddress], OUTPOST_COST);
  assert.equal(paid.history[0].status, 'Confirmed');
  assert.equal(paid.history[0].destinationBalance, OUTPOST_COST);
  assert.equal(paid.history[0].sourceBalance, paid.deposited);
  assert.equal(paid.history[0].approval?.to, outpostAddress);
  assert.equal(paid.history[0].hash, 'demo-outpost-test');
  assert.equal(completeOutpost(paid, 'Internal transfer'), paid);
  assert.throws(() => completeOutpost({...demo, wallet:0n}, 'Wallet transfer'), /cannot cover/);
});

test('legacy demo saves retain existing credits and seed trainer deposits only once', () => {
  const { version, training, ...legacy } = freshDemo();
  legacy.peerVault = { [runeAddress]: 25n * UNIT };
  let storage = JSON.stringify(legacy, (_, value) => typeof value === 'bigint' ? 'pkc:' + (value / UNIT) : value);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => storage, setItem: (_key: string, value: string) => {storage = value;} }
  });
  try {
    const demo = loadDemo();
    assert.equal(demo.peerVault[runeAddress], 210n * UNIT);
    assert.equal(demo.peerVault[ashenAddress], 1140n * UNIT);
    assert.equal(demo.wallet, legacy.wallet);
    const next = demoTransaction(demo, 'Internal transfer', 25n * UNIT, runeAddress, 'Supplies');
    assert.equal(next.peerVault[runeAddress], 235n * UNIT);
    assert.equal(next.history[0].destinationBalance, 235n * UNIT);
    saveDemo(next);
    const reopened = loadDemo();
    assert.equal(reopened.peerVault[runeAddress], 235n * UNIT);
    assert.equal(reopened.history[0].destinationBalance, 235n * UNIT);
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

