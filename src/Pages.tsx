import { lazy, Suspense, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, Award, Banknote, Blocks, Code2, Coins, Crown, Flame, Gem, Lock, Medal, Send, Shield, Sparkles, Trophy, Vault, Wallet, Zap } from './InstrumentIcons';
import { formatEther } from 'ethers';
import { ashenAddress, badges, date, demoAddress, demoDestinations, demoPeer, earnedBadges, format, number, progression, ranks, rankOf, runeAddress, short, thresholds, trainingBadges, trainingRank, trainingRanks, UNIT, type Activity, type Snapshot } from './domain';
import type { Demo } from './demo';
import { stageNames, terminal, type LocalState, type SimulatedNetworks, type TransactionAttempt } from './backend';
import { DeviceGlyph as Sprite } from './CitadelArt';
import { Clip, Empty, Modal, PageHead, Proof, Value } from './ui';
import { TransferReceipt } from './TransferReceipt';
import { EventReplay } from './NetworkLab';
import { presentation, type Module } from './citadelIdentity';

export type Page = Module;
type Trainer = { address: string; data: Snapshot; items: Activity[]; earned: ReturnType<typeof earnedBadges>; xp: number; demo: boolean };
const badgeIcons = [Coins, Banknote, Send, Blocks, Code2, Medal, Trophy, Crown, Zap, Shield, Banknote, Lock, Blocks];
const ProgressionChart = lazy(() => import('./ProgressionChart'));

export function Overview({ trainer, created, open, outpost, outpostComplete }: {trainer: Trainer; created: number; open: (page: Page) => void; outpost?: () => void; outpostComplete: boolean}) {
  const { data, items, earned, address, xp, demo } = trainer;
  const rank = demo ? presentation(trainingRank(xp).name) : ranks[rankOf(data.deposited)];
  const stats = [
    {key:'Wallet balance', icon:Wallet, color:'gold', amount:data.wallet, unit:'PC'},
    {key:'Deposited balance', icon:Vault, color:'blue', amount:data.deposited, unit:'PC'},
    {key:'Lab rating', icon:Zap, color:'mint', amount:data.deposited * 5n, unit:'pts'},
    {key:'Operator rank', icon:Medal, color:'rose', amount:null, unit:''}
  ];
  return <>
    <PageHead heading="h2" section="OPERATIONS TERMINAL" title="Operator ledger">Check your balances, activity, and training progress.</PageHead>
    {demo && <div className="story-entry"><button type="button" className="btn secondary" onClick={() => open('Trainer Story')}>Continue Academy</button></div>}
    {outpost && <section className="panel mission-overview"><div><h2>Restock the Relay Outpost</h2><p>{outpostComplete ? 'Survey beacons delivered.' : 'Check a supply invoice and make a 25 PC payment with an 80 PC practice budget.'}</p></div><button type="button" className="btn primary" onClick={outpost}>{outpostComplete ? 'View completed mission' : 'Start mission'}</button></section>}
    <motion.section className="trainer-card" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} aria-label="Operator identification card">
      <div className="portrait"><Sprite kind="trainer"/></div><div className="trainer-details"><span className="pixel-tag">OPERATOR ID CARD</span><h2>{rank}</h2><div className="trainer-meta"><span>ID #{address.slice(-4).toUpperCase() || '----'}</span>{address && <Clip value={address}/>}{created>0&&<span>Active since {date(created)}</span>}</div></div>
      <div className="trainer-record"><div><small>EXPERIENCE</small><strong>{xp} XP</strong></div><div><small>LAB RATING</small><strong><Value amount={data.deposited * 5n}/> pts</strong></div><div><small>BADGES EARNED</small><strong>{earned.filter(Boolean).length}/{demo ? trainingBadges.length : badges.length}</strong></div></div>
    </motion.section>
    <div className="stats">{stats.map(({key,icon:Icon,color,amount,unit}) => <article className="panel stat" key={key}><span className={'feature-icon '+color}><Icon size={19}/></span><small>{key}</small><strong className={amount === null ? 'rank-stat' : ''}>{amount === null ? rank : <Value amount={amount}/>} {unit && <span>{unit}</span>}</strong></article>)}</div>
    <div className="split overview-split">
      <section className="panel chart"><div className="panel-title"><div><h2>Operator progression</h2><p>Lab rating across confirmed vault activity</p></div><Zap size={19}/></div>
      <div className="chart-box"><Suspense fallback={<p role="status">Loading progression…</p>}><ProgressionChart points={progression(items, address, data.deposited)}/></Suspense></div></section>
      <section className="panel quick"><div className="panel-title"><div><h2>Quick actions</h2><p>Open a workspace tool</p></div></div>{[[Vault,'Open Citadel Bank','PokéBank Vault'],[Send,'Send Portal Credits','Send PokéCoins'],[Award,'View milestones','Achievements']].map(([Icon,title,page]) => {
        const ItemIcon = Icon as typeof Vault;
        return <button className="quick-item" key={String(page)} onClick={() => open(page as Page)}><ItemIcon size={17}/>{String(title)}<ArrowUpRight size={15}/></button>;
      })}</section>
    </div>
    <section className="panel"><div className="panel-title"><div><h2>Recent activity</h2><p>Your latest ledger entries</p></div><button className="text-btn" onClick={() => open('Transaction History')}>View all <ArrowRight size={15}/></button></div><Ledger items={items.slice(0, 4)} compact demo={address === demoAddress}/></section>
  </>;
}

export function Ledger({ items, compact = false, demo, receipt }: {items: Activity[]; compact?: boolean; demo: boolean; receipt?: (item: Activity) => void}) {
  if (!items.length) return <Empty title="No matching activity">Confirmed transactions and status updates appear here.</Empty>;
  return <div className="table-wrap"><table><thead><tr><th>Type</th><th>Amount</th>{!compact && <><th>Sender</th><th>Receiver</th></>}<th>Time</th><th>Status</th>{!compact && <><th>{demo ? 'Reference' : 'Hash'}</th><th>Network</th></>}</tr></thead>
  <tbody>{items.map(item => <tr key={item.id}><td><span className="row-type">{item.type === 'Deposit' ? <ArrowDown size={15}/> : item.type === 'Withdrawal' ? <ArrowUp size={15}/> : <Send size={15}/>} {item.type}</span>{item.label && <small className="row-label">{item.label}</small>}{receipt && <button type="button" className="text-btn receipt-link" onClick={() => receipt(item)}>View receipt</button>}</td><td className="mono">{format(item.amount)} PC</td>
  {!compact && <><td><Clip value={item.from}/></td><td><Clip value={item.to}/></td></>}<td><time dateTime={new Date(item.time).toISOString()}>{compact ? date(item.time) : new Date(item.time).toLocaleString()}</time></td><td><span className={'pill '+(item.status === 'Confirmed' ? 'ok' : item.status === 'Pending' ? 'wait' : 'error')}>{item.status}</span></td>{!compact && <><td>{item.hash ? <Clip value={item.hash}/> : '—'}</td><td>{demo ? 'Demo' : 'Hardhat'}</td></>}</tr>)}</tbody></table></div>;
}
export function History({ items, attempts, demo, follow }: {items: Activity[]; attempts: TransactionAttempt[]; demo: boolean; follow?:(id:string)=>void}) {
  const [filter, setFilter] = useState('All');
  const [receiptId, setReceiptId] = useState<string>();
  const [attemptId, setAttemptId] = useState<string>();
  const receipt = items.find(item => item.id === receiptId || Boolean(item.hash && item.hash === receiptId));
  const attempt = attempts.find(item => item.id===attemptId);
  const label = (item:TransactionAttempt) => item.label || item.operation;
  const options = ['All', 'Deposits', 'Withdrawals', 'Transfers', 'Attempts'];
  const matches = (operation:string) => filter === 'All' || (filter === 'Transfers' && operation.endsWith('transfer')) || operation + 's' === filter;
  const filtered = items.filter(item => matches(item.type));
  const visibleAttempts = attempts.filter(item=>
    (item.stage!=='confirmed'||item.sandbox||item.operation==='Token approval') && (filter==='Attempts'||matches(item.operation)));
  const related = receipt?.relatedHash && items.find(item => item.hash === receipt.relatedHash);
  return <>
    <PageHead section="TRANSACTION JOURNAL" title="Multiverse Ledger">{demo?'Inspect simulator receipts and Relay Station runs.':'Inspect Hardhat receipts, attempts, and approvals.'}</PageHead>
    <section className="panel">
      <div className="tabs" aria-label="Transaction filters">{options.map(name=><button key={name} aria-pressed={filter===name} onClick={()=>setFilter(name)}>{name}</button>)}</div>
      {filter!=='Attempts' && <Ledger items={filtered} demo={demo} receipt={item=>setReceiptId(item.id)}/>}
    </section>
    {(visibleAttempts.length>0 || filter==='Attempts') && <section className="panel">
      <h2>{demo?'Attempts and Relay Station runs':'Attempts and token approvals'}</h2>
      {visibleAttempts.length ? <ul className="review-list">{visibleAttempts.map(item=><li key={item.id}>
        <div><strong>{label(item)}</strong><small>{item.sandbox?'Relay Station · ':''}{format(BigInt(item.amount))} PC · {new Date(item.time).toLocaleString()}</small></div>
        <span className={'pill '+(item.stage==='confirmed'?'ok':terminal.has(item.stage)?'error':'wait')}>{stageNames[item.stage]}</span>
        <button className="btn secondary" onClick={()=>setAttemptId(item.id)} aria-label={'Inspect '+label(item)}>Inspect</button>
      </li>)}</ul>:<Empty title="No recorded attempts">Pending and unsuccessful transactions can be inspected here.</Empty>}
    </section>}
    {receipt && <TransferReceipt key={receipt.id} item={receipt} demo={demo} follow={follow} openRelated={related?()=>setReceiptId(related.id):undefined} close={()=>setReceiptId(undefined)}/>}
    {attempt && <Modal title={attempt.operation==='Token approval'?'Token approval':'Transaction attempt'} close={()=>setAttemptId(undefined)}><div className="docs">
      <h3>{label(attempt)} · {stageNames[attempt.stage]}</h3>
      <p>{attempt.sandbox?'Relay Station · ':''}{demo?'Simulated network':'Local Hardhat'}</p>
      <p>{typeof attempt.lastEvent.payload.reason==='string'?attempt.lastEvent.payload.reason:attempt.lastEvent.explanation}</p>
      {attempt.hash && <Clip value={attempt.hash}/>}
      <EventReplay key={attempt.id} transactionId={attempt.id}/>
      {follow && <button className="btn secondary" onClick={()=>follow(attempt.id)}>Follow in Nexus</button>}
    </div></Modal>}
  </>;
}
export function Battle({ data, xp }: {data: Snapshot; xp?: number}) {
  if (xp !== undefined) {
    const next = trainingRanks.find(rank => rank.xp > xp);
    const ratio = Math.min(100, xp / trainingRanks[trainingRanks.length - 1].xp * 100);
    return <><PageHead section="LAB PROGRESSION" title="Lab Progress">Vault deposits determine Lab Rating. Practice objectives determine your demo operator rank.</PageHead>
      <div className="split"><section className="panel power">
        <div className="power-circle" style={{background:'var(--metal-edge)'}}><div><Zap/><strong><Value amount={data.deposited * 5n}/></strong><span>LAB RATING</span></div></div>
        <h2>{presentation(trainingRank(xp).name)}</h2><p>{xp} XP · <Value amount={data.deposited}/> PC deposited</p>
        <div className="meter" role="progressbar" aria-label="Training progress" aria-valuenow={Math.round(ratio)}><span style={{width:ratio+'%'}}/></div>
        <small>{next ? next.xp-xp + ' XP until ' + presentation(next.name) : 'All training ranks reached'}</small>
      </section><section className="panel"><div className="panel-title"><h2>Training milestones</h2></div>
        <div className="milestones">{trainingRanks.map((rank,index) => <div key={rank.name} className={rank.name === trainingRank(xp).name ? 'current' : ''}><span>{index+1}</span><strong>{presentation(rank.name)}</strong><small>{rank.xp} XP</small></div>)}</div>
      </section></div>
    </>;
  }
  const rank = rankOf(data.deposited);
  const next = thresholds[rank + 1];
  const floor = thresholds[rank];
  const ratio = next ? Math.min(100, Math.max(0, (number(data.deposited) - floor) / (next - floor) * 100)) : 100;
  return <><PageHead section="LAB PROGRESSION" title="Lab Progress">Your vault deposits determine your Lab Rating and current rank.</PageHead><div className="split"><section className="panel power"><div className="power-circle" style={{background:'conic-gradient(var(--portal) '+ratio+'%, var(--scope-grid) 0)'}}><div><Zap/><strong><Value amount={data.deposited * 5n}/></strong><span>LAB RATING</span></div></div><h2>{ranks[rank]}</h2><p><Value amount={data.deposited}/> PC deposited × 5</p><div className="meter" role="progressbar" aria-label="Progress to next rank" aria-valuenow={Math.round(ratio)}><span style={{width:ratio+'%'}}/></div><small>{next ? format(BigInt(next) * UNIT - data.deposited) + ' PC until ' + ranks[rank + 1] : 'Highest rank reached'}</small></section><section className="panel"><div className="panel-title"><h2>Rank milestones</h2><Flame size={20}/></div><div className="milestones">{ranks.map((name,index) => <div key={name} className={index === rank ? 'current' : ''}><span>{String(index+1).padStart(2,'0')}</span><strong>{name}</strong><small>{thresholds[index].toLocaleString()}+ PC</small></div>)}</div></section></div></>;
}

const instruments = [
  {name:'Vector Prism', type:'SIGNING', evolve:'Spectrum Array', text:'A reference instrument for tracing a signed intent from its digest to its recovered signer.', color:'gold'},
  {name:'Echo Probe', type:'RELAY', evolve:'Echo Array', text:'A reference instrument for following peer-to-peer messages and duplicate hashes.', color:'blue'},
  {name:'Phase Anchor', type:'CONSENSUS', evolve:'Anchor Array', text:'A reference instrument for comparing proposal votes, quorum and block inclusion.', color:'mint'}
];
export function Dex({ demo, local, xp, badgeCount, choose }: {demo: Demo; local: boolean; xp: number; badgeCount: number; choose: (index: number) => void}) {
  const [flipped,setFlipped] = useState<number|null>(null);
  const evolved = xp >= 75 && badgeCount >= 2;
  return <><PageHead section="REFERENCE INSTRUMENTS" title="Interdimensional Archive">Select an instrument for your simulator session and inspect its research notes.</PageHead>{local && <div className="notice">Instrument selection belongs to the simulator session.</div>}<div className="dex-grid">{instruments.map((entry,index) => {
    const unlocked = !local && demo.starter === index;
    const reveal = flipped === index;
    return <article className="panel creature" key={entry.name}><motion.button className={'specimen '+entry.color} aria-pressed={reveal} aria-label={reveal ? 'Research notes · Show instrument for '+entry.name : 'Open research notes for '+entry.name} onClick={() => setFlipped(reveal ? null : index)} whileTap={{scale:.97}}><motion.div aria-hidden="true" key={String(reveal)} initial={{rotateY:45,opacity:0}} animate={{rotateY:0,opacity:1}}>{reveal ? <p>{entry.text}</p> : <Sprite index={index} locked={!unlocked} evolved={unlocked && evolved}/>}</motion.div><small>{reveal ? 'RESEARCH NOTES' : 'OPEN RESEARCH NOTES'}</small></motion.button><div className="creature-title"><h2>{unlocked && evolved ? entry.evolve : entry.name}</h2><span className={'pill '+entry.color}>{entry.type}</span></div><p>{unlocked&&evolved?'Calibrated':'Standard'} · {unlocked?xp:0} XP</p><p>{entry.text}</p><p className="unlock-condition"><Lock size={13}/> {unlocked ? (evolved?'Calibration complete':'Calibration requires 75 XP and two milestones'):'Available in simulation'}</p>{!local && demo.starter===-1 && <button className="btn secondary" onClick={()=>choose(index)}>Select {entry.name}</button>}</article>;
  })}</div></>;
}
export function Rewards() {
  return <><PageHead section="RESERVE LAB" title="Research Reserve">Explore how a separate, finite token pool could reward sustained participation.</PageHead><div className="notice"><Lock size={18}/> Preview mode. Reward accounting and claims are disabled.</div><section className="panel reward"><div className="feature-icon gold"><Trophy/></div><h2>Research reward pool</h2><div className="data-grid">{[['Educational reserve','Unfunded'],['Eligibility','Preview only'],['Pending rewards','—'],['Last claim','—']].map(([name,value]) => <div key={name}><small>{name}</small><strong>{value}</strong></div>)}</div><p>A future implementation would checkpoint eligible balance changes, count time at each balance, and deduct claims from a preallocated PC reserve held separately from deposits.</p></section></>;
}
export function Achievements({ earned, demo }: {earned: Trainer['earned']; demo: boolean}) {
  const badgeList = demo ? trainingBadges : badges;
  return <><PageHead section="BADGE CASE" title="Research Milestones">{earned.filter(Boolean).length} of {badgeList.length} badges earned.</PageHead><div className="badge-grid">{badgeList.map((badge,index) => {
    const Icon = badgeIcons[index];
    return <article key={badge.title} className={'panel badge-card '+(!earned[index] ? 'locked' : '')}><span className="badge-medal" style={{color:badge.color}}><Icon size={27}/></span><h2>{badge.title}</h2><p>{badge.detail}</p><small>{earned[index] ? 'Earned ' + date(earned[index]!) : 'Locked'}</small></article>;
  })}</div></>;
}
export function Leaderboard({ trainer, demo }: {trainer: Trainer; demo: Demo}) {
  const examples = [{name:'Nova',address:demoPeer,badges:4},{name:'Rune',address:runeAddress,badges:2},{name:'Ashen',address:ashenAddress,badges:6}]
    .map(player => ({...player,deposit:demo.peerVault[player.address] ?? 0n}));
  const players = [...examples,{name:'You',address:demoAddress,deposit:demo.deposited,badges:trainer.address === demoAddress ? trainer.earned.filter(Boolean).length : 0}].sort((a,b) => a.deposit === b.deposit ? 0 : a.deposit > b.deposit ? -1 : 1);
  const local = trainer.address !== demoAddress;
  return <><PageHead section="PEER RECORDS" title="Peer Records">Demo operators are ranked by Lab Rating from their vault balances. {local && 'Your connected operator appears separately below.'}</PageHead>
    <section className="panel"><div className="table-wrap" tabIndex={0} role="region" aria-label="Operator records"><table><thead><tr><th>Place</th><th>Operator</th><th>Lab rating</th><th>Badges</th></tr></thead><tbody>{players.map((player,index) =>
      <tr className={player.address === demoAddress && !local ? 'you' : ''} key={player.address}>
        <td className="mono">{String(index+1).padStart(2,'0')}</td>
        <td><div className="player"><Sprite kind="trainer"/><div><strong>{local && player.name==='You' ? 'Demo operator' : player.name}</strong><small className="mono">{short(player.address)}</small></div></div></td>
        <td>{format(player.deposit * 5n)} pts</td><td>{player.badges}</td>
      </tr>)}{local && trainer.address && <tr className="you"><td>—</td><td>You <Clip value={trainer.address}/></td><td>{format(trainer.data.deposited*5n)} pts</td><td>{trainer.earned.filter(Boolean).length}</td></tr>}</tbody></table></div></section>
    <section className="panel"><div className="panel-title"><h2>Demo destination balances</h2></div><div className="table-wrap" tabIndex={0} role="region" aria-label="Demo destination balances"><table><thead><tr><th>Destination</th><th>Wallet</th><th>Vault</th></tr></thead>
      <tbody>{demoDestinations.map(place => <tr key={place.address}><th scope="row">{place.name}</th><td>{format(demo.peerWallet[place.address] ?? 0n)} PC</td><td>{format(demo.peerVault[place.address] ?? 0n)} PC</td></tr>)}</tbody>
    </table></div></section>
  </>;
}
export function Explorer({ data, session, demo, networks, scholar, guide }: {data: Snapshot; session: LocalState|null; demo: boolean; networks?: SimulatedNetworks; scholar: () => void; guide?: ReactNode}) {
  const [expanded,setExpanded] = useState(false);
  const [ledger,setLedger]=useState<'campaign'|'relay'>('campaign');
  const [transaction,setTransaction]=useState<string>();
  const live = !demo && session;
  if (demo) {
    const selected=networks?.[ledger];
    return <><PageHead section="CHAIN CONSOLE" title="Reality Scanner">Inspect blocks produced by the simulator and trace the transactions they contain.</PageHead>
      {guide}
      <section className="panel"><div className="panel-title"><h2>Simulated network</h2><Proof status={data.solvent}/></div>
        <div className="data-grid"><div><small>Chain ID</small><strong>{networks?.chainId??'—'}</strong></div>
          <div><small>Campaign token supply</small><strong>{format(data.supply)} PC</strong></div>
          <div><small>Campaign vault deposits</small><strong>{format(data.total)} PC</strong></div></div>
      </section>
      <section className="panel"><h2>Simulated blocks</h2>
        <div className="tabs explorer-tabs" aria-label="Simulation ledger">{(['campaign','relay'] as const).map(kind=><button key={kind} aria-pressed={ledger===kind} onClick={()=>setLedger(kind)}>{kind==='campaign'?'Campaign ledger':'Relay Station'}</button>)}</div>
        <p>Latest block · {selected?.height??0}</p>
        {selected?.blocks.length ? <div className="explorer-blocks">{selected.blocks.map(block=><details key={block.hash}>
          <summary>Block {block.height} · {block.transactions.length} transaction{block.transactions.length===1?'':'s'} · {block.voters.length} votes</summary>
          <dl className="receipt-details"><div><dt>Block hash</dt><dd><Clip value={block.hash}/></dd></div>
            <div><dt>Parent hash</dt><dd><Clip value={block.parentHash}/></dd></div>
            <div><dt>Quorum</dt><dd>{block.voters.length} votes · {block.quorum} required</dd></div>
            <div><dt>Voting peers</dt><dd>{block.voters.join(', ')}</dd></div></dl>
          <ul className="review-list">{block.transactions.map(entry=><li key={entry.hash}><Clip value={entry.hash}/>{entry.id && <button className="btn secondary" onClick={()=>setTransaction(entry.id!)}>Inspect transaction</button>}</li>)}</ul>
        </details>)}</div>:<Empty title="No blocks yet">{ledger==='relay'?'Run a successful scenario at Relay Station.':'Complete a campaign transfer or vault operation to form a block.'}</Empty>}
      </section>
      <section className="panel"><div className="panel-title"><h2>How a block forms</h2><button className="text-btn" onClick={()=>{setExpanded(!expanded);if(!expanded)scholar();}} aria-expanded={expanded}>{expanded?'Hide explanation':'Read explanation'}</button></div>
        {expanded && <p>A new simulated block records its parent, transaction hashes and the peers that voted. The Relay Station ledger is separate from campaign balances.</p>}</section>
      {transaction && <Modal title="Block transaction" close={()=>setTransaction(undefined)}><EventReplay transactionId={transaction}/></Modal>}
    </>;
  }
  const rows = [['Network', live ? 'Hardhat localhost' : 'Disconnected'], ['Chain ID', live ? String(live.chainId) : '—'], ['Latest block', live ? String(data.block) : '—'], ['Total token supply', live ? format(data.supply)+' PC' : '—'], ['Total recorded deposits', live ? format(data.total)+' PC' : '—'], ['Actual bank reserves', live ? format(data.reserves)+' PC' : '—'], ['Reward reserve','Disabled']];
  return <><PageHead section="CHAIN CONSOLE" title="Reality Scanner">Inspect the local deployment and verify the vault accounting invariant.</PageHead>{!live && <div className="notice">Connect to local Hardhat to query contracts, blocks, and actual reserves.</div>}<section className="panel"><div className="panel-title"><h2>Network &amp; contracts</h2>{live && <Proof status={data.solvent}/>}</div><div className="data-grid">{rows.map(([label,value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}<div><small>Portal Credit token contract</small>{live ? <Clip value={session.token}/> : '—'}</div><div><small>Citadel Bank vault contract</small>{live ? <Clip value={session.bank}/> : '—'}</div></div></section><section className="panel account-map"><div className="panel-title"><h2>Contract flow</h2><button className="text-btn" onClick={() => {setExpanded(!expanded); if (!expanded) scholar();}} aria-expanded={expanded}>{expanded ? 'Hide explanation' : 'Read explanation'}</button></div><div className="contract-flow"><span><Coins/> Portal Credit token · ERC-20</span><ArrowRight/><span><Vault/> Citadel Bank · Vault</span><ArrowRight/><span><Shield/> Reserve check</span></div>{expanded && <p>An operator approves an exact PC amount. The vault then calls transferFrom and records the deposit. A withdrawal reduces the recorded balance and sends PC back. Internal transfers update two balances without moving the underlying tokens. The vault is solvent when actual reserves are at least as large as recorded deposits.</p>}</section></>;
}
export function Docs({ explorer = false }: {explorer?: boolean}) {
  return <div className="docs"><p>Citadel Protocol is an educational simulator. PC is a fixed-supply practice token with no monetary value.</p><h3>{explorer ? 'Smart contracts' : 'Execution modes'}</h3>{explorer ? <><p><b>PokeCoin.sol</b> issues 1,000,000 PC at deployment using OpenZeppelin ERC-20. <b>PokeBank.sol</b> records deposits and checks that token reserves cover the vault ledger.</p><p>The Lab Rating is 5 points per deposited PC. The reward extension remains a preview.</p></> : <><p>FastAPI owns the simulation ledger and the local Hardhat connection.</p><p><code>npm run local</code> starts the frontend, backend, and isolated Hardhat chain.</p></>}<p>The backend uses a disposable Hardhat operator on chain <code>31337</code> at <code>http://127.0.0.1:8545</code>.</p></div>;
}
export const maxAmount = (value: bigint) => formatEther(value);
