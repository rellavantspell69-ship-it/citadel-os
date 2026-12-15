import { isoBox, orbit, polar, range } from './geometry';

export function Assembly({x,y,w,h,d,fill}:{x:number;y:number;w:number;h:number;d:number;fill:string}) {
  const faces = isoBox(x,y,w,h,d);
  return <g><path d={faces.top} className="plate-metal"/><path d={faces.side} fill={fill}/><path d={faces.front} className="plate-face"/></g>;
}

export function Sphere({x,y,r}:{x:number;y:number;r:number}) {
  return <g><circle cx={x} cy={y} r={r} className="plate-face"/>{[-33,0,33].map(angle=><path key={angle} d={orbit(x,y,r,.36,angle)} className="plate-fine"/>)}<ellipse cx={x} cy={y} rx={r*.42} ry={r}/></g>;
}

export function Graduations({x,y,r,count=48}:{x:number;y:number;r:number;count?:number}) {
  return <g className="plate-fine">{range(count).map(i=>{const [x1,y1]=polar(x,y,r-(i%4?3:7),i*360/count);const [x2,y2]=polar(x,y,r,i*360/count);return <line key={i} {...{x1,y1,x2,y2}}/>;})}</g>;
}

export function Callout({from,to,children}:{from:[number,number];to:[number,number];children:string}) {
  const right = to[0] > from[0];
  return <g className="plate-callout"><circle cx={from[0]} cy={from[1]} r="2"/><path d={`M${from.join(' ')}L${to[0]+(right?-16:16)} ${to[1]}H${to[0]}`}/><text x={to[0]} y={to[1]-5} textAnchor={right?'end':'start'}>{children}</text></g>;
}

export function Dimension({from,to,y,children}:{from:number;to:number;y:number;children:string}) {
  return <g className="plate-callout">
    <path d={`M${from} ${y-6}v12m${to-from} -12v12M${from} ${y}H${to}m-5-3 5 3-5 3M${from+5} ${y-3}l-5 3 5 3`}/>
    <text x={(from+to)/2} y={y+17} textAnchor="middle">{children}</text>
  </g>;
}
