import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {apiUrl, streamUrl, useBackend} from './backend';
import {PlateReference, ScientificPlate} from './illustrations/ScientificPlate';
import {PageHead} from './ui';
import './shardflow.css';

const defaults={mode:'adaptive',shards:4,rate:650,capacity:1000,threshold:75,migration:10,latency:80,seed:42,ticks:100,workload:'hotspot'};
type Config=typeof defaults;
type Signal={type:string;shard?:number;to?:number;remote?:number;tick:number;detail?:string;transaction?:string;simulationId:string};
type Frame={tick:number;metrics:Record<string,number>;shards:{id:number;load:number;queue:number;status:string}[];events:Signal[];migrations:{id:string;fromShardId:number;toShardId:number}[]};
type Row={group:number;curve:number[];traceHash:string;mode:string;shards:number;settings:Config;metrics:Record<string,number>};
type Research={session?:string;run?:{id:string;ticks:number;config:Config;startTick:number};frame?:Frame;signals:Signal[];rows:Row[]};
const empty:Research={signals:[],rows:[]};
let research=empty;
const listeners=new Set<()=>void>();
function publish(update:Partial<Research>){research={...(update.session&&update.session!==research.session?empty:research),...update};for(const listener of listeners)listener();}
function subscribe(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
function useResearch(){
  const session=useBackend().view?.id;
  const state=useSyncExternalStore(subscribe,()=>research);
  return {session,state:session===state.session?state:empty};
}
const metrics:Record<string,string>={throughput:'TPS',mean:'Mean (ms)',p95:'P95 (ms)',p99:'P99 (ms)',jain:'Jain fairness',gini:'Gini',dropped:'Dropped (%)',crossShard:'Cross-shard (%)',migrations:'Migrations',overhead:'Migration overhead (ms)'};
const fields: [keyof Config,string,number,number][]=[
  ['shards','Shards',2,8],['rate','Synthetic arrivals / second',0,1200],['capacity','Total processing capacity / second',10,2000],['threshold','Overload threshold (%)',20,99],
  ['migration','Migration duration (ticks)',1,40],['latency','Cross-shard delay (ms)',0,2000],['seed','Random seed',0,4294967295],['ticks','Run length (ticks)',1,160],
];
function metricText(key:string,value:number){
  if(key==='dropped'||key==='crossShard') return (value*100).toFixed(1)+'%';
  if(key==='migrations'||key==='overhead') return value.toFixed(0);
  return value.toFixed(3);
}
function describe(event:Signal){
  if(event.type==='TRANSACTION_REDIRECTED')return 'The adaptive rule observed an overloaded origin and enough load difference to send work to a less loaded shard. '+(event.detail??'');
  if(event.type==='TRANSACTION_DELAYED')return 'An account is locked during modeled migration. This transaction waits and re-enters routing once both accounts are unlocked.';
  if(event.type==='TRANSACTION_DROPPED')return 'The assigned shard’s pending queue had reached its configured limit.';
  return event.detail??'The simulator recorded this operation at the displayed tick.';
}
async function request(session:string,path:string,config:Config){
  const res=await fetch(apiUrl('/sessions/'+session+'/research/'+path),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(config)});
  if(!res.ok)throw new Error('Research service returned HTTP '+res.status+'.');
  return res.json();
}
export function ShardingScope(){
  const {state:{frame}}=useResearch();
  if(!frame)return <p>Start an experiment in Central Finite Curve to inspect its topology.</p>;
  const points=frame.shards.map((_,i)=>frame.shards.length===1?[320,160]:[320+220*Math.cos(i*2*Math.PI/frame.shards.length),160+109*Math.sin(i*2*Math.PI/frame.shards.length)]);
  const paths=frame.events.filter(event=>event.type==='TRANSACTION_REDIRECTED'&&event.shard!==undefined&&event.to!==undefined);
  const cross=frame.events.filter(event=>event.remote!==undefined).map(event=>({...event,shard:event.to,to:event.remote,type:'cross'}));
  const migrations=frame.migrations.map(m=>({shard:m.fromShardId,to:m.toShardId,type:'migration'}));
  const connections=new Map([...paths,...cross,...migrations].map(edge=>[edge.type+':'+edge.shard+':'+edge.to,edge]));
  return <div className="shard-scope"><svg viewBox="0 0 640 320" role="img" aria-label={'Shard clusters at tick '+frame.tick}>
    <ellipse cx="320" cy="160" rx="220" ry="109" fill="none" stroke="#ab8c61" strokeDasharray="5 8"/>
    {[...connections.values()].map((event,i)=>{
      const a=points[event.shard!],b=points[event.to!];return a&&b?<path key={frame.tick+'-'+i} d={'M'+a.join(' ')+' Q'+((a[0]+b[0])/2+(b[1]-a[1])*.13)+' '+((a[1]+b[1])/2-(b[0]-a[0])*.13)+' '+b.join(' ')} className={'shard-path '+event.type}/>:null;
    })}
    {frame.shards.map((shard,i)=><g key={shard.id} transform={'translate('+points[i].join(' ')+')'} className={'shard-cluster '+shard.status}>
      <path d="m0-28 32 16v25L0 29l-32-16v-25Z M0-28v57m32-41L0 4l-32-16"/>
      <path d="m0-14 12 21h-24Z"/><circle cy="-14" r="3"/><circle cx="-12" cy="7" r="3"/><circle cx="12" cy="7" r="3"/>
      <text y="45" textAnchor="middle">{'S'+(i+1)+' · '+Math.round(shard.load)+'%'}</text>
    </g>)}
  </svg>{connections.size>0&&<ul className="shard-link-legend" aria-label="Connection legend"><li className="redirect">Redirection</li><li className="cross">Cross-shard message</li><li className="migration">Migration</li></ul>}<ul>{frame.shards.map(s=><li key={s.id}>Shard {s.id+1} · {s.queue} queued · {s.status}</li>)}</ul></div>;
}
export function ResearchSignals(){
  const {state}=useResearch();
  return <section className="instrument"><h2>ShardFlow research channel</h2>{state.signals.length?<ol className="shard-events" tabIndex={0} aria-label="Recorded research events">{state.signals.slice(-24).reverse().map((e,i)=><li key={i}><strong>{e.type}</strong> · tick {e.tick} · run {e.simulationId.slice(0,8)}{e.shard!==undefined?' · shard '+(e.shard+1):''}{e.to!==undefined?' → '+(e.to+1):''}<p>{describe(e)}</p></li>)}</ol>:<p>Run an experiment in Central Finite Curve to receive research events.</p>}</section>;
}
export function ResearchIntelligence(){
  const {state}=useResearch();
  const decision=state.signals.filter(e=>['TRANSACTION_ROUTED','TRANSACTION_REDIRECTED','MIGRATION_STARTED','SHARD_OVERLOADED','TRANSACTION_DELAYED'].includes(e.type)).at(-1);
  return <section className="instrument"><h2>ShardFlow interpretation</h2>{decision?<p>Tick {decision.tick} · {describe(decision)}</p>:<p>No routing or migration event has been recorded in this view.</p>}
    {state.frame&&<p>Jain fairness {state.frame.metrics.jain.toFixed(3)} and Gini {state.frame.metrics.gini.toFixed(3)} describe load distribution. A more even load can still cost throughput when migrations lock accounts or cross-shard execution adds delay.</p>}
  </section>;
}
function streamBenchmark(session:string,config:Config,experiment:string,seedCount:number){
  return new Promise<Row[]>((resolve,reject)=>{
    const ws=new WebSocket(streamUrl('/sessions/'+session+'/research/benchmarks/stream'));
    ws.onopen=()=>ws.send(JSON.stringify({config,experiment,seedCount}));
    ws.onmessage=({data})=>{
      const {rows,error,...event}=JSON.parse(data);
      if(error){reject(new Error(error));ws.close();return;}
      if(research.session!==session)publish({session});
      publish({signals:[...research.signals,event].slice(-350),...(rows?{rows}:{})});
      if(rows){resolve(rows);ws.close();}
    };
    ws.onerror=()=>reject(new Error('The research benchmark stream failed.'));
    ws.onclose=()=>reject(new Error('The research benchmark stream closed.'));
  });
}
function download(rows:Row[],format:string){
  const keys=Object.keys(metrics);
  const columns=['Scenario group','Mode','Shards','Threshold','Seed',...keys.map(k=>metrics[k])];
  const values=rows.map(row=>[row.group+1,row.mode,row.shards,row.settings.threshold,row.settings.seed,...keys.map(k=>metricText(k,row.metrics[k]))]);
  const content=format==='json'?JSON.stringify(rows,null,2):format==='csv'?[columns,...values].map(line=>line.join(',')).join('\n'):
    ['\\begin{tabular}{'+ 'l'.repeat(columns.length)+'}',...[columns,...values].map(line=>line.join(' & ').replaceAll('%','\\%')+' \\\\'),'\\end{tabular}'].join('\n');
  const url=URL.createObjectURL(new Blob([content],{type:'text/plain'}));
  const a=document.createElement('a');a.href=url;a.download='shardflow.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const architectureLabels=['baseline','static','adaptive'];
function SeedSummary({rows}:{rows:Row[]}){
  const groups=[...new Set(rows.map(row=>row.group))];
  if(rows.length===groups.length*3)return null;
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="Multi-seed summary"><table>
    <thead><tr>{['Group','Architecture','Seeds','Mean TPS','Min TPS','Max TPS','Mean dropped','Mean Jain fairness'].map(label=><th key={label}>{label}</th>)}</tr></thead>
    <tbody>{groups.flatMap(group=>architectureLabels.map(mode=>{
      const runs=rows.filter(row=>row.group===group&&row.mode===mode);
      const tps=runs.map(row=>row.metrics.throughput);
      const mean=(key:string)=>runs.reduce((total,r)=>total+r.metrics[key],0)/runs.length;
      return <tr key={group+'-'+mode}><td>{group+1}</td><th scope="row">{mode}</th><td>{runs.length}</td><td>{mean('throughput').toFixed(2)}</td><td>{Math.min(...tps).toFixed(2)}</td><td>{Math.max(...tps).toFixed(2)}</td><td>{metricText('dropped',mean('dropped'))}</td><td>{mean('jain').toFixed(3)}</td></tr>;
    }))}</tbody>
  </table></div>;
}
function ThroughputCurves({rows}:{rows:Row[]}){
  const first=rows.slice(0,3);
  const colors:Record<string,string>={baseline:'#f5bd75',static:'#b3bdf4',adaptive:'#bafa82'};
  const highest=Math.max(1,...first.flatMap(row=>row.curve));
  return <figure className="shard-scope"><figcaption>Measured throughput per tick · first seed of the first comparison group</figcaption>
    <svg viewBox="0 0 600 170" role="img" aria-label="Measured TPS curves for the three architectures">
      {[25,65,105,145].map(y=><path key={y} d={'M18 '+y+'H584'} stroke="#566477" strokeDasharray="4 6"/>)}
      {first.map(row=><polyline key={row.mode} points={row.curve.map((value,i)=>(18+566*(i+1)/row.curve.length)+','+(145-value/highest*120)).join(' ')} stroke={colors[row.mode]} fill="none" strokeWidth="2"/>)}
    </svg>
    <ul>{first.map(row=><li key={row.mode} style={{color:colors[row.mode]}}>{row.mode}</li>)}<li>Scale · 0 to {highest} TPS</li></ul>
  </figure>;
}
function readShare(hash:string){
  const params=new URLSearchParams(hash.split('?')[1]);
  if(params.get('v')!=='1')return undefined;
  const mode=params.get('mode'),workload=params.get('workload');
  if(!mode||!['baseline','static','adaptive'].includes(mode)||!workload||!['uniform','zipfian','hotspot','burst'].includes(workload))return undefined;
  const config={...defaults,mode,workload};
  for(const [key,,min,max] of fields){
    const raw=params.get(key),value=Number(raw);
    if(!raw||!Number.isInteger(value)||value<min||value>max)return undefined;
    Object.assign(config,{[key]:value});
  }
  const rawTick=params.get('tick'),tick=Number(rawTick);
  return rawTick!==null&&rawTick!==''&&Number.isInteger(tick)&&tick>=0&&tick<=config.ticks?{config,tick}:undefined;
}

const guidedModes:Record<string,string>={baseline:'Non-sharded baseline',static:'Static sharding',adaptive:'Adaptive sharding'};

function HotspotMission({session}:{session?:string}){
  const [prediction,setPrediction]=useState('');
  const [before,setBefore]=useState<Row[]>([]);
  const [after,setAfter]=useState<Row[]>([]);
  const [duration,setDuration]=useState(4);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function compare(second:boolean){
    if(!session||busy||!prediction)return;
    setBusy(true);setError('');
    try{
      const rows=await streamBenchmark(session,{...defaults,migration:second?duration:defaults.migration},'hotspot',1);
      if(second)setAfter(rows);else{setBefore(rows);setAfter([]);}
    }catch(issue){setError(issue instanceof Error?issue.message:'The benchmark did not finish.');}
    finally{setBusy(false);}
  }
  const leading=before.reduce((top,row)=>Math.max(top,row.metrics.throughput),0);
  const leaders=before.filter(row=>row.metrics.throughput===leading).map(row=>guidedModes[row.mode]);
  function results(rows:Row[],iteration:string){
    return <div className="table-wrap" tabIndex={0} role="region" aria-label={iteration}>
      <table><thead><tr><th>Architecture</th><th>TPS</th><th>Dropped</th><th>Jain fairness</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.mode}><th scope="row">{guidedModes[row.mode]}</th><td>{row.metrics.throughput.toFixed(1)}</td><td>{metricText('dropped',row.metrics.dropped)}</td><td>{row.metrics.jain.toFixed(3)}</td></tr>)}</tbody></table>
    </div>;
  }
  const firstAdaptive=before.find(row=>row.mode==='adaptive');
  const lastAdaptive=after.find(row=>row.mode==='adaptive');
  return <section className="instrument">
    <h2>First mission · Investigate a hotspot</h2>
    <p>One account sends most of the traffic. All three architectures get the same seeded workload and total processing capacity. Which do you predict will confirm the most transactions per second?</p>
    <label>Throughput prediction <select disabled={busy||before.length>0} value={prediction} onChange={e=>setPrediction(e.target.value)}><option value="">Choose an architecture</option>{Object.entries(guidedModes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    {!before.length&&<button className="btn primary" disabled={!session||!prediction||busy} onClick={()=>void compare(false)}>Test my prediction</button>}
    {busy&&<p role="status">Running the benchmark…</p>}
    {error&&<p role="alert">{error}</p>}
    {before.length>0&&<>
      <h3>Original run · 10-tick migration</h3>{results(before,'Original hotspot benchmark')}
      <p>Your prediction was {guidedModes[prediction]}. {leaders.join(' and ')} recorded the highest throughput in this run. Jain fairness measures how evenly load was distributed, so compare it with throughput and dropped transactions.</p>
      <label>New migration duration <select value={duration} disabled={busy} onChange={e=>setDuration(Number(e.target.value))}><option value={4}>4 ticks</option><option value={16}>16 ticks</option><option value={30}>30 ticks</option></select></label>
      <button className="btn primary" disabled={busy} onClick={()=>void compare(true)}>Rerun with this duration</button>
    </>}
    {lastAdaptive&&firstAdaptive&&<>
      <h3>Rerun · {lastAdaptive.settings.migration}-tick migration</h3>{results(after,'Hotspot rerun benchmark')}
      <p role="status">Mission complete. Changing only migration duration moved adaptive throughput from {firstAdaptive.metrics.throughput.toFixed(1)} to {lastAdaptive.metrics.throughput.toFixed(1)} TPS on this workload. Compare the drop rate and fairness in both runs before drawing a conclusion.</p>
    </>}
  </section>;
}

export function ShardingLab({firstMission=false}:{firstMission?:boolean}={}){
  const {session,state}=useResearch();
  const [shareHash,setShareHash]=useState(()=>location.hash);
  const [config,setConfig]=useState(()=>readShare(location.hash)?.config??defaults),[speed,setSpeed]=useState(1),[playing,play]=useState(false),[ready,setReady]=useState(false);
  const [experiment,setExperiment]=useState('configured'),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [seedCount,setSeedCount]=useState(1),[shareStatus,setShareStatus]=useState('');
  const [shareLink,setShareLink]=useState('');
  useEffect(()=>{
    const update=()=>setShareHash(location.hash);
    window.addEventListener('hashchange',update);
    return ()=>window.removeEventListener('hashchange',update);
  },[]);
  useEffect(()=>{
    if(!session||!shareHash.includes('?'))return;
    const share=readShare(shareHash);
    if(!share){setError('This experiment link is invalid or uses an unsupported version.');return;}
    let active=true;
    setConfig(share.config);setBusy(true);setError('');play(false);setReady(false);
    void request(session,'runs',share.config).then(result=>{
      if(active)publish({session,run:{...result,config:share.config,startTick:share.tick},frame:undefined,signals:[]});
    }).catch(e=>{if(active)setError(e instanceof Error?e.message:'Could not restore the experiment.');})
      .finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[session,shareHash]);
  const socket=useRef<WebSocket>(), inFlight=useRef(false), queuedTick=useRef<number>();
  const run=state.run;
  useEffect(()=>{
    if(!run||!session)return;
    const ws=new WebSocket(streamUrl('/sessions/'+session+'/research/runs/'+run.id+'/stream'));
    socket.current=ws;
    ws.onopen=()=>{if(socket.current!==ws)return;setReady(true);seek(research.frame?.tick??run.startTick);};
    ws.onmessage=({data})=>{
      if(socket.current!==ws)return;
      inFlight.current=false;
      const frame=JSON.parse(data) as Frame & {error?:string};
      if(frame.error){setError(frame.error);play(false);return;}
      const prior=research.signals.filter(event=>event.simulationId!==run.id||event.tick!==frame.tick);
      publish({frame,signals:[...prior,...frame.events].slice(-350)});
      const next=queuedTick.current;
      queuedTick.current=undefined;
      if(next!==undefined&&next!==frame.tick)seek(next);
      else if(frame.tick===run.ticks)play(false);
    };
    ws.onclose=()=>{if(socket.current===ws){setReady(false);play(false);setError('The research stream closed. Start a new run to reconnect.');}};
    return ()=>{socket.current=undefined;inFlight.current=false;queuedTick.current=undefined;ws.close();};
  },[run,session]);
  function seek(tick:number){
    if(socket.current?.readyState!==WebSocket.OPEN)return;
    if(inFlight.current){queuedTick.current=tick;return;}
    inFlight.current=true;
    socket.current.send(JSON.stringify({tick}));
  }
  useEffect(()=>{
    if(!playing||!run||!ready)return;
    const timer=window.setInterval(()=>{if(!inFlight.current)seek(Math.min(run.ticks,(research.frame?.tick??0)+1));},100/speed);
    return ()=>clearInterval(timer);
  },[playing,run,ready,speed]);
  async function submit(benchmark:boolean){
    if(!session)return;
    setBusy(true);setError('');
    try {
      if(benchmark){
        await streamBenchmark(session,config,experiment,seedCount);
      }else{
        const result=await request(session,'runs',config);
        play(false);setReady(false);setShareLink('');setShareStatus('');publish({session,run:{...result,config:{...config},startTick:0},frame:undefined,signals:[]});
      }
    }catch(e){setError(e instanceof Error?e.message:'Research request failed.');}
    finally{setBusy(false);}
  }
  const frame=state.frame;
  async function copyExperiment(){
    if(!run||!frame)return;
    const params=new URLSearchParams({v:'1',tick:String(frame.tick)});
    for(const [key,value] of Object.entries(run.config))params.set(key,String(value));
    const url=new URL(location.href);
    url.hash='central-finite-curve?'+params;
    setShareLink(url.href);
    try{await navigator.clipboard.writeText(url.href);setShareStatus('Experiment link copied.');}
    catch{setShareStatus('The experiment link is ready to copy below.');}
  }
  return <div className="shard-lab"><PageHead section="ShardFlow" title="Central Finite Curve">Compare sharding architectures under the same simulated workload.</PageHead>
    {firstMission&&<HotspotMission session={session}/>}
    <div className="curve-console">
    <form className="instrument shard-form" onSubmit={event=>{event.preventDefault();void submit(false);}}>
      <h2>Experiment setup</h2>
      <fieldset><legend>Architecture and workload</legend>
      <label>Architecture<select value={config.mode} onChange={e=>setConfig({...config,mode:e.target.value})}><option value="baseline">Non-sharded baseline</option><option value="static">Static sharding</option><option value="adaptive">Adaptive sharding</option><option disabled>Stateless verification · future</option></select></label>
      <label>Workload<select value={config.workload} onChange={e=>setConfig({...config,workload:e.target.value})}><option value="uniform">Uniform</option><option value="zipfian">Skewed</option><option value="hotspot">Persistent hotspot</option><option value="burst">Traffic burst</option></select></label>
      </fieldset>
      <button className="btn primary" disabled={!session||busy}>Prepare run</button>
      {([['Traffic and capacity',fields.slice(0,3)],['Routing and timing',fields.slice(3)]] as const).map(([title,group])=>
        <fieldset key={title}><legend>{title}</legend>{group.map(([key,label,min,max])=><label key={key}>{label}<input type="number" min={min} max={max} required value={config[key]} onChange={e=>setConfig({...config,[key]:e.target.valueAsNumber})}/></label>)}</fieldset>)}
    </form>
    <section className="instrument curve-traffic"><h2>Shard traffic</h2>
      {run?<><ShardingScope/><PlateReference page="Central Finite Curve" mode="blueprint"/></>:<ScientificPlate page="Central Finite Curve" mode="blueprint" readout="Prepare a run to load the shard topology."/>}
      <div className="instrument-buttons">
        <button className="btn secondary" disabled={!ready||!run} onClick={()=>{if(!playing&&frame?.tick===run?.ticks)seek(0);play(!playing);}}>{playing?'Pause':'Resume'}</button>
        <button className="btn secondary" disabled={!ready||!run||frame?.tick===run.ticks} onClick={()=>{play(false);seek((frame?.tick??0)+1);}}>Single step</button>
        <button className="btn secondary" disabled={!ready} onClick={()=>{play(false);seek(0);}}>Reset to tick zero</button>
        <label>Speed <select value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option>0.5</option><option>1</option><option>2</option><option>4</option></select></label>
        {run&&<label>Replay tick <input type="range" min="0" max={run.ticks} value={frame?.tick??0} disabled={!ready} onChange={e=>{play(false);seek(Number(e.target.value));}}/> {frame?.tick??0}</label>}
        <button className="btn secondary" type="button" disabled={!frame||!run} onClick={()=>void copyExperiment()}>Copy experiment link</button>
      </div>
      {shareLink&&<label className="shard-share">Experiment link <input readOnly value={shareLink}/></label>}
      <div role="status">{shareStatus}</div>
      {frame&&<dl className="shard-metrics">{Object.entries(metrics).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{metricText(key,frame.metrics[key])}</dd></div>)}</dl>}
    </section>
    </div>
    {error&&<p role="alert">{error}</p>}
    <section className="instrument curve-analysis"><h2>Benchmark analysis</h2><p>Each architecture uses the same total processing budget.</p>
      <label>Experiment <select value={experiment} onChange={e=>setExperiment(e.target.value)}>{[['configured','Current configuration'],['uniform','Uniform'],['zipfian','Skewed'],['hotspot','Persistent hotspot'],['burst','Sudden burst'],['scale','Increasing shard counts'],['latency','High cross-shard cost'],['threshold','Migration thresholds']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label> Seeds <select aria-label="Seeds" value={seedCount} onChange={e=>setSeedCount(Number(e.target.value))}>{[1,2,3,4,5].map(count=><option key={count}>{count}</option>)}</select></label>
      <p>Each architecture receives the same workload trace for each seed, starting at the configured seed.</p>
      <button className="btn primary" disabled={!session||busy} onClick={()=>void submit(true)}>Run comparison</button>
      {state.rows.length>0&&<><SeedSummary rows={state.rows}/><ThroughputCurves rows={state.rows}/><div className="instrument-buttons">{['csv','json','tex'].map(format=><button key={format} className="btn secondary" onClick={()=>download(state.rows,format)}>Export {format==='tex'?'LaTeX':format.toUpperCase()}</button>)}</div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Benchmark results"><table><thead><tr>{['Group','Architecture','Shards','Threshold','Seed',...Object.values(metrics)].map(title=><th key={title}>{title}</th>)}</tr></thead><tbody>{state.rows.map((row,i)=><tr key={i}><td>{row.group+1}</td><th>{row.mode}</th><td>{row.shards}</td><td>{row.settings.threshold}%</td><td>{row.settings.seed}</td>{Object.keys(metrics).map(key=><td key={key}>{metricText(key,row.metrics[key])}</td>)}</tr>)}</tbody></table></div></>}
    </section><ResearchIntelligence/><ResearchSignals/>
  </div>;
}
