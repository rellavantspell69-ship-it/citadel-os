import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, ChevronLeft, Orbit, Send, Vault, Wallet, Zap } from './InstrumentIcons';
import { Modal } from './ui';
import { useBackend } from './backend';
import { errorMessage } from './domain';

const video = new URL('./tutorial-media/orientation.mp4', import.meta.url).href;
const poster = new URL('./tutorial-media/orientation-poster.webp', import.meta.url).href;

const chapters = ['Watch the introduction', 'Try the vault', 'Send Portal Credits', 'Track your progress'];

export function Tutorial({ close, replay, autoPlay, startMission }: { close: () => void; replay: boolean; autoPlay: boolean; startMission: () => void }) {
  const [step, setStep] = useState(0);
  const backend = useBackend();
  const [practice,setPractice] = useState<{wallet?:number;vault?:number}>();
  const [working,setWorking] = useState(false);
  const [problem,setProblem] = useState('');
  async function move(choice:string) {
    setWorking(true);
    try {setPractice(await backend.exercise('tutorial',choice));setProblem('');}
    catch(error){setProblem(errorMessage(error));}
    finally{setWorking(false);}
  }
  useEffect(()=>{void move('reset');},[]);
  const deposited = Boolean(practice?.vault);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  const last = step === chapters.length - 1;

  useEffect(() => {
    if (step !== previousStep.current) heading.current?.focus();
    previousStep.current = step;
  }, [step]);

  return <Modal title="Citadel OS orientation" close={close}>
    <div className="trainer-tutorial">
      <div className="tutorial-progress">
        <span className="pixel-tag"><i/> STEP {step + 1} OF {chapters.length}</span>
        <span className="tutorial-track" aria-hidden="true">
          {chapters.map((chapter, index) => <i key={chapter} className={index <= step ? 'filled' : ''}/>)}
        </span>
      </div>
      <section className="tutorial-step">
        <h3 ref={heading} tabIndex={-1}>{chapters[step]}</h3>
        {step === 0 && <div className="tutorial-video">
          <video controls playsInline autoPlay={autoPlay} muted={autoPlay} preload={autoPlay?'metadata':'none'} poster={poster} aria-label="How Citadel OS works" src={video}>Your browser does not support video playback.

          </video>
          {autoPlay&&<small>The introduction starts muted. Use the video controls to turn on narration.</small>}
          <button type="button" className="btn secondary" onClick={startMission}>Start guided first mission</button>
        </div>}
        {step === 1 && <>
          <p>Your wallet holds PC you can spend. Deposits move PC into your vault, and withdrawals move it back to your wallet.</p>
          <div className="tutorial-practice">
            <span className="pixel-tag">PRACTICE BALANCES</span>
            <dl className="tutorial-balances" aria-live="polite">
              <div><dt><Wallet size={14}/> Wallet</dt><dd>{practice?.wallet ?? '—'} PC</dd></div>
              <div><dt><Vault size={14}/> Vault</dt><dd>{practice?.vault ?? '—'} PC</dd></div>
            </dl>
            <button type="button" className="btn secondary" disabled={working||!practice} onClick={() => void move(deposited?'withdraw':'deposit')}>
              {deposited ? <ArrowUpFromLine size={16}/> : <ArrowDownToLine size={16}/>}
              {deposited ? 'Practice withdrawal' : 'Practice deposit'}
            </button>
            <small>Moves 50 sample PC. Your demo balances stay separate.</small>
            {problem && <p role="alert">{problem}</p>}
          </div>
        </>}
        {step === 2 && <>
          <p>Open <strong>Send Portal Credits</strong>, choose where the PC should come from, and enter the recipient and amount.</p>
          <div className="tutorial-options">
            <div><Wallet size={17}/><p><strong>Wallet to wallet</strong> sends PC from your wallet to theirs.</p></div>
            <div><Vault size={17}/><p><strong>Internal account</strong> moves deposited PC from your vault to theirs.</p></div>
          </div>
          <p><Send size={15}/> Review the recipient, network, amount, and any displayed fee before confirming.</p>
        </>}
        {last && <>
          <div className="tutorial-options">
            <div><Zap size={17}/><p>Each PC in your vault adds <strong>5 Lab Rating points</strong>. In the simulator, completing lessons earns XP and advances your operator rank.</p></div>
            <div><Orbit size={17}/><p>Select an instrument in the <strong>Interdimensional Archive</strong>, see what unlocks milestones in <strong>Research Milestones</strong>, and review your moves in <strong>Multiverse Ledger</strong>.</p></div>
          </div>
          <p>Try a small deposit from the dashboard and watch your Lab Rating change.</p>
        </>}
      </section>
      <div className="tutorial-actions">
        <button type="button" className="text-btn" onClick={close}>{replay ? 'Close tutorial' : 'Skip tutorial'}</button>
        <div className="tutorial-nav">
          {step > 0 && <button type="button" className="btn secondary" onClick={() => setStep(step - 1)}><ChevronLeft size={16}/> Back</button>}
          <button type="button" className="btn primary" onClick={last ? close : () => setStep(step + 1)}>
            {last ? (replay ? 'Finish tutorial' : 'Open Command Terminal') : step===0 ? 'Continue to practice' : 'Next'} <ArrowRight size={16}/>
          </button>
        </div>
      </div>
    </div>
  </Modal>;
}

