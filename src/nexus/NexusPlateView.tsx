import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { NexusGlyph, NexusPlate } from '../NexusGeometry';
import type { Frame, NodeKind } from './frame';
import type { CameraCommand } from './view-controls';
import { useEventCues } from './useEventCues';

const shapes = { wallet:'capsule',gateway:'gateway',peer:'planet',mempool:'discs',consensus:'radar',block:'contract',contract:'contract',receipt:'discs' } as const satisfies Record<NodeKind,string>;
const defaultView={scale:1,x:0,y:0,angle:0};

export function NexusPlateView({frame,selected,onSelect,command}:{frame:Frame;selected:string;onSelect:(id:string)=>void;command?:CameraCommand}) {
  const [view,setView]=useState(defaultView);
  const drag=useRef<{x:number;y:number;left:number;top:number}>();
  const current=useRef({frame,selected});
  current.current={frame,selected};

  useEffect(()=>{
    if(!command) return;
    const action=command.action;
    setView(previous=>{
      if(action==='fit'||action==='reset') return defaultView;
      if(action==='left'||action==='right') return {...previous,angle:previous.angle+(action==='left'?-22.5:22.5)};
      if(action==='in'||action==='out') return {...previous,scale:Math.max(.6,Math.min(2.8,previous.scale*(action==='in'?1.2:1/1.2)))};
      if(action==='pan-left'||action==='pan-right') return {...previous,x:previous.x+(action==='pan-left'?55:-55)};
      const target=current.current.frame.nodes.find(node=>node.id===current.current.selected);
      return target?{scale:1.7,x:(370-target.plate[0])*1.7,y:(205-target.plate[1])*1.7,angle:0}:previous;
    });
  },[command]);

  function move(event:PointerEvent<SVGSVGElement>) {
    if(!drag.current) return;
    const rec=event.currentTarget.getBoundingClientRect();
    const ratio=Math.max(740/rec.width,410/rec.height);
    const at=drag.current;
    setView(previous=>({...previous,x:at.left+(event.clientX-at.x)*ratio,y:at.top+(event.clientY-at.y)*ratio}));
  }

  const points=new Map(frame.nodes.map(node=>[node.id,node.plate]));
  const {packets,wave}=useEventCues(frame);
  const waveAt=points.get(wave?.type==='block.formed'?'consensus':'gateway')??[370,205];
  return <svg className="nexus-graph nexus-plate-stage" data-view="2d" viewBox="0 0 740 410" role="group" aria-label={frame.origin==='local_evm'?'Local Hardhat topology':'Simulator topology'}
    data-visual-state={frame.branches?'branches':frame.signal}
    onPointerDown={event=>{
      if((event.target as Element).closest('[data-node]')) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current={x:event.clientX,y:event.clientY,left:view.x,top:view.y};
    }}
    onPointerMove={move} onPointerUp={()=>{drag.current=undefined;}} onPointerCancel={()=>{drag.current=undefined;}}>
    <NexusPlate local={frame.origin==='local_evm'}/>
    <g transform={'translate('+view.x+' '+view.y+') translate(370 205) scale('+view.scale+') rotate('+view.angle+') translate(-370 -205)'}>
      {frame.connections.map(connection=>{
        const a=points.get(connection.from), b=points.get(connection.to);
        if(!a||!b) return null;
        const mid=Math.round((a[0]+b[0])/2);
        const route='M'+a[0]+' '+a[1]+' H'+(mid-13)+' L'+(mid+13)+' '+b[1]+' H'+b[0];
        const start=connection.received?.seq;
        return <g key={connection.id}><path d={route} className={'graph-edge edge-'+connection.kind+' edge-'+connection.signal}/>
          {start!==undefined&&packets.has(start)&&<g key={start} className="packet-dot"><path d="m-7 0 7-4 7 4-7 4Z"/><circle r="10"/><animateMotion dur=".52s" fill="freeze" path={route}/></g>}
        </g>;
      })}
      {frame.nodes.map(node=>{
        const [x,y]=node.plate;
        const selectedNode=selected===node.id;
        return <g key={node.id} data-node={node.id} tabIndex={0} role="button" aria-label={'Inspect '+node.label} aria-pressed={selectedNode}
          className={'graph-node node-'+node.kind+' state-'+node.signal+(selectedNode?' selected':'')} transform={'translate('+x+' '+y+')'}
          onClick={()=>onSelect(node.id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect(node.id);}}}>
          <rect x="-37" y="-36" width="74" height="90" fill="transparent" aria-hidden="true"/>
          <path className="node-reticle" d="M-36-25v-10h10m52 0h10v10m0 50v10H26m-52 0h-10V25"/>
          <NexusGlyph kind={node.signal==='offline'?'fragment':shapes[node.kind]} active={node.signal==='pending'} peer={node.id}/>
          {node.events.some(event=>event.type==='consensus.vote'&&event.payload.node===node.id)&&<path className="vote-mark" d="m23-30 4 4 7-9"/>}
          <text y="49" textAnchor="middle" className={node.kind==='block'?'block-label':undefined}>{node.label}</text>
        </g>;
      })}
      {wave&&<g className={'block-wave '+(frame.signal==='failed'?'failure-wave':'')} key={wave.seq} transform={'translate('+waveAt[0]+' '+waveAt[1]+')'}><circle r="45"/><circle r="53"/></g>}
    </g>
  </svg>;
}
