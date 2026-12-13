import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Spherical, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Node } from './frame';
import type { CameraCommand } from './view-controls';

export function CameraController({nodes, selected, command, reduced}:{nodes:Node[];selected:string;command?:CameraCommand;reduced:boolean}) {
  const {camera,gl,invalidate,size,performance}=useThree();
  const controller=useRef<OrbitControls>();
  const flight=useRef<{eye:Vector3;target:Vector3}>();
  const scene=useRef({nodes,selected});
  scene.current={nodes,selected};

  useEffect(()=>{
    const control=new OrbitControls(camera,gl.domElement);
    control.minDistance=2;
    control.maxDistance=90;
    control.maxPolarAngle=Math.PI*.91;
    control.enableDamping=!reduced;
    control.dampingFactor=.13;
    const stop=()=>{flight.current=undefined;performance.regress();};
    const changed=()=>invalidate();
    control.addEventListener('change',changed);
    control.addEventListener('start',stop);
    controller.current=control;
    return ()=>{
      controller.current=undefined;
      control.removeEventListener('change',changed);
      control.removeEventListener('start',stop);
      control.dispose();
    };
  },[camera,gl,invalidate,performance.regress]);
  useEffect(()=>{
    if(controller.current) controller.current.enableDamping=!reduced;
    if(reduced) invalidate();
  },[reduced,invalidate]);

  const fitted=useRef(false);
  const lastCommand=useRef<CameraCommand>();
  const lastSize=useRef({width:0,height:0});
  useEffect(()=>{
    const control=controller.current;
    if (!control||!(camera instanceof PerspectiveCamera)) return;
    // A resize refits only the initial framing. After a camera command, retain the user’s view.
    const resized=lastSize.current.width!==size.width||lastSize.current.height!==size.height;
    if (fitted.current&&command===lastCommand.current&&(!resized||(command&&command.action!=='fit'&&command.action!=='reset'))) return;
    lastSize.current={width:size.width,height:size.height};
    const action=command?.action??'fit';
    const target=control.target.clone();
    let eye=camera.position.clone();
    if(action==='fit'||action==='reset'){
      const aspect=Math.max(.25,size.width/size.height);
      const vertical=Math.tan(camera.fov*Math.PI/360);
      target.set(.15,.48,0);
      const distance=Math.max(8.2,7.9/(vertical*aspect),4.25/vertical);
      eye=new Vector3(.13,.26,1).normalize().multiplyScalar(distance).add(target);
    } else if (action==='focus'){
      const node=scene.current.nodes.find(item=>item.id===scene.current.selected);
      if (!node) return;
      const direction=eye.sub(target).normalize();
      target.set(...node.point);
      eye=target.clone().addScaledVector(direction,5.2);
    } else if (action==='in'||action==='out'){
      const direction=eye.sub(target);
      const distance=Math.min(89,Math.max(2.4,direction.length()*(action==='in'?.8:1.25)));
      eye=target.clone().add(direction.setLength(distance));
    } else if(action==='left'||action==='right'){
      const angle=new Spherical().setFromVector3(eye.sub(target));
      angle.theta+=(action==='left'?-.35:.35);
      eye=target.clone().add(new Vector3().setFromSpherical(angle));
    } else {
      const horizontal=new Vector3().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(action==='pan-left'?-1.05:1.05);
      target.add(horizontal);
      eye.add(horizontal);
    }
    if (!fitted.current||reduced){
      camera.position.copy(eye);
      control.target.copy(target);
      control.update();
      flight.current=undefined;
    } else {
      flight.current={eye,target};
    }
    fitted.current=true;
    lastCommand.current=command;
    invalidate();
  },[camera,command,invalidate,reduced,size.width,size.height]);

  useFrame((_,delta)=>{
    const control=controller.current;
    if(!control) return;
    const next=flight.current;
    if(next){
      const fraction=reduced?1:1-Math.exp(-Math.min(delta,.05)*10);
      camera.position.lerp(next.eye,fraction);
      control.target.lerp(next.target,fraction);
      if(camera.position.distanceToSquared(next.eye)+control.target.distanceToSquared(next.target)<.0003) flight.current=undefined;
      else invalidate();
    }
    control.update();
  });
  return null;
}

