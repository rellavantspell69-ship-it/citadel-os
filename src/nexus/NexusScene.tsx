import { useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { CameraController } from './CameraController';
import { EventAnimationController, GeometryLibrary, NetworkConnection, NetworkNode, OrbitalGrid, screenColor } from './scene-parts';
import type { Frame } from './frame';
import type { CameraCommand } from './view-controls';
import { useEventCues } from './useEventCues';

type SceneProps={frame:Frame; selected:string; onSelect:(node:string)=>void; command?:CameraCommand; reduced:boolean; onUnavailable:()=>void};

function AdaptiveResolution() {
  const factor=useThree(state=>state.performance.current);
  const initial=useThree(state=>state.viewport.initialDpr);
  const setDpr=useThree(state=>state.setDpr);
  useEffect(()=>setDpr(Math.max(1,initial*factor)),[factor,initial,setDpr]);
  return null;
}

function WebGLMonitor({onUnavailable}:{onUnavailable:()=>void}) {
  const gl=useThree(state=>state.gl);
  useEffect(()=>{
    const canvas=gl.domElement;
    const lost=(event:Event)=>{event.preventDefault();onUnavailable();};
    canvas.addEventListener('webglcontextlost',lost);
    return ()=>canvas.removeEventListener('webglcontextlost',lost);
  },[gl,onUnavailable]);
  return null;
}

function Scene({frame,selected,onSelect,command,reduced,onUnavailable}:SceneProps) {
  const points=new Map(frame.nodes.map(node=>[node.id,node.point]));
  const cues=useEventCues(frame);
  return <>
    <color attach="background" args={[screenColor]}/>
    <fog attach="fog" args={[screenColor,18,52]}/>
    <AdaptiveResolution/>
    <WebGLMonitor onUnavailable={onUnavailable}/>
    <CameraController nodes={frame.nodes} selected={selected} command={command} reduced={reduced}/>
    <OrbitalGrid/>
    {frame.connections.map(connection=>{
      const start=points.get(connection.from),end=points.get(connection.to);
      return start&&end?<NetworkConnection key={connection.id} connection={connection} start={start} end={end} active={connection.received!==undefined&&cues.packets.has(connection.received.seq)} reduced={reduced}/>:null;
    })}
    {frame.nodes.map(node=><NetworkNode key={node.id} node={node} selected={node.id===selected} select={onSelect}/>)}
    <EventAnimationController event={cues.wave} frame={frame} reduced={reduced}/>
  </>;
}

export default function NexusScene(props:SceneProps) {
  return <div className="nexus-canvas" data-view="3d" aria-hidden="true">
    <Canvas frameloop="demand" dpr={[1,1.5]} performance={{min:.65,debounce:250}} camera={{position:[1.9,4,14],fov:47,near:.1,far:115}}
      gl={{alpha:false,antialias:true,powerPreference:'low-power'}}>
      <GeometryLibrary><Scene {...props}/></GeometryLibrary>
    </Canvas>
    <div className="scope-annotations"><span>NX-06 / SPATIAL PLATE</span><span>DISPLAY COORDINATES</span></div>
  </div>;
}
