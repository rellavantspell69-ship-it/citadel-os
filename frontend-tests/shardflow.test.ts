import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
const config={mode:'adaptive',shards:4,rate:850,capacity:720,threshold:55,migration:6,latency:80,seed:42,ticks:85,workload:'hotspot'};
function worker(benchmark:boolean,seed=42){
  const result=spawnSync(process.execPath,['--import','tsx','shardflow/worker.ts'],{encoding:'utf8',input:JSON.stringify({config:{...config,seed},benchmark,experiment:'configured'}),maxBuffer:20*1024*1024});
  assert.equal(result.status,0,result.stderr);
  return JSON.parse(result.stdout);
}
test('architectures run the identical synthetic trace with a fixed resource budget',()=>{
  const rows=worker(true);
  assert.deepEqual(rows.map(row=>row.mode),['baseline','static','adaptive']);
  assert.equal(new Set(rows.map(row=>row.traceHash)).size,1);
  assert.equal(rows[0].metrics.crossShard,0);
  assert.equal(rows[1].metrics.migrations,0);
  assert.notEqual(worker(true,9)[0].traceHash,rows[0].traceHash);
});
test('seeded runs are reproducible, retain delayed work, and count drops once',()=>{
  const run=worker(false);
  assert.deepEqual(run,worker(false));
  assert.ok(run.frames.flatMap(frame=>frame.events).some(event=>event.type==='MIGRATION_COMPLETED'));
  assert.ok(run.frames.flatMap(frame=>frame.events).some(event=>event.type==='TRANSACTION_DELAYED'));
  let dropped=0;
  for(const {metrics,events} of run.frames){
    dropped+=events.filter(event=>event.type==='TRANSACTION_DROPPED').length;
    assert.equal(metrics.discarded,dropped);
    assert.equal(metrics.confirmed+metrics.discarded+metrics.pending,metrics.arrivals);
    assert.ok(metrics.crossShard>=0&&metrics.crossShard<=1);
    assert.ok(metrics.p95<=metrics.p99);
  }
});
