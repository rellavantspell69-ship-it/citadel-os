import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SimulationEngine } from './engine/SimulationEngine';
import type { WorkloadType } from './types/simulation';

type Config={mode:'baseline'|'static'|'adaptive';shards:number;rate:number;capacity:number;threshold:number;migration:number;latency:number;seed:number;ticks:number;workload:WorkloadType};
function run(config:Config,record:boolean) {
  const engine=new SimulationEngine({
    shardCount:config.mode==='baseline'?1:config.shards,
    routingStrategy:config.mode==='adaptive'?'adaptive':'static',
    workloadDistribution:config.workload,targetTPS:config.rate,overloadThreshold:config.threshold,
    migrationCostTicks:config.migration,crossShardLatencyMultiplier:config.latency,
  },config.seed,config.capacity);
  const frames=[];
  const curve:number[]=[];
  function snapshot(){
    const m=engine.getMetrics();
    const shards=engine.getShards().map(s=>({id:s.id,load:s.smoothedLoad,queue:s.mempoolSize,status:s.status,processed:s.processedCount}));
    return {tick:m.tick,shards,metrics:{
      throughput:m.effectiveThroughput,mean:m.avgLatencyMs,p95:m.p95LatencyMs,p99:m.p99LatencyMs,
      jain:m.jainsFairnessIndex,gini:m.giniCoefficient,dropped:engine.arrivals?m.totalDroppedTxs/engine.arrivals:0,
      crossShard:m.totalConfirmedTxs?m.totalCrossShardTxs/m.totalConfirmedTxs:0,migrations:m.totalMigrationsCount,overhead:engine.migrationOverheadMs,
      arrivals:engine.arrivals,confirmed:m.totalConfirmedTxs,discarded:m.totalDroppedTxs,
      pending:engine.pendingMigrationTransactions()+shards.reduce((sum,s)=>sum+s.queue,0),
    },events:engine.signals, migrations:engine.getActiveMigrations().map(migration=>({...migration}))};
  }
  if(record) frames.push(snapshot());
  for(let tick=0;tick<config.ticks;tick++){
    engine.tick();
    curve.push(engine.getMetrics().globalTPS);
    if(record) frames.push(snapshot());
  }
  return {mode:config.mode,shards:config.mode==='baseline'?1:config.shards,frames,curve,traceHash:createHash('sha256').update(engine.trace.join('\n')).digest('hex'),metrics:snapshot().metrics};
}
const {config,benchmark,experiment,seedCount=1}=JSON.parse(readFileSync(0,'utf8')) as {config:Config;benchmark:boolean;experiment:string;seedCount?:number};
const modes=['baseline','static','adaptive'] as const;
const variants=experiment==='scale'?[2,4,8].map(shards=>({...config,shards})):
  experiment==='threshold'?[55,75,90].map(threshold=>({...config,threshold})):
  [{...config,...(experiment==='latency'?{latency:220}:experiment==='configured'?{}:{workload:experiment as WorkloadType})}];
const result=benchmark?variants.flatMap((settings,group)=>Array.from({length:seedCount},(_,offset)=>{
  const seed=(settings.seed+offset)>>>0;
  return modes.map(mode=>({group,settings:{...settings,mode,seed,shards:mode==='baseline'?1:settings.shards},...run({...settings,mode,seed},false)}));
}).flat()):run(config,true);
process.stdout.write(JSON.stringify(result));
