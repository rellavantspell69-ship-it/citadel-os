import { useId } from 'react';
import type { Module } from '../citadelIdentity';
import { range, seeded } from './geometry';
import { plates } from './modules';
import './plates.css';

export const modes = ['blueprint','engraving','crt'] as const;
export type PlateMode = typeof modes[number];
const random = seeded(137);
const stipple = range(150).map(()=>[2 + random()*596,2 + random()*232,.25 + random()*.6]);

export function ScientificPlate({page,mode,readout,pulse}:{page:Module;mode:PlateMode;readout?:string;pulse?:number}) {
  const id = useId();
  const plate = plates[page];
  if (!plate) return null;
  const hatch = `url(#${id}-hatch)`;
  return <figure className="scientific-plate" data-mode={mode}>
    <svg viewBox="0 0 600 236" role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <title id={`${id}-title`}>{plate.title}</title>
      <desc id={`${id}-description`}>{plate.description}</desc>
      <defs>
        <pattern id={`${id}-hatch`} width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-1 1l2-2m-1 7 6-6m-1 7 2-2" className="plate-hatching"/><path d="M0 0l6 6" className="plate-crosshatch"/></pattern>
        <pattern id={`${id}-grid`} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0h20" className="plate-grid"/></pattern>
      </defs>
      <rect width="600" height="236" fill={`url(#${id}-grid)`} className="plate-grid-layer"/>
      <g className="plate-stipple">{mode==='engraving' && stipple.map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r}/>)}</g>
      <path className="plate-register" d="M15 25V15h10m550 0h10v10m0 186v10h-10m-550 0H15v-10"/>
      <g key={pulse??'still'} className={pulse===undefined?'plate-drawing':'plate-drawing plate-pulse'}>{plate.draw(hatch)}</g>
    </svg>
    <figcaption><strong>{plate.title}</strong><span>{plate.description}</span>{readout&&<output>{readout}</output>}</figcaption>
  </figure>;
}

export function PlateReference({page,mode='blueprint',readout,pulse}:{page:Module;mode?:PlateMode;readout?:string;pulse?:number}) {
  const plate = plates[page];
  if(!plate) return null;
  return <details className="plate-reference"><summary>Engineering plate · {plate.title}</summary><ScientificPlate {...{page,mode,readout,pulse}}/></details>;
}
