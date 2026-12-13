import type { NetworkEvent } from '../backend';
import { stageNames } from '../backend';

export type NodeKind = 'wallet'|'gateway'|'peer'|'mempool'|'consensus'|'block'|'contract'|'receipt';
export type Signal = 'idle'|'pending'|'valid'|'failed'|'offline';
export type Point = [number,number,number];
export type Node = {
  id:string;
  label:string;
  kind:NodeKind;
  point:Point;
  plate:[number,number];
  role:string;
  description:string;
  signal:Signal;
  state:string;
  events:NetworkEvent[];
  hash?:string;
};
export type Connection = {
  id:string;
  from:string;
  to:string;
  kind:'relay'|'concept'|'proposal'|'execution';
  signal:'idle'|'received'|'offline';
  received?:NetworkEvent;
};
export type Frame = {
  origin:'simulation'|'local_evm';
  nodes:Node[];
  connections:Connection[];
  signal:Signal;
  stage?:NetworkEvent['stage'];
  receipts:number;
  votes:number;
  eventCount:number;
  current?:NetworkEvent;
  branches?:NetworkEvent;
  block?:NetworkEvent;
  wave?:NetworkEvent;
};

type Blueprint=Pick<Node,'id'|'label'|'kind'|'point'|'plate'|'description'>;
const base:Blueprint[]=[
  {id:'wallet',label:'Wallet',kind:'wallet',point:[-6,0,0],plate:[90,214],description:'The simulated wallet signs the reviewed transaction intent before relaying it.'},
  {id:'gateway',label:'Gateway',kind:'gateway',point:[-3,0,0],plate:[213,214],description:'The gateway is the first simulated peer to receive a valid intent from the wallet.'},
  {id:'north',label:'North',kind:'peer',point:[0,1.8,-1.6],plate:[362,126],description:'North can receive the intent from Gateway and relay it to East.'},
  {id:'south',label:'South',kind:'peer',point:[0,-1.6,1.5],plate:[360,309],description:'South provides a separate relay path from Gateway to East.'},
  {id:'east',label:'East',kind:'peer',point:[3,0,.15],plate:[529,214],description:'East accepts one copy of the intent and ignores duplicate hashes.'},
  {id:'mempool',label:'Mempool',kind:'mempool',point:[-3,2.5,.2],plate:[217,66],description:'The simulated mempool queues validated intents while peers propagate and vote.'},
  {id:'consensus',label:'Consensus',kind:'consensus',point:[3,2.2,-1.1],plate:[550,73],description:'Inclusion requires quorum. A vote and a formed block are different events.'},
];
const execution:Blueprint[]=[
  {id:'account',label:'Local account',kind:'wallet',point:[-4,0,0],plate:[166,185],description:'The disposable Hardhat account submits the reviewed local transaction.'},
  {id:'contract',label:'Smart contract',kind:'contract',point:[0,0,0],plate:[370,185],description:'The contract executes on the isolated local EVM. Its events and receipt come from Hardhat.'},
  {id:'receipt',label:'Receipt',kind:'receipt',point:[4,0,0],plate:[574,185],description:'The receipt records what the local EVM included. Inspect the journal for success, a revert, or an unverified result.'},
];
const roles:Record<NodeKind,string>={
  wallet:'Transaction signer',gateway:'Simulator ingress peer',peer:'Simulated relay peer',mempool:'Simulator admission queue',
  consensus:'Simulator voting chamber',block:'Simulated block candidate',contract:'Local EVM contract',receipt:'Local EVM execution record',
};
const failedStages=new Set(['rejected','dropped','reverted','unknown']);
const proposalPoints:[Point,Point]=[[6,2.5,-1.7],[5.25,1,.55]];
const proposalPlates:[[number,number],[number,number]]=[[685,55],[685,155]];

function hasHash(value:unknown):value is {hash:string;height?:number} {
  return typeof value==='object'&&value!==null&&'hash' in value&&typeof value.hash==='string';
}

export function projectFrame(graph:Record<string,string[]>|undefined, events:NetworkEvent[]):Frame {
  const origin=events.at(-1)?.origin??'simulation';
  const timeline=events.filter(event=>event.origin===origin);
  const current=timeline.at(-1);
  const stage=timeline.filter(event=>event.stage).at(-1)?.stage;
  const receipts=timeline.filter(event=>event.type==='peer.received');
  const votes=timeline.filter(event=>event.type==='consensus.vote');
  const branches=timeline.filter(event=>event.type==='consensus.branches').at(-1);
  const block=timeline.filter(event=>event.type==='block.formed').at(-1);
  const rejected=stage&&failedStages.has(stage);
  const wave=timeline.filter(event=>event.type==='block.formed'||event.stage==='validated'||(event.stage&&failedStages.has(event.stage))).at(-1);
  const signal:Signal=!stage?'idle':rejected?'failed':stage==='validated'||stage==='confirmed'?'valid':'pending';
  const offline=new Set(timeline.filter(event=>event.type==='peer.offline').map(event=>event.payload.node));
  const blueprints=origin==='local_evm'?execution:base.filter(node=>node.kind==='peer'||node.kind==='gateway'?graph&&node.id in graph:true);
  const nodes:Node[]=blueprints.map(blueprint=>{
    const {id,kind}=blueprint;
    let related:NetworkEvent[];
    if (kind==='gateway'||kind==='peer') related=timeline.filter(event=>event.payload.node===id||event.payload.from===id);
    else if (kind==='mempool') related=timeline.filter(event=>event.stage==='pooled');
    else if (kind==='consensus') related=timeline.filter(event=>event.type.startsWith('consensus.')||event===block);
    else if (kind==='wallet') related=timeline.filter(event=>event.stage==='created'||event.stage==='signed'||event.stage==='submitted'||event.payload.from===id);
    else related=timeline.filter(event=>event.stage==='included'||event.stage==='confirmed'||(event.stage&&failedStages.has(event.stage)));
    const peer=id==='gateway'||kind==='peer';
    const received=receipts.some(event=>event.payload.node===id);
    const recent=related.at(-1);
    const state=offline.has(id)?'Offline in this transaction':peer&&received?'Receipt recorded':recent?.stage?stageNames[recent.stage]:recent?.type??'No event recorded';
    const nodeSignal=offline.has(id)?'offline':peer&&received?'valid':kind==='mempool'&&stage==='pooled'?'pending':
      kind==='consensus'&&block?'valid':kind==='consensus'&&votes.length?'pending':
      origin==='local_evm'&&kind!=='wallet'&&rejected?'failed':kind==='receipt'&&stage==='confirmed'?'valid':'idle';
    return {...blueprint,role:roles[kind],state,signal:nodeSignal,events:related};
  });
  const connections:Connection[]=[];
  const add=(from:string,to:string,kind:Connection['kind'],received?:NetworkEvent)=>{
    if (nodes.some(node=>node.id===from)&&nodes.some(node=>node.id===to)) {
      connections.push({id:from+'>'+to,from,to,kind,received,signal:offline.has(from)||offline.has(to)?'offline':received?'received':'idle'});
    }
  };
  if (origin==='simulation') {
    const relayGraph:Record<string,string[]>=graph?{wallet:['gateway'],...graph}:{};
    for (const [from,targets] of Object.entries(relayGraph)) {
      for (const to of targets) add(from,to,'relay',receipts.filter(event=>event.payload.from===from&&event.payload.node===to).at(-1));
    }
    add('mempool','gateway','concept');
    add('east','consensus','concept');
    const formed=block?.payload.block;
    const candidates=branches?[branches.payload.accepted,branches.payload.competing]:[formed];
    candidates.forEach((candidate,index)=>{
      if (!hasHash(candidate)) return;
      const included=hasHash(formed)&&formed.hash===candidate.hash;
      const id='block-'+candidate.hash;
      const label=included?'Included block':branches?index===0?'Leading proposal':'Competing proposal':'Block';
      const node:Node={id,kind:'block',role:roles.block,label,point:proposalPoints[index],plate:proposalPlates[index],hash:candidate.hash,
        description:'Proposals are candidate blocks. The backend records inclusion only when the simulator forms a block.',
        state:included?'Block formed':block?'Not included':'Awaiting inclusion',
        signal:included?'valid':block?'idle':'pending',events:[...(branches?[branches]:[]),...(included&&block?[block]:[])]};
      nodes.push(node);
      add('consensus',id,'proposal',included?block:undefined);
    });
  } else {
    const submitted=timeline.find(event=>event.stage==='submitted');
    const included=timeline.find(event=>event.stage==='included');
    add('account','contract','execution',submitted);
    add('contract','receipt','execution',included);
  }
  return {origin,nodes,connections,signal,stage,receipts:receipts.length,votes:votes.length,eventCount:timeline.length,current,branches,block,wave};
}
