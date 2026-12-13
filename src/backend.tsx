import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { formatEther } from 'ethers';
import type { Activity, Operation, Snapshot } from './domain';
import type { Demo } from './demo';
import { presentation } from './citadelIdentity';

export type Origin = 'simulation' | 'local_evm';
export type WireStage = 'created'|'signed'|'validated'|'pooled'|'propagated'|'submitted'|'included'|'confirmed'|'rejected'|'dropped'|'reverted'|'unknown';
export const terminal = new Set<WireStage>(['confirmed','rejected','dropped','reverted','unknown']);
export const stageNames: Record<WireStage,string> = {
  created:'Prepared', signed:'Signed', validated:'Validated', pooled:'In simulated mempool',
  propagated:'Propagated', submitted:'Submitted to Hardhat', included:'Included in a block',
  confirmed:'Confirmed', rejected:'Rejected', dropped:'Dropped', reverted:'Reverted', unknown:'Result unverified'
};

export type NetworkEvent = {
  seq: number; time: number; type: string; origin: Origin; transactionId: string|null;
  stage: WireStage|null; hash: string|null; sandbox: boolean; explanation: string; payload: Record<string, unknown>;
};
export type LocalProof = { hash: string; block: number; blockHash: string; status: number; feeWei: string; gasUsed: number };
type WireActivity = Omit<Activity, 'amount'|'sourceBalance'|'destinationBalance'> & {
  amount: string; sourceBalance?: string; destinationBalance?: string;
};
type WireSnapshot = Omit<Snapshot,'wallet'|'deposited'|'total'|'reserves'|'allowance'|'supply'> &
  Record<'wallet'|'deposited'|'total'|'reserves'|'allowance'|'supply',string>;
export type LocalState = {
  address: string; bank: string; token: string; chainId: number; accounts: string[];
  snapshot: Snapshot; deployment: string;
};
type Recommendation = { method: 'rules'; lesson?: string; objective: string; reason: string };
export type TransactionAttempt = {
  id: string; origin: Origin; stage: WireStage; hash: string|null; operation: PaymentOperation;
  sandbox: boolean; time: number; amount: string; label?: string; lastEvent: NetworkEvent;
};
export type SimulationBlock = {
  height: number; hash: string; parentHash: string; quorum: number; voters: string[];
  transactions: {hash:string;id:string|null}[];
};
export type SimulatedNetworks = {
  chainId: number; peers?: Record<string,string[]>; campaign: {height:number;blocks:SimulationBlock[]}; relay: {height:number;blocks:SimulationBlock[]};
};
type ServerView = {
  id: string; cursor: number; simulation: Snapshot; demo: Demo; idempotentPayments?: boolean; transactionReview?: boolean;
  local: LocalState|null; localHistory: Activity[]; recommendation: Recommendation;
  attempts?: TransactionAttempt[]; simulatedNetworks?: SimulatedNetworks; localBalancesStale?: boolean;
};
type RawView = Omit<ServerView, 'simulation'|'demo'|'local'|'localHistory'> & {
  simulation: WireSnapshot;
  demo: Omit<Demo,'wallet'|'deposited'|'history'|'peerVault'|'peerWallet'> & {
    wallet: string; deposited: string; history: WireActivity[]; peerVault: Record<string,string>; peerWallet: Record<string,string>;
  };
  local: (Omit<LocalState,'snapshot'> & {snapshot: WireSnapshot})|null;
  localHistory: WireActivity[];
};
type Transaction = {
  id: string; stage: WireStage; hash: string|null; receipt: WireActivity|null;
  lastEvent: NetworkEvent|null; events?: NetworkEvent[];
};
type ExerciseResult = { correct: boolean; feedback: string; complete?: boolean; phase?: string; allowance?: number; wallet?: number; vault?: number; receipt?: WireActivity; state: RawView };
type Intent = { mode: Origin; operation: Operation; amount: string; recipient?: string; label?: string };
export type Scenario = 'normal' | 'wrong_network' | 'invalid_signature' | 'insufficient_funds' | 'no_quorum' | 'competing_proposals';

const sessionKey = 'pokenet-local-session';
let opening: Promise<RawView> | null = null;

export function activityOf(item: WireActivity): Activity {
  return {...item, amount:BigInt(item.amount), sourceBalance:item.sourceBalance === undefined ? undefined : BigInt(item.sourceBalance),
    destinationBalance:item.destinationBalance === undefined ? undefined : BigInt(item.destinationBalance)};
}
function snapshotOf(input: WireSnapshot): Snapshot {
  return {...input, wallet:BigInt(input.wallet), deposited:BigInt(input.deposited), total:BigInt(input.total),
    reserves:BigInt(input.reserves), allowance:BigInt(input.allowance), supply:BigInt(input.supply)};
}
function balancesOf(input: Record<string,string>) {
  return Object.fromEntries(Object.entries(input).map(([key,value])=>[key,BigInt(value)]));
}
function viewOf(raw: RawView): ServerView {
  return {...raw, simulation:snapshotOf(raw.simulation), local:raw.local ? {...raw.local,snapshot:snapshotOf(raw.local.snapshot)} : null,
    demo:{...raw.demo,wallet:BigInt(raw.demo.wallet),deposited:BigInt(raw.demo.deposited),history:raw.demo.history.map(activityOf),
      peerVault:balancesOf(raw.demo.peerVault),peerWallet:balancesOf(raw.demo.peerWallet)},localHistory:raw.localHistory.map(activityOf)};
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {super(message);}
}
const apiOrigin = (import.meta.env.VITE_CITADEL_API_ORIGIN || '').replace(/\/$/, '');
async function request<T>(path: string, body?: object, headers?: Record<string,string>): Promise<T> {
  const response = await fetch(apiOrigin+'/api'+path, {
    cache:'no-store', signal:AbortSignal.timeout(18000),
    ...(body ? {method:'POST',headers:{'Content-Type':'application/json',...headers}, body:JSON.stringify(body)} : {})
  });
  const json = await response.json().catch(()=>null);
  if (!response.ok || !json) {
    throw new ApiError(response.status, typeof json?.detail === 'string' ? presentation(json.detail) : 'The backend could not process this request. Check the local server.');
  }
  return json as T;
}
function savedSession() {
  try {return localStorage.getItem(sessionKey);} catch {return null;}
}
function storeSession(id: string) {
  try {localStorage.setItem(sessionKey,id);} catch { /* optional persistence */ }
}
const startSession = () => request<RawView>('/sessions',{});
function initialSession() {
  if (!opening) {
    opening = (async ()=>{
      const id = savedSession();
      if (id) {
        try {return await request<RawView>('/sessions/'+id);}
        catch (error) {if (!(error instanceof ApiError) || error.status !== 404) throw error;}
      }
      return startSession();
    })().finally(()=>{opening=null;});
  }
  return opening;
}

type Backend = ReturnType<typeof useBackendState>;
const BackendContext = createContext<Backend|null>(null);

export type PaymentOperation = Operation | 'Token approval';
export type FeeQuote = { action: PaymentOperation; feeWei: string; allowance: string|null; recipient: string };
export type Payment = {
  session: string; key: string; mode: Origin; operation: PaymentOperation; amount: string; recipient: string; label?: string;
};

function useBackendState() {
  const [view,setView] = useState<ServerView|null>(null);
  const [events,setEvents] = useState<NetworkEvent[]>([]);
  const [problem,setProblem] = useState('');
  const [stream,setStream] = useState(false);
  const active = useRef<string|null>(null);
  const freshest = useRef(0);
  const apply = useCallback((raw:RawView, replace = false)=>{
    if (replace) {
      active.current=raw.id;
      freshest.current=0;
      setEvents([]);
      storeSession(raw.id);
    }
    if (active.current!==raw.id || raw.cursor<freshest.current) return;
    freshest.current=raw.cursor;
    setView(viewOf(raw));
  },[]);
  const boot = useCallback(async ()=>{
    setProblem('');
    try {apply(await initialSession(),true);}
    catch {setProblem('Start Citadel OS with npm run local and retry the backend connection.');}
  },[apply]);
  useEffect(()=>{void boot();},[boot]);
  const sessionId = view?.id;
  useEffect(()=>{
    if (!sessionId) return;
    let disposed=false, cursor=0;
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    function connect() {
      if (disposed) return;
      const protocol=window.location.protocol==='https:' ? 'wss:' : 'ws:';
      const socketOrigin = apiOrigin ? apiOrigin.replace(/^http/, 'ws') : protocol+'//'+window.location.host;
      socket=new WebSocket(socketOrigin+'/api/sessions/'+sessionId+'/stream?after='+cursor);
      socket.onopen=()=>{if (!disposed) {setStream(true);setProblem('');}};
      socket.onmessage=message=>{
        if (disposed) return;
        const event=JSON.parse(String(message.data)) as NetworkEvent;
        if (event.seq<=cursor) return;
        cursor=event.seq;
        setEvents(previous=>[...previous,event]);
        if (event.type==='ledger.updated' || event.type==='transaction.created') {
          void request<RawView>('/sessions/'+sessionId).then(raw=>apply(raw)).catch(()=>{});
        }
      };
      socket.onclose=()=>{
        if (disposed) return;
        setStream(false);
        retry=setTimeout(()=>void request<RawView>('/sessions/'+sessionId).then(raw=>{
          if (!disposed) {apply(raw);connect();}
        }).catch(error=>{
          if (disposed) return;
          if (error instanceof ApiError && error.status===404) {
            setProblem('The backend restarted. Start a new training session to continue.');
          } else connect();
        }),1000);
      };
    }
    connect();
    return ()=>{disposed=true;setStream(false);clearTimeout(retry);socket?.close();};
  },[sessionId,apply]);

  function sessionPath(path: string) {
    if (!active.current) throw new Error('Connect the local backend first.');
    return '/sessions/'+active.current+path;
  }

  return {
    view, events, problem, stream, boot,
    reset: async ()=>{apply(await startSession(),true);setProblem('');},
    exercise: async (action:string, choice:string, step=0) => {
      const result=await request<ExerciseResult>(sessionPath('/exercises'),{action,choice,step});
      apply(result.state);
      return {...result,feedback:presentation(result.feedback)};
    },
    submit: ({session,key,mode,operation,amount,recipient,label}:Payment) =>
      request<Transaction>('/sessions/'+session+'/transactions', {mode,operation,amount,recipient,label}, {'Idempotency-Key':key}),
    preview: (mode:Origin,operation:Operation,amount:string,recipient:string) =>
      request<{valid:true; recipient:string; amount:string; origin:Origin}>(sessionPath('/preview'),{mode,operation,amount,recipient}),
    lab: (scenario:Scenario) => request<Transaction>(sessionPath('/lab'),{scenario}),
    inspect: (id:string) => request<Transaction>(sessionPath('/transactions/'+id)),
    connectLocal: async ()=>{const raw=await request<RawView>(sessionPath('/local/connect'),{});apply(raw);},
    estimate: (operation:PaymentOperation,amount:bigint,recipient:string) =>
      request<FeeQuote>(sessionPath('/local/estimate'),{mode:'local_evm',operation,amount:formatEther(amount),recipient}),
    receipt: (hash:string) => request<LocalProof>(sessionPath('/local/receipts/'+hash))
  };
}

export function BackendProvider({children}:{children:ReactNode}) {
  return <BackendContext.Provider value={useBackendState()}>{children}</BackendContext.Provider>;
}
export function useBackend() {
  const service=useContext(BackendContext);
  if (!service) throw new Error('BackendProvider is required.');
  return service;
}

