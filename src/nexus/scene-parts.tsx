import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, SphereGeometry, CubicBezierCurve3, Line, LineBasicMaterial, LineDashedMaterial, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3 } from 'three';
import type { Connection, Frame, Node, Point } from './frame';
import type { NetworkEvent } from '../backend';

const ink={idle:'#90ced3',pending:'#ffca77',valid:'#bafa82',failed:'#ff8c81',offline:'#ff9184',purple:'#c5a7ff',mesh:'#407d8d'};
const axis = new Vector3(0,0,1);

function makeGeometry(){
  return {planet:new SphereGeometry(1,14,10), selectable:new SphereGeometry(1.05,8,6), cube:new BoxGeometry(1,1,1)};
}
const GeometryContext=createContext<ReturnType<typeof makeGeometry>|null>(null);

export function GeometryLibrary({children}:{children:ReactNode}) {
  const geometry=useMemo(makeGeometry,[]);
  useEffect(()=>()=>Object.values(geometry).forEach(item=>item.dispose()),[geometry]);
  return <GeometryContext.Provider value={geometry}>{children}</GeometryContext.Provider>;
}

export function Label({text, point, tint='#d4eaed', width=2}:{text:string;point:Point;tint?:string;width?:number}) {
  const [texture,setTexture]=useState<CanvasTexture>();
  useEffect(()=>{
    const image=document.createElement('canvas');
    image.width=384;image.height=64;
    const context=image.getContext('2d');
    if(!context) return;
    context.textAlign='center';
    context.textBaseline='middle';
    context.font='40px monospace';
    context.fillStyle='#091720';
    context.fillRect(4,8,376,47);
    context.strokeStyle='#517181';
    context.beginPath();
    context.moveTo(4,13);context.lineTo(4,8);context.lineTo(18,8);
    context.moveTo(366,55);context.lineTo(380,55);context.lineTo(380,50);context.stroke();
    context.fillStyle=tint;
    context.fillText(text.toUpperCase(),192,33,358);
    const map=new CanvasTexture(image);
    map.colorSpace=SRGBColorSpace;
    setTexture(map);
    return ()=>map.dispose();
  },[text,tint]);
  return texture?<sprite position={point} scale={[width,width/6,1]}><spriteMaterial map={texture} transparent depthWrite={false}/></sprite>:null;
}

function Ring({radius,rotation,color,opacity=1,thickness=.016}:{radius:number;rotation?:Point;color:string;opacity?:number;thickness?:number}) {
  return <mesh rotation={rotation}>
    <torusGeometry args={[radius,thickness,5,52]}/><meshBasicMaterial color={color} opacity={opacity} transparent={opacity<1} depthWrite={opacity===1}/>
  </mesh>;
}

function NodeGeometry({node,tint}:{node:Node;tint:string}) {
  const geometry=useContext(GeometryContext)!;
  if(node.kind==='gateway') return <>
    <Ring radius={.84} rotation={[.15,.3,.1]} color={tint} thickness={.04}/>
    <Ring radius={.65} rotation={[.45,-.35,0]} color={tint}/>
    <Ring radius={.49} rotation={[-.65,.35,0]} color={tint} opacity={.7}/>
    <mesh rotation={[0,.35,Math.PI/4]}><octahedronGeometry args={[.24]}/><meshBasicMaterial color={tint} wireframe/></mesh>
  </>;
  if(node.kind==='wallet') return <group rotation={[0,.1,Math.PI/2]}>
    <mesh><capsuleGeometry args={[.43,.95,3,10]}/><meshBasicMaterial color={tint} wireframe/></mesh>
    {[-.46,.46].map(y=><group key={y} position={[0,y,0]}><Ring radius={.48} rotation={[Math.PI/2,0,0]} color={tint} thickness={.035}/></group>)}
  </group>;
  if(node.kind==='peer') return <group rotation={[.4,node.id==='north'?-.55:.6,.4]}>
    <mesh scale={.65} geometry={geometry.planet}><meshBasicMaterial color={tint} wireframe opacity={.8} transparent depthWrite={false}/></mesh>
    <Ring radius={.88} rotation={[1.25,.1,.1]} color={tint} opacity={.75}/>
  </group>;
  if(node.kind==='mempool') return <group rotation={[.24,.16,.1]}>
    {[-.45,-.14,.17,.48].map(y=><group key={y} position={[0,y,0]}><Ring radius={.68} rotation={[Math.PI/2,0,0]} color={tint} thickness={.037}/>
      <mesh><cylinderGeometry args={[.61,.61,.08,14,1,true]}/><meshBasicMaterial color={tint} wireframe opacity={.5} transparent depthWrite={false}/></mesh>
    </group>)}
  </group>;
  if(node.kind==='consensus') return <>
    <mesh rotation={[.16,.36,0]}><icosahedronGeometry args={[.83]}/><meshBasicMaterial color={tint} wireframe/></mesh>
    <mesh scale={.4}><octahedronGeometry args={[1]}/><meshBasicMaterial color={tint} wireframe/></mesh>
    <Ring radius={1} rotation={[.43,.44,0]} color={tint} opacity={.6}/>
  </>;
  return <group rotation={[.25,.45,.12]}>
    <mesh scale={node.kind==='receipt'?[.75,1,.34]:[.96,.96,.96]} geometry={geometry.cube}><meshBasicMaterial color={tint} wireframe/></mesh>
    <mesh position={node.kind==='block'?[.66,.47,-.13]:[0,0,0]} scale={.55} geometry={geometry.cube}><meshBasicMaterial color={tint} wireframe opacity={.66} transparent/></mesh>
    {node.kind==='contract'&&[-.45,.45].map(x=><mesh key={x} position={[x,-.61,0]}><cylinderGeometry args={[.12,.12,.29,6]}/><meshBasicMaterial color={tint}/></mesh>)}
  </group>;
}

export function NetworkNode({node,selected,select}:{node:Node;selected:boolean;select:(id:string)=>void}) {
  const geometry=useContext(GeometryContext)!;
  const tint=node.signal!=='idle'?ink[node.signal]:node.kind==='gateway'?ink.valid:
    ['mempool','consensus','block'].includes(node.kind)?ink.purple:ink.idle;
  return <group position={node.point}>
    <NodeGeometry node={node} tint={tint}/>
    {(selected||node.signal==='offline')&&<Ring radius={1.01} color={selected?'#f5e3ae':ink.offline} thickness={.021} opacity={.82}/>}
    <Label text={node.label} point={[0,-1.05,0]} tint={tint} width={node.kind==='block'?2.5:1.95}/>
    <mesh geometry={geometry.selectable} onClick={event=>{event.stopPropagation();if(event.delta<6)select(node.id);}}>
      <meshBasicMaterial visible={false}/>
    </mesh>
  </group>;
}

export function OrbitalGrid() {
  return <group>
    <gridHelper args={[36,34,'#577889','#244550']} position={[0,-3.05,0]}/>
    <group position={[0,-2.94,0]}>
      {[3.8,6.8,9.4].map(radius=><Ring key={radius} radius={radius} rotation={[Math.PI/2,0,0]} color={ink.mesh} opacity={.38}/>)}
    </group>
    <Ring radius={7.8} rotation={[.51,.23,.16]} color={ink.mesh} opacity={.27}/>
    <Label text="X / RELAY AXIS" point={[-3.6,-3.0,1.0]} tint="#9cb9c4" width={2.7}/>
    <Label text="Z / DEPTH PLANE" point={[3.8,-3.0,1.0]} tint="#9cb9c4" width={2.7}/>
  </group>;
}

export function NetworkConnection({connection,start,end,active,reduced}:{connection:Connection;start:Point;end:Point;active:boolean;reduced:boolean}) {
  const curve=useMemo(()=>{
    const a=new Vector3(...start), b=new Vector3(...end);
    const rise=connection.kind==='relay'?.38:.12;
    const mid1=a.clone().lerp(b,.35).addScaledVector(axis,rise);
    const mid2=a.clone().lerp(b,.65).addScaledVector(axis,rise);
    return new CubicBezierCurve3(a,mid1,mid2,b);
  },[start,end,connection.kind]);
  const line=useMemo(()=>{
    const dashed=connection.signal==='offline'||connection.kind==='concept'||connection.kind==='proposal';
    const color=connection.signal==='offline'?ink.offline:connection.signal==='received'?ink.valid:connection.kind==='proposal'?ink.purple:'#71aeb8';
    const attributes={color,transparent:true,opacity:connection.signal==='idle'?.46:.87,depthWrite:false};
    return new Line(new BufferGeometry().setFromPoints(curve.getPoints(24)),dashed?
      new LineDashedMaterial({...attributes,dashSize:.18,gapSize:.13}):new LineBasicMaterial(attributes)).computeLineDistances();
  },[curve,connection.kind,connection.signal]);
  useEffect(()=>()=>{line.geometry.dispose();line.material.dispose();},[line]);
  return <>
    <primitive object={line}/>
    {active && !reduced && <TransactionParticle key={connection.received?.seq} curve={curve}/>}
  </>;
}

function TransactionParticle({curve}:{curve:CubicBezierCurve3}) {
  const dot=useRef<Mesh>(null);
  const elapsed=useRef(0);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>invalidate(),[invalidate]);
  useFrame((_,delta)=>{
    const object=dot.current;
    if(!object||elapsed.current>=.52) return;
    elapsed.current+=Math.min(delta,.06);
    curve.getPoint(Math.min(1,elapsed.current/.52),object.position);
    object.visible=elapsed.current<.52;
    if(object.visible) invalidate();
  });
  return <mesh ref={dot} position={curve.v0}><sphereGeometry args={[.09,10,8]}/><meshBasicMaterial color="#e3ff94"/></mesh>;
}

function EventWave({point,tint}:{point:Point;tint:string}) {
  const ring=useRef<Mesh>(null);
  const elapsed=useRef(0);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>invalidate(),[invalidate]);
  useFrame((_,delta)=>{
    const object=ring.current;
    if(!object||elapsed.current>=.62) return;
    elapsed.current+=Math.min(delta,.06);
    const amount=Math.min(1,elapsed.current/.62);
    object.scale.setScalar(.56+amount*1.85);
    (object.material as MeshBasicMaterial).opacity=(1-amount)*.8;
    if(amount<1) invalidate();
  });
  return <mesh ref={ring} position={point}>
    <torusGeometry args={[1,.016,5,56]}/><meshBasicMaterial color={tint} transparent depthWrite={false}/>
  </mesh>;
}

export function EventAnimationController({event,frame,reduced}:{event?:NetworkEvent;frame:Frame;reduced:boolean}) {
  if(!event||reduced) return null;
  const validation=event.stage==='validated';
  const failure=event.stage&&['rejected','dropped','reverted','unknown'].includes(event.stage);
  if(!validation&&!failure&&event.type!=='block.formed') return null;
  const point=frame.nodes.find(node=>node.id===(validation?'gateway':failure?'wallet':'consensus'))?.point??[0,0,0];
  return <EventWave key={event.seq} point={point} tint={failure?ink.failed:ink.valid}/>;
}

export const screenColor=new Color('#0b1a28');
