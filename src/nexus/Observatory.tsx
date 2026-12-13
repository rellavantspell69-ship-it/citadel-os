import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { stageNames } from '../backend';
import { Maximize2, Orbit, RotateCcw, ZoomIn, ZoomOut } from '../InstrumentIcons';
import type { Frame } from './frame';
import { NexusPlateView } from './NexusPlateView';
import type { CameraAction, CameraCommand, VisualizationMode } from './view-controls';

const SpatialScene=lazy(()=>import('./NexusScene'));

class SceneBoundary extends Component<{onUnavailable:()=>void;children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onUnavailable();}
  render(){return this.state.failed?null:this.props.children;}
}

function canRenderSpatially() {
  try{
    const context=document.createElement('canvas').getContext('webgl2',{powerPreference:'low-power'});
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {return false;}
}

function VisualizationModeSelector({mode,change}:{mode:VisualizationMode;change:(mode:VisualizationMode)=>void}) {
  return <div className="nexus-mode" role="group" aria-label="Visualization mode">
    <button type="button" className="btn secondary" aria-pressed={mode==='3d'} onClick={()=>change('3d')}>3D observatory</button>
    <button type="button" className="btn secondary" aria-pressed={mode==='2d'} onClick={()=>change('2d')}>2D plate</button>
  </div>;
}

const cameraKeys: [CameraAction,string][]=[['fit','Fit network'],['focus','Focus selected'],['left','Orbit left'],['right','Orbit right'],['pan-left','Pan left'],['pan-right','Pan right']];

export function Observatory({frame,selected,select,compact,replaying,chain}:{frame:Frame;selected:string;select:(id:string)=>void;compact:boolean;replaying:boolean;chain?:number}) {
  const [supported,setSupported]=useState<boolean>();
  const [preferred,setPreferred]=useState<VisualizationMode>(compact?'2d':'3d');
  const [command,setCommand]=useState<CameraCommand>();
  const [full,setFull]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const monitor=useRef<HTMLElement>(null);
  const fullControl=useRef<HTMLButtonElement>(null);
  const reduced=Boolean(useReducedMotion()||document.documentElement.dataset.citadelMotion==='reduced');
  const mode=preferred==='3d'&&supported===true?'3d':'2d';
  const unavailable=useCallback(()=>setSupported(false),[]);

  useEffect(()=>{if(!compact) setSupported(canRenderSpatially());},[compact]);
  useEffect(()=>{
    const sync=()=>setFull(document.fullscreenElement===monitor.current);
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  useEffect(()=>{
    if(!expanded) return;
    const close=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){setExpanded(false);fullControl.current?.focus();}
    };
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[expanded]);
  function choose(next:VisualizationMode){
    if(next===preferred&&!(next==='3d'&&supported===false)) return;
    if(next==='3d'&&supported!==true) setSupported(canRenderSpatially());
    setPreferred(next);
    setCommand(undefined);
  }
  async function fullscreen(){
    if(expanded){setExpanded(false);return;}
    if(full){await document.exitFullscreen();return;}
    if(!monitor.current?.requestFullscreen){setExpanded(true);return;}
    try{await monitor.current.requestFullscreen();}
    catch{setExpanded(true);}
  }
  const origin=frame.origin==='simulation'?'SIMULATOR':'LOCAL HARDHAT';
  const fullLabel=full||expanded?'Exit fullscreen':'Fullscreen';
  const states={idle:'Idle',pending:'Pending',valid:'Validated / confirmed',failed:'Failure recorded',offline:'Offline'};
  return <section ref={monitor} className={'nexus-instrument nexus-observatory'+(expanded?' scope-expanded':'')} data-signal={frame.signal}>
    <header><div><Orbit size={17}/><strong>DIMENSIONAL OBSERVATORY</strong></div><span>{origin}{chain?' · '+chain:''}</span></header>
    {!compact&&<div className="scope-controls">
      <VisualizationModeSelector mode={mode} change={choose}/>
      <button ref={fullControl} type="button" className="btn secondary" onClick={()=>void fullscreen()}><Maximize2 size={15}/> {fullLabel}</button>
    </div>}
    {preferred==='3d'&&supported===false&&<p className="scope-fallback" role="status">WebGL 2 unavailable. The 2D plate is active.</p>}
    <div className="scope-glass">
      {mode==='3d'?<SceneBoundary onUnavailable={unavailable}>
        <Suspense fallback={<p className="scope-loading" role="status">Initializing the spatial detector…</p>}>
          <SpatialScene frame={frame} selected={selected} onSelect={select} command={command} reduced={reduced} onUnavailable={unavailable}/>
        </Suspense>
      </SceneBoundary>:<NexusPlateView frame={frame} selected={selected} onSelect={select} command={command}/>}
      <div className="scope-signal" data-state={frame.signal}><i aria-hidden="true"/>{frame.stage?stageNames[frame.stage]:states[frame.signal]}</div>
    </div>
    <dl className="nexus-telemetry" aria-label="Events in the current view">
      <div><dt>Events</dt><dd>{frame.eventCount}</dd></div>
      <div><dt>Peer receipts</dt><dd>{frame.origin==='simulation'?frame.receipts:'—'}</dd></div>
      <div><dt>Consensus votes</dt><dd>{frame.origin==='simulation'?frame.votes:'—'}</dd></div>
      <div><dt>View</dt><dd>{replaying?'Replay':'Live'}</dd></div>
    </dl>
    <div className="nexus-node-buttons" role="group" aria-label="Inspect a topology node">{frame.nodes.map(node=>
      <button key={node.id} type="button" aria-label={mode==='3d'?'Inspect '+node.label:undefined} aria-pressed={selected===node.id} onClick={()=>select(node.id)}>{node.label}</button>)}</div>
    <footer className="instrument-buttons scope-camera" aria-label="Topology controls">
      <button type="button" className="icon-btn" aria-label="Zoom in" onClick={()=>setCommand({action:'in'})}><ZoomIn size={17}/></button>
      <button type="button" className="icon-btn" aria-label="Zoom out" onClick={()=>setCommand({action:'out'})}><ZoomOut size={17}/></button>
      <button type="button" className="btn secondary" onClick={()=>setCommand({action:'reset'})}><RotateCcw size={14}/> Reset view</button>
      {cameraKeys.map(([action,label])=><button key={action} className="btn secondary" type="button" onClick={()=>setCommand({action})}>{label}</button>)}
    </footer>
  </section>;
}
