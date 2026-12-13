import { useEffect, useRef, useState } from 'react';
import type { Frame } from './frame';

type Cues={packets:ReadonlySet<number>;wave?:Frame['wave']};

/** Redraw static evidence on mount, then animate events that enter the visible prefix. */
export function useEventCues(frame:Frame) {
  const event=frame.current;
  const wave=frame.wave;
  const last=useRef({event,wave});
  const [active,setActive]=useState<Cues>(()=>({packets:new Set()}));
  useEffect(()=>{
    const previous=last.current;
    if (previous.event===event&&previous.wave===wave) return;
    last.current={event,wave};
    const forward=event&&previous.event&&event.transactionId===previous.event.transactionId&&event.seq>previous.event.seq;
    const threshold=forward?previous.event!.seq:(event?.seq??0)-1;
    setActive(prior=>{
      const packets=new Set<number>();
      if(event) {
        for(const connection of frame.connections) {
          const seq=connection.received?.seq;
          if(seq!==undefined&&(seq>threshold||(forward&&prior.packets.has(seq)))) packets.add(seq);
        }
      }
      return {packets,wave:previous.wave===wave?prior.wave:wave};
    });
  },[event,wave,frame.connections]);
  return active;
}
