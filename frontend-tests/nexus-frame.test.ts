import assert from 'node:assert/strict';
import test from 'node:test';
import type { NetworkEvent } from '../src/backend';
import { projectFrame } from '../src/nexus/frame';

const topology={gateway:['north','south'],north:['east'],south:['east'],east:[]};

function event(seq:number,type:string,payload:NetworkEvent['payload']={},stage:NetworkEvent['stage']=null,origin:NetworkEvent['origin']='simulation'):NetworkEvent {
  return {seq,type,payload,stage,origin,time:seq,transactionId:'example',hash:null,sandbox:true,explanation:''};
}

test('idle geometry uses the server graph and creates no receipts or blocks',()=>{
  const frame=projectFrame({gateway:['east'],east:[]},[]);
  assert.deepEqual(frame.connections.filter(link=>link.kind==='relay').map(link=>link.id),['wallet>gateway','gateway>east']);
  assert.equal(frame.receipts,0);
  assert.equal(frame.nodes.some(node=>node.id==='north'||node.kind==='block'),false);
  assert.equal(frame.signal,'idle');
});

test('the currently visible event prefix controls admissions and relay highlights',()=>{
  const validation=event(1,'transaction.validated',{},'validated');
  const pool=event(2,'transaction.pooled',{mempoolSize:1},'pooled');
  const receipt=event(3,'peer.received',{from:'wallet',node:'gateway'});
  const pending=projectFrame(topology,[validation,pool]);
  const relayed=projectFrame(topology,[validation,pool,receipt]);
  assert.equal(pending.signal,'pending');
  assert.equal(pending.wave,validation);
  assert.equal(pending.receipts,0);
  assert.equal(relayed.nodes.find(node=>node.id==='gateway')?.state,'Receipt recorded');
  assert.equal(relayed.connections.find(link=>link.id==='wallet>gateway')?.received,receipt);
  assert.equal(relayed.connections.find(link=>link.id==='gateway>north')?.received,undefined);
});

test('a no-quorum replay keeps offline endpoints and has no block wave',()=>{
  const offline=event(1,'peer.offline',{node:'north'});
  const drop=event(2,'transaction.dropped',{},'dropped');
  const frame=projectFrame(topology,[offline,drop]);
  assert.equal(frame.nodes.find(node=>node.id==='north')?.signal,'offline');
  assert.equal(frame.connections.find(link=>link.id==='north>east')?.signal,'offline');
  assert.equal(frame.signal,'failed');
  assert.equal(frame.wave,drop);
  assert.equal(frame.block,undefined);
});

test('fork candidates are separate and only the matching candidate reflects inclusion',()=>{
  const accepted={hash:'0xlead',height:2}, competing={hash:'0xrival',height:2};
  const fork=event(1,'consensus.branches',{accepted,competing});
  const formed=event(3,'block.formed',{block:accepted});
  const before=projectFrame(topology,[fork,event(2,'consensus.vote',{node:'north',required:3})]);
  const after=projectFrame(topology,[fork,formed,event(4,'transaction.confirmed',{},'confirmed')]);
  assert.deepEqual(before.nodes.filter(node=>node.kind==='block').map(node=>node.state),['Awaiting inclusion','Awaiting inclusion']);
  assert.deepEqual(after.nodes.filter(node=>node.kind==='block').map(node=>[node.hash,node.state]),[[accepted.hash,'Block formed'],[competing.hash,'Not included']]);
  assert.equal(before.votes,1);
  assert.equal(after.wave,formed);
});

test('Hardhat uses account, contract and receipt without simulated relay nodes',()=>{
  const submission=event(1,'transaction.submitted',{},'submitted','local_evm');
  const inclusion=event(2,'transaction.included',{},'included','local_evm');
  const frame=projectFrame(topology,[submission,inclusion]);
  assert.equal(frame.origin,'local_evm');
  assert.deepEqual(frame.nodes.map(node=>node.id),['account','contract','receipt']);
  assert.equal(frame.connections[0].received,submission);
  assert.equal(frame.connections[1].received,inclusion);
  assert.equal(frame.receipts,0);
});
