export const range = (length: number) => Array.from({length}, (_, index) => index);
const radians = (degrees: number) => degrees * Math.PI / 180;

export function polar(x: number, y: number, radius: number, angle: number, aspect = 1) {
  return [x + radius * Math.cos(radians(angle)), y + radius * aspect * Math.sin(radians(angle))];
}

export function points(vertices: number[][], close = false) {
  return vertices.map(([x,y], index) => `${index ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ') + (close ? 'Z' : '');
}

export function orbit(x: number, y: number, radius: number, aspect: number, tilt = 0) {
  const a = radians(tilt);
  return points(range(73).map(i => {
    const [u,v] = polar(0,0,radius,i * 5,aspect);
    return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
  }), true);
}

export function polygon(x: number, y: number, radius: number, sides: number, tilt = -90) {
  return points(range(sides).map(i => polar(x,y,radius,tilt+i*360/sides)),true);
}

export function isoBox(x:number,y:number,w:number,h:number,d:number) {
  const u=d*.65, v=d*.42;
  return {
    top: points([[x,y],[x+u,y-v],[x+w+u,y-v],[x+w,y]],true),
    side: points([[x+w,y],[x+w+u,y-v],[x+w+u,y+h-v],[x+w,y+h]],true),
    front: points([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true),
  };
}

export function coil(x:number,y:number,length:number,radius:number,turns:number) {
  return points(range(turns*16+1).map(i => [x+i*length/(turns*16),y+Math.sin(i*Math.PI/8)*radius]));
}

export function wave(x:number,y:number,length:number,amplitude:number,phase=0) {
  return points(range(85).map(i => [x+i*length/84,y+Math.sin(i*.32+phase)*Math.sin(i*.037)*amplitude]));
}

export function seeded(seed:number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
}
