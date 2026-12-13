import test from 'node:test';
import assert from 'node:assert/strict';
import { ZeroAddress, parseEther } from 'ethers';
import { connect, requireLocalNetwork } from './legacy-chain';
import { demoTransaction, freshDemo } from './legacy-demo';
import { demoAddress, demoBank, demoPeer, earnedBadges, errorMessage, progression, rankOf, validate } from '../src/domain';

const amount = parseEther('100');
test('local session rejects a missing wallet before making wallet or chain requests', async () => {
  Object.assign(globalThis, { window: {location:{hostname:'127.0.0.1'}} });
  await assert.rejects(connect('wallet'), /No browser wallet detected/);
});
test('hosted frontend refuses any local connection', async () => {
  Object.assign(globalThis, { window: {location:{hostname:'example.test'}} });
  await assert.rejects(connect('training'), /loopback URL/);
});
test('wallet connection surfaces an incorrect chain without reading local config', async () => {
  const methods: string[] = [];
  Object.assign(globalThis, { window: {location:{hostname:'localhost'}, ethereum:{request: async ({method}: {method: string}) => {
    methods.push(method);
    return method === 'eth_chainId' ? '0x1' : [demoAddress];
  }}} });
  await assert.rejects(connect('wallet'), /Network mismatch/);
  assert.deepEqual(methods, ['eth_chainId']);
  assert.doesNotThrow(() => requireLocalNetwork('0x7a69'));
});
test('declined wallet connection and reverted sends give distinct messages', async () => {
  const rejected = {code:4001};
  Object.assign(globalThis, { window: {location:{hostname:'localhost'}, ethereum:{request: async ({method}: {method: string}) => {
    if (method === 'eth_chainId') return '0x7a69';
    throw rejected;
  }}} });
  await assert.rejects(connect('wallet'), (error: unknown) => error === rejected);
  assert.match(errorMessage(rejected), /declined/);
  assert.match(errorMessage({code:'ACTION_REJECTED'}), /declined/);
  assert.match(errorMessage({code:'CALL_EXCEPTION'}), /contract rejected/);
});
test('amounts use exact decimals and recipients are checked', () => {
  assert.equal(validate('Deposit', '.001', '', demoAddress, amount, demoBank).amount, parseEther('.001'));
  for (const raw of ['0', '-1', '1e2', '101', '.0000000000000000001']) assert.throws(() => validate('Deposit', raw, '', demoAddress, amount, demoBank));
  for (const target of [ZeroAddress, demoBank, 'bob', demoAddress]) assert.throws(() => validate('Internal transfer', '1', target, demoAddress, amount, demoBank));
  assert.equal(validate('Wallet transfer', '1', demoPeer, demoAddress, amount, demoBank).to, demoPeer);
  assert.throws(() => validate('Deposit', '1', '', '', amount, demoBank), /Connect/);
});
test('demo accounting conserves wallet and vault totals and updates progression', () => {
  const start = freshDemo();
  const deposit = demoTransaction(start, 'Deposit', amount, demoBank);
  const elite = demoTransaction(deposit, 'Deposit', amount, demoBank);
  assert.equal(rankOf(elite.deposited), 2);
  const transfer = demoTransaction(elite, 'Internal transfer', amount, demoPeer);
  assert.equal(transfer.peerVault[demoPeer], start.peerVault[demoPeer] + amount);
  assert.equal(transfer.deposited, start.deposited + amount);
  const withdrawn = demoTransaction(transfer, 'Withdrawal', amount, demoAddress);
  assert.equal(withdrawn.wallet + withdrawn.deposited + withdrawn.peerVault[demoPeer], start.wallet + start.deposited + start.peerVault[demoPeer]);
  assert.equal(rankOf(withdrawn.deposited), 1);
  assert.ok(earnedBadges(withdrawn.history, demoAddress, withdrawn.deposited, {})[5]);
  assert.equal(progression(withdrawn.history, demoAddress, withdrawn.deposited).at(-1)?.power, 1750);
});

