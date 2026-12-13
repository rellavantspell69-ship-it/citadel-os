import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Bell, BookOpen, LayoutGrid, Maximize2, Minus, Radio, Settings as SettingsIcon, Terminal, Wallet, X } from './InstrumentIcons';
import { formatEther } from 'ethers';
import { activityOf, ApiError, stageNames, terminal, useBackend, type NetworkEvent, type Payment } from './backend';
import { demoAddress, demoBank, earnedBadges, errorMessage, format, short, zero } from './domain';
import { Achievements, Battle, Dex, Docs, Explorer, History, Leaderboard, Overview, Rewards, type Page } from './Pages';
import { OutpostMission } from './OutpostMission';
import { TrainerStory } from './TrainerStory';
import { ShardingLab, ShardingScope, ResearchSignals, ResearchIntelligence } from './ShardFlow';
import { Nexus } from './Nexus';
import { Cable, CommandPrompt, CryptographyLab, Intelligence, ResearchLab } from './CitadelLabs';
import { modules, moduleTitle } from './citadelIdentity';
import { Transactions, type Intent } from './Transactions';
import { CommandDesk } from './CommandTerminal';
import { accentFor, GarageDiagram, GarageSwitchSymbol, HardwareKey, plateFor } from './GarageHardware';
import { MissionTransfer, ScannerMission } from './FirstMission';
import { EventReplay } from './NetworkLab';
import { Tutorial } from './Tutorial';
import { Boot, Brand, Burst, Clip, Landing, Modal, PageHead } from './ui';

const pages = Object.keys(modules) as Page[];
const dock:Page[] = ['Trainer Overview','Multiverse Nexus','PokéBank Vault','Send PokéCoins','Trainer Story','R.I.C.K. Intelligence'];
const integratedArt: Page[] = ['Trainer Overview','Multiverse Nexus','R.I.C.K. Intelligence','Consensus Council','Central Finite Curve','Interdimensional Cable'];
const tutorialKey = 'pokebank-tutorial-v1';
const bootKey = 'pokebank-boot';
const paymentKey = 'pokenet-pending-payment';
const slug = (page:string) => page.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll(' ','-');
const route = () => {
  const fragment=window.location.hash.slice(1).split('?')[0];
  return pages.find(page=>modules[page][1]===fragment||slug(page)===fragment);
};
const routeTransaction=()=>new URLSearchParams(window.location.hash.split('?')[1]).get('transaction')??undefined;
const seen = () => {try {return localStorage.getItem(tutorialKey)==='true';} catch {return false;}};

function savedPayment(): Payment | null {
  try {return JSON.parse(sessionStorage.getItem(paymentKey) ?? 'null') as Payment | null;}
  catch {return null;}
}

export default function App() {
  const backend = useBackend();
  const { view, events } = backend;
  const [shardingMode,setShardingMode]=useState(false);
  const [researchChannel,setResearchChannel]=useState(false);
  const [page,setPage] = useState<Page|undefined>(route);
  const [nexusTx,setNexusTx]=useState(routeTransaction);
  const [launcher,setLauncher]=useState(false);
  const [prompt,setPrompt]=useState(false);
  const [minimized,setMinimized]=useState(false);
  const [maximized,setMaximized]=useState(false);
  const [position,setPosition]=useState({x:0,y:0});
  const drag=useRef<{x:number;y:number;left:number;top:number}>();
  const [sound,setSound]=useState(()=>localStorage.getItem('citadel-sound')==='1');
  const [still,setStill]=useState(()=>localStorage.getItem('citadel-still')==='1');
  const [boot,setBoot] = useState(()=>{
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try {return !sessionStorage.getItem(bootKey);} catch {return true;}
  });
  const [missionReview,setMissionReview]=useState(false);
  const [mission,setMission]=useState<{session:string; transaction:string}>();
  const [missionResearch,setMissionResearch]=useState(false);
  const [tutorial,setTutorial] = useState<'entry'|'direct'|'replay'|null>(()=>window.location.hash==='#orientation'?'entry':seen()?null:route()?'direct':'entry');
  const [mode,setMode] = useState<'simulation'|'local_evm'>('simulation');
  const [modal,setModal] = useState<'connection'|'outpost'|'notifications'|'reset'|'docs'|'contracts'|null>(null);
  const [connecting,setConnecting] = useState(false);
  const [refreshingBalances,setRefreshingBalances] = useState(false);
  const [balanceError,setBalanceError] = useState('');
  const [message,setMessage] = useState('');
  const [notice,setNotice] = useState('');
  const [notifications,setNotifications] = useState<string[]>([]);
  const [unread,setUnread] = useState(false);
  const [attempt,setAttempt] = useState<{id:string; transfer:boolean; lastEvent:NetworkEvent|null}|null>(null);
  const [pending,setPending] = useState(savedPayment);
  const [retrying,setRetrying] = useState(false);
  const [retryError,setRetryError] = useState('');
  const submitting = useRef(false);
  const notified = useRef<string|null>(null);

  const onDemo = mode==='simulation';
  const local = view?.local ?? null;
  const address = onDemo ? demoAddress : local?.address || '';
  const bank = onDemo ? demoBank : local?.bank || '';
  const data = (onDemo ? view?.simulation : local?.snapshot) ?? zero;
  const liveStage = attempt && events.filter(event=>event.transactionId===attempt.id && event.type.startsWith('transaction.')).at(-1);
  const lastEvent = attempt?.lastEvent;
  const stage = liveStage && (!lastEvent || liveStage.seq>=lastEvent.seq) ? liveStage : lastEvent;
  const busy = connecting || Boolean(pending) || Boolean(attempt && (!stage?.stage || !terminal.has(stage.stage)));
  const dismiss = useCallback(()=>setNotice(''),[]);
  const finishBoot = useCallback(()=>{
    setBoot(false);
    try {sessionStorage.setItem(bootKey,'1');} catch { /* optional */ }
  },[]);
  const notify = useCallback((text:string)=>{
    setNotice(text);setUnread(true);setNotifications(items=>[text,...items].slice(0,12));
  },[]);

  function open(next: Page, transaction?:string) {
    if(sound) {
      try {
        const audio=new AudioContext(), tone=audio.createOscillator(), volume=audio.createGain();
        tone.frequency.setValueAtTime(425,audio.currentTime);
        tone.frequency.exponentialRampToValueAtTime(610,audio.currentTime+.11);
        volume.gain.setValueAtTime(.018,audio.currentTime);
        volume.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.15);
        tone.connect(volume).connect(audio.destination);tone.start();tone.stop(audio.currentTime+.16);
        tone.onended=()=>{void audio.close();};
      } catch { /* Sound is an optional interface cue. */ }
    }
    window.location.hash=modules[next][1]+(transaction?'?transaction='+encodeURIComponent(transaction):'');
    setPage(next);setNexusTx(transaction);setLauncher(false);setMinimized(false);setPosition({x:0,y:0});window.scrollTo(0,0);
  }
  function home() {
    window.history.pushState(null,'',window.location.pathname);
    setPage(undefined);window.scrollTo(0,0);
  }
  useEffect(()=>{
    const hash=()=>{if(window.location.hash==='#orientation')setTutorial('entry');setPage(route());setNexusTx(routeTransaction());setMinimized(false);window.scrollTo(0,0);};
    window.addEventListener('hashchange',hash);window.addEventListener('popstate',hash);
    return ()=>{window.removeEventListener('hashchange',hash);window.removeEventListener('popstate',hash);};
  },[]);
  useEffect(()=>{
    document.documentElement.dataset.citadelMotion=still?'reduced':'system';
    localStorage.setItem('citadel-still',still?'1':'0');
    localStorage.setItem('citadel-sound',sound?'1':'0');
  },[still,sound]);
  useEffect(()=>{
    if (!stage?.stage || !terminal.has(stage.stage) || notified.current===stage.transactionId) return;
    notified.current=stage.transactionId;
    notify(stageNames[stage.stage]+' · '+(stage.origin==='simulation' ? 'Simulator' : 'Local Hardhat'));
  },[stage,notify]);
  useEffect(()=>{
    if (page==='Blockchain Explorer' && view && !view.demo.training.explorer) {
      void backend.exercise('explorer','open').catch(()=>{});
    }
  },[page,view?.id]); // Visit credit belongs to the server session.

  function enter(startDemo = false) {
    if (startDemo) setMode('simulation');
    if (!seen()) setTutorial('entry');
    else open('Trainer Overview');
  }
  function startMission() {
    setTutorial(null);setMission(undefined);setMissionResearch(false);setMissionReview(true);
    try {localStorage.setItem(tutorialKey,'true');} catch { /* optional */ }
  }
  function followMission(transaction:string){
    if (!view) return;
    setMissionReview(false);setMode('simulation');setMission({session:view.id,transaction});open('Blockchain Explorer',transaction);
  }
  function openHotspot(){
    setMissionResearch(true);
    open('Central Finite Curve');
    window.location.hash='central-finite-curve?v=1&tick=40&mode=adaptive&shards=4&rate=650&capacity=1000&threshold=75&migration=10&latency=80&seed=42&ticks=100&workload=hotspot';
  }
  function closeTutorial() {
    if (tutorial==='entry') open('Trainer Overview');
    setTutorial(null);
    try {localStorage.setItem(tutorialKey,'true');} catch { /* optional */ }
  }
  function switchDemo() {setMode('simulation');setModal(null);setMessage('');setAttempt(null);}
  async function connectLocal() {
    setConnecting(true);setMessage('');
    try {await backend.connectLocal();setMode('local_evm');setAttempt(null);setModal(null);}
    catch(error) {setMessage(errorMessage(error));}
    finally {setConnecting(false);}
  }
  async function refreshBalances() {
    setRefreshingBalances(true);setBalanceError('');
    try {await backend.connectLocal();}
    catch(error) {setBalanceError(errorMessage(error));}
    finally {setRefreshingBalances(false);}
  }
  function rememberPayment(payment:Payment|null) {
    setPending(payment);
    try {
      if (payment) sessionStorage.setItem(paymentKey,JSON.stringify(payment));
      else sessionStorage.removeItem(paymentKey);
    } catch { /* The current page still keeps the payment in memory. */ }
  }

  async function sendPayment(payment:Payment) {
    if (submitting.current || !view?.idempotentPayments || payment.session!==view.id) return;
    submitting.current=true;
    setRetrying(true);setRetryError('');
    try {
      const tx=await backend.submit(payment);
      setMode(payment.mode);
      setAttempt({id:tx.id,transfer:payment.operation.endsWith('transfer'),lastEvent:tx.lastEvent});
      rememberPayment(null);
      return tx.id;
    } catch(error) {
      if (error instanceof ApiError && error.status>=400 && error.status<500 && ![404,408,425,429].includes(error.status)) {
        rememberPayment(null);
        throw error;
      }
      setRetryError('Payment status is unavailable. Retry this payment to recover its status using the same ID.');
    } finally {
      submitting.current=false;setRetrying(false);
    }
  }

  async function submit(intent:Intent) {
    if (!view?.transactionReview || submitting.current || busy) return;
    const payment={session:view.id,key:crypto.randomUUID(),mode,operation:intent.type,
      amount:formatEther(intent.amount),recipient:intent.to,label:intent.label};
    rememberPayment(payment);
    return sendPayment(payment);
  }

  const landing=<Landing enter={()=>view?enter():void backend.boot()} local={()=>view?(()=>{open('Settings');setModal('connection');})():void backend.boot()} docs={()=>setModal('docs')}
    ready={Boolean(view)} problem={backend.problem} retry={()=>void backend.boot()} stream={backend.stream} drive={index=>open((['Multiverse Nexus','PokéBank Vault','R.I.C.K. Intelligence'] as const)[index])}/>;
  const bootCurtain=boot&&!still&&<Boot finish={finishBoot} ready={Boolean(view)} stream={backend.stream} intelligence={view?.recommendation.method} problem={backend.problem}/>;
  if (!view) return <><div ref={element=>{if(element)element.inert=Boolean(bootCurtain);}}>{landing}</div><AnimatePresence>{bootCurtain}</AnimatePresence>{modal==='docs'&&<Modal title="Documentation" close={()=>setModal(null)}><Docs/></Modal>}</>;

  const {demo} = view;
  const items = onDemo ? demo.history : view.localHistory;
  const key = onDemo ? view.id : local?.deployment ?? 'disconnected';
  const legacy = earnedBadges(items,address,data.deposited,{explorer:demo.training.explorer ?? 0, scholar:demo.training.scholar ?? 0});
  const earned = onDemo ? [...legacy.slice(0,6), demo.training.safety, demo.training.outpost, demo.training.relay,
    demo.training.invoiceClosed, demo.training.refund, demo.training.approval, demo.training.record] : legacy;
  const xp=demo.xp;
  const trainer={address,data,items,earned,xp,demo:onDemo};
  const network=onDemo ? 'SIMULATED NETWORK' : local ? 'HARDHAT · 31337' : 'LOCAL DISCONNECTED';
  const blocked = !view.transactionReview || !backend.stream || (!onDemo && !local);
  const outpost = onDemo ? () => setModal('outpost') : undefined;
  let screen;
  switch(page) {
    case 'Trainer Story': screen = <><button className="btn secondary" onClick={startMission}>Start guided first mission</button><TrainerStory demo={demo} offline={onDemo} useDemo={switchDemo} outpost={()=>setModal('outpost')} history={()=>open('Transaction History')}/></>; break;
    case 'Trainer Overview': screen = <CommandDesk open={open} balances={<details className="instrument"><summary>Operator balances and activity</summary><Overview trainer={trainer} created={onDemo ? demo.created : items.at(-1)?.time || 0} open={open} outpost={outpost} outpostComplete={Boolean(demo.training.outpost)}/></details>} />; break;
    case 'PokéBank Vault':
    case 'Send PokéCoins': screen = <Transactions key={page+key} send={page==='Send PokéCoins'} address={address} bank={bank} data={data} demo={onDemo}
      blocked={blocked} busy={busy} submit={submit} progress={stage && attempt?.transfer===(page==='Send PokéCoins') ? stage : null}
      local={local} peerBalances={onDemo ? demo : undefined} outpost={outpost} follow={id=>open('Multiverse Nexus',id)}/>; break;
    case 'Battle Power': screen = <Battle data={data} xp={onDemo ? xp : undefined}/>; break;
    case 'Pokédex': screen = <Dex demo={demo} local={!onDemo} xp={xp} badgeCount={earned.filter(Boolean).length}
      choose={index=>void backend.exercise('starter',String(index)).then(result=>notify(result.feedback)).catch(error=>notify(errorMessage(error)))}/>; break;
    case 'Gym Rewards': screen = <Rewards/>; break;
    case 'Achievements': screen = <Achievements earned={earned} demo={onDemo}/>; break;
    case 'Leaderboard': screen = <Leaderboard trainer={trainer} demo={demo}/>; break;
    case 'Transaction History': screen = <History key={key} items={items} attempts={(view.attempts??[]).filter(item=>item.origin===mode)} demo={onDemo} follow={id=>open('Multiverse Nexus',id)}/>; break;
    case 'Blockchain Explorer': screen = <Explorer key={mode} data={data} session={local} demo={onDemo} networks={view.simulatedNetworks} guide={mission?.session===view.id ? <ScannerMission key={mission.transaction} transaction={mission.transaction} advance={openHotspot} observe={id=>open('Multiverse Nexus',id)}/> : nexusTx ? <EventReplay key={nexusTx} transactionId={nexusTx}/> : <button className="btn secondary" onClick={startMission}>Start guided transfer</button>} scholar={()=>void backend.exercise('scholar','read').catch(()=>{})}/>; break;
    case 'Multiverse Nexus': screen=<><div className="instrument-buttons"><button className="btn secondary" aria-pressed={shardingMode&&!nexusTx} onClick={()=>setShardingMode(!shardingMode)}>Sharding Mode</button></div>{shardingMode&&!nexusTx?<><PageHead section="SHARDFLOW" title="Multiverse Nexus">Synthetic shard utilization and migration.</PageHead><ShardingScope/><button className="btn primary" onClick={()=>open('Central Finite Curve')}>Open Sharding Laboratory</button></>:<Nexus initialTx={nexusTx}/>}</>;break;
    case 'R.I.C.K. Intelligence': screen=<><Intelligence open={open}/><ResearchIntelligence/></>;break;
    case 'Cryptography Lab': screen=<CryptographyLab/>;break;
    case 'Interdimensional Cable': screen=<><button className="btn secondary" aria-pressed={researchChannel} onClick={()=>setResearchChannel(!researchChannel)}>ShardFlow channel</button>{researchChannel?<ResearchSignals/>:<Cable open={open}/>}</>;break;
    case 'Consensus Council': screen=<ResearchLab council open={open}/>;break;
    case 'Central Finite Curve': screen=<><ShardingLab firstMission={missionResearch}/><details className="instrument"><summary>Distributed systems lessons</summary><ResearchLab council={false} open={open}/></details></>;break;
    case 'Settings': screen = <><PageHead section="SYSTEM PREFERENCES" title="System Settings">Manage the training session, local chain and interface.</PageHead>
      <div className="split">
        <section className="panel settings-card"><h2>Network &amp; wallet</h2><p>{network}</p>{address && <Clip value={address}/>}<p>Wallet balance · {format(data.wallet)} PC</p><button className="btn primary" onClick={()=>setModal('connection')}>Manage connection</button></section>
        <section className="panel settings-card"><h2>Training session</h2><p>Start again with the default simulated balances and lesson progress.</p><button className="btn secondary" disabled={busy} onClick={()=>setModal('reset')}>Start new session</button></section>
        <section className="panel settings-card"><h2>Accessibility and sound</h2><label><input type="checkbox" checked={still} onChange={event=>setStill(event.target.checked)}/> Reduce motion</label><label><input type="checkbox" checked={sound} onChange={event=>setSound(event.target.checked)}/> Enable navigation sounds</label><button className="btn secondary" onClick={()=>setTutorial('replay')}><BookOpen size={17}/> Replay tutorial</button></section>
      </div></>; break;
  }

  return <MotionConfig reducedMotion={still?'always':'user'}>
    <div ref={element=>{if(element) element.inert=Boolean(bootCurtain);}} aria-hidden={Boolean(bootCurtain)||undefined}>
      {!page ? landing :
      <div className="app-shell garage-shell" data-module={modules[page][1]} style={accentFor(page)}>
        <a className="garage-skip" href="#workbench" onClick={event=>{event.preventDefault();document.getElementById("workbench")?.focus();}}>Skip to workspace</a>
        <header className="app-top">
          <div className="app-top-left"><button className="brand-link" onClick={home}><Brand/><span className="sr-only"> Home</span></button><span className="garage-edition">GARAGE EDITION</span></div>
          <div className="top-actions"><span className={'pill network '+(backend.stream?'ok':'wait')}><Radio size={14}/> {network} · {backend.stream?'SYNCED':'OFFLINE'}</span><button className="icon-btn notifications" aria-label="Notifications" onClick={()=>{setModal('notifications');setUnread(false);}}><Bell size={19}/>{unread && <i/>}</button><button className="icon-btn top-settings" aria-label="Settings" onClick={()=>open('Settings')}><SettingsIcon size={19}/></button><button className="wallet-btn" onClick={()=>setModal('connection')}><Wallet size={16}/><span>{onDemo?'Demo wallet':address?short(address):'Connect'}</span></button></div>
        </header>
        <nav className="garage-launcher" aria-label="Dimensional navigation">
          <div className="launcher-plate" aria-hidden="true"><span className="mount-screw"/><span>APP SELECTOR</span><span className="hardware-vent"/></div>
          <div className="launcher-keys">{dock.map(item=><HardwareKey key={item} page={item} current={page} open={open} compact instrument={page==='Trainer Overview'}/>)}</div>
          <button className="hardware-key launcher-eject" onClick={()=>setLauncher(true)} aria-haspopup="dialog" aria-label="All applications">{page==='Trainer Overview'?<GarageSwitchSymbol page="launcher"/>:<LayoutGrid size={19}/>}<span className="key-long">All applications</span><span className="key-short" aria-hidden="true">Applications</span></button>
        </nav>
        <main className="app-main" id="workbench" tabIndex={-1}>
          {!onDemo && view.localBalancesStale && <div className="notice warning" role="status"><span>{balanceError || 'Hardhat confirmed execution. The balances below still show the last successful refresh.'}</span><button className="text-btn" disabled={refreshingBalances} onClick={()=>void refreshBalances()}>{refreshingBalances?'Refreshing…':'Refresh balances'}</button></div>}
          {!backend.stream && <div className="notice warning"><span>{backend.problem || 'Connecting to backend events…'}</span>{backend.problem && <button className="text-btn" onClick={()=>void backend.boot()}>Reconnect</button>}</div>}
          {!view.transactionReview && (page==='Send PokéCoins'||page==='PokéBank Vault') && <div className="notice warning">
            Restart Citadel OS with npm run local to review and confirm payments.
          </div>}
          {pending && !retrying && <div className="notice warning">
            {pending.session===view.id ? <>
              <span>{retryError || 'A previous payment is awaiting a status.'} {pending.amount} PC · {pending.mode==='simulation'?'Simulator':'Local Hardhat'}</span>
              <button className="text-btn" disabled={!view.idempotentPayments} onClick={()=>void sendPayment(pending).catch(error=>notify(errorMessage(error)))}>Retry same payment</button>
            </> : <>
              <span>The previous payment belongs to an expired training session.</span>
              <button className="text-btn" onClick={()=>rememberPayment(null)}>Dismiss</button>
            </>}
          </div>}
          {minimized&&<button className="btn secondary restore-window" onClick={()=>setMinimized(false)}>Restore {moduleTitle(page)}</button>}
            <article hidden={minimized} className={'workspace-window '+(maximized?'window-max':'')} style={{'--window-x':position.x+'px','--window-y':position.y+'px'} as React.CSSProperties}>
              <header className="window-title" onPointerDown={event=>{if(maximized||window.innerWidth<900||(event.target as Element).closest('button'))return;event.currentTarget.setPointerCapture(event.pointerId);drag.current={x:event.clientX,y:event.clientY,left:position.x,top:position.y};}}
                onPointerMove={event=>{if(drag.current)setPosition({x:Math.max(-30,Math.min(170,drag.current.left+event.clientX-drag.current.x)),y:Math.max(0,Math.min(140,drag.current.top+event.clientY-drag.current.y))});}} onPointerUp={()=>{drag.current=undefined;}} onPointerCancel={()=>{drag.current=undefined;}}>
                <span className="window-identifier"><i aria-hidden="true"/><span>{plateFor(page).serial} / {moduleTitle(page)}</span></span><div><button className="icon-btn" aria-label="Minimize window" onClick={()=>setMinimized(true)}><Minus size={14}/></button><button className="icon-btn" aria-label={maximized?'Restore window size':'Maximize window'} onClick={()=>{setMaximized(!maximized);setPosition({x:0,y:0});}}><Maximize2 size={14}/></button><button className="icon-btn" aria-label="Close window" onClick={home}><X size={15}/></button></div></header>
              <div key={page} className="window-content portal-travel">{!integratedArt.includes(page)&&<div className="module-etching"><GarageDiagram page={page}/></div>}{screen}</div>
            </article>
        </main>
        <footer className="citadel-taskbar"><button className="btn primary" onClick={()=>setLauncher(true)}><LayoutGrid size={16}/> Applications</button><button className="btn secondary" onClick={()=>setPrompt(true)}><Terminal size={16}/> Terminal</button><button className="task-current" onClick={()=>setMinimized(false)}>{moduleTitle(page)}</button><span>CHASSIS C-137 · REV G</span></footer>
      </div>}
    </div>
    <AnimatePresence>{bootCurtain}</AnimatePresence>
    {!bootCurtain && tutorial && <Tutorial close={closeTutorial} replay={tutorial==='replay'} autoPlay={tutorial!=='replay'} startMission={startMission}/>}
    {missionReview&&<MissionTransfer close={()=>setMissionReview(false)} follow={followMission}/>}
    {launcher && <Modal title="Application launcher" close={()=>setLauncher(false)}><div className="app-launcher">{pages.map(item=><HardwareKey key={item} page={item} current={page} open={open}/>)}</div></Modal>}
    {prompt && <CommandPrompt close={()=>setPrompt(false)} open={open}/>}
    {modal==='connection' && <Modal title="Wallet connection" close={()=>{if(!connecting)setModal(null);}}><div className="docs">
      <p>{network}</p>{address && <Clip value={address}/>}
      <p>Hardhat mode uses the disposable account supplied by the local backend.</p>
      {message && <p role="alert">{message}</p>}
      <div className="connection-actions"><button className="btn primary" onClick={switchDemo} disabled={busy}>Use simulation</button><button className="btn secondary" onClick={()=>void connectLocal()} disabled={busy}>{connecting?'Connecting…':'Use Hardhat demonstration account'}</button></div>
    </div></Modal>}
    {modal==='outpost' && onDemo && <OutpostMission data={data} completed={Boolean(demo.training.outpost)} close={()=>setModal(null)} pay={async source=>{
      const result=await backend.exercise('outpost_pay',source==='Internal transfer'?'vault':'wallet');
      return result.receipt ? activityOf(result.receipt) : undefined;
    }} history={()=>{setModal(null);open('Transaction History');}}/>}
    {modal==='notifications' && <Modal title="System notifications" close={()=>setModal(null)}><div className="docs">{notifications.length ? <ul className="notice-list">{notifications.map((text,index)=><li key={index}>{text}</li>)}</ul> : <p>You’re all caught up.</p>}</div></Modal>}
    {(modal==='docs'||modal==='contracts') && <Modal title={modal==='contracts'?'Smart contracts':'Documentation'} close={()=>setModal(null)}><Docs explorer={modal==='contracts'}/></Modal>}
    {modal==='reset' && <Modal title="Start a new training session?" close={()=>setModal(null)}><div className="docs">
      <p>Your new session starts with the default training balances and lesson progress.</p>{message && <p role="alert">{message}</p>}
      <button className="btn primary" onClick={()=>void backend.reset().then(()=>{switchDemo();notify('New training session started');}).catch(error=>setMessage(errorMessage(error)))}>Start new session</button>
    </div></Modal>}
    <AnimatePresence>{notice && !bootCurtain && <Burst text={notice} close={dismiss}/>}</AnimatePresence>
  </MotionConfig>;
}
