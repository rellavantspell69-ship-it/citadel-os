const segmentPaths = [
  'M4 2h12l-2 2H6Z','M17 3l2 2v8l-2-2Z','M17 17l2-2v8l-2 2Z',
  'M4 26l2-2h8l2 2Z','M3 17v8l-2-2v-8Z','M3 3v8l-2 2V5Z','M4 14l2-1h8l2 1-2 1H6Z',
];
const digits:Record<string,string>={
  '0':'012345','1':'12','2':'01643','3':'01623','4':'5612','5':'05623','6':'056423','7':'012','8':'0123456','9':'012356','-':'6',
};

export function SegmentedReadout({display,spoken}:{display:string;spoken:string}) {
  const svgWidth=[...display].reduce((width,item)=>width+(item in digits?22:item==='…'?16:8),0);
  let offset=0;
  return <span className="segmented-value" style={{'--readout-width':svgWidth/16+'em'} as React.CSSProperties}>
    <span className="sr-only">{spoken}</span>
    <svg aria-hidden="true" viewBox={'0 0 '+svgWidth+' 30'} focusable="false">
      {[...display].map((item,index)=>{
        const x=offset, active=digits[item];
        offset+=active?22:item==='…'?16:8;
        return <g key={index} transform={'translate('+x+' 0)'}>
          {active?segmentPaths.map((path,segment)=><path key={segment} d={path} className={active.includes(String(segment))?'segment-lit':'segment-idle'}/>):
            item==='<'?<path d="m7 7-5 7 5 7" fill="none" stroke="currentColor" strokeWidth="2"/>:
            item==='…'?<path d="M1 23h2v3H1zm5 0h2v3H6zm5 0h2v3h-2z"/>:
            <path d={item===','?'M2 23h3v4l-3 2z':'M2 23h3v3H2z'}/>}
        </g>;
      })}
    </svg>
  </span>;
}

export function SignalAperture({state}:{state:'pending'|'success'|'failure'}) {
  return <svg aria-hidden="true" viewBox="0 0 38 38" className={'signal-aperture aperture-'+state}>
    {state==='failure'?<><path d="M8 10l8-6h6m8 6 4 8-4 10m-7 6-9-1-7-7m3-14 8 8-4 8m16-17-8 9 6 6"/><path d="M9 29l20-20"/></>:
      state==='pending'?<><circle cx="19" cy="19" r="14" className="aperture-track"/><path className="pending-iris" d="M19 4a15 15 0 0 1 15 15h-4m-11 15A15 15 0 0 1 4 19h4"/><path d="M15 19h8"/></>:
      <><path d="m19 4 13 7v16l-13 7-13-7V11Z"/><path d="m12 19 5 5 9-11" className="latch-mark"/></>}
  </svg>;
}
