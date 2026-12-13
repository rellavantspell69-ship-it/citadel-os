import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & {size?:number|string};

function symbol(description:string) {
  return function InstrumentSymbol({size=24,strokeWidth=1.6,...props}:IconProps) {
    return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="square" strokeLinejoin="miter" {...props}>
      <path d={description}/>
    </svg>;
  };
}

export const Activity = symbol('M3 4v15h18M5 13h4l2-6 3 10 2-5h5');
export const ArrowDown = symbol('M12 4v15m-5-5 5 5 5-5');
export const ArrowDownToLine = symbol('M12 3v13m-5-5 5 5 5-5M4 20h16');
export const ArrowRight = symbol('M4 12h15m-5-5 5 5-5 5');
export const ArrowUp = symbol('M12 20V5m-5 5 5-5 5 5');
export const ArrowUpFromLine = symbol('M12 16V3m-5 5 5-5 5 5M4 20h16');
export const ArrowUpRight = symbol('M6 18 18 6M9 6h9v9');
export const Award = symbol('m12 3 6 3v7l-6 4-6-4V6Zm0 5 1 2 2 1-2 1-1 2-1-2-2-1 2-1Zm-4 8-2 5 4-1 2 1 2-1 4 1-2-5');
export const Banknote = symbol('M3 6h18v12H3zm4 0v3H3m14 9v-3h4m-9-6 3 3-3 3-3-3Z');
export const Bell = symbol('M5 17h14l-2-3V8l-3-3h-4L7 8v6zm5 3h4M12 3v2');
export const Blocks = symbol('M9 3h6v5H9zM3 15h6v5H3zm12 0h6v5h-6zm-3-7v4m-6 3v-3h12v3');
export const BookOpen = symbol('M3 5h6l3 2 3-2h6v13h-6l-3 2-3-2H3zm9 2v13M6 9h3m6 0h3');
export const ChevronLeft = symbol('m14 5-7 7 7 7');
export const ChevronRight = symbol('m10 5 7 7-7 7');
export const CircleDot = symbol('M8 3h8l5 5v8l-5 5H8l-5-5V8zm3 8h2v2h-2z');
export const CircleHelp = symbol('M8 3h8l5 5v8l-5 5H8l-5-5V8zm1 6 2-2h3l1 2-3 3v2m0 3h.01');
export const Code2 = symbol('m8 7-5 5 5 5m8-10 5 5-5 5m-2-14-4 18');
export const Coins = symbol('M4 6h10l3 3v4l-3 3H4l-2-3V9zm0 5h13m2 0 3 2v5l-3 3H8l-3-3v-2m0 2h17');
export const Copy = symbol('M8 8h12v12H8zM4 16V4h12');
export const Crown = symbol('m3 8 5 4 4-7 4 7 5-4-2 11H5zm3 7h12');
export const Fingerprint = symbol('m4 13 1-5 4-4h6l4 4 1 5m-13 5 1-8 3-3h3l3 3v7m-6 4 1-10h2v6m4 3h2');
export const Flame = symbol('m12 3 2 6 4 3 2 5-4 4H8l-4-4 2-5 3 2zm0 12-2 4h4z');
export const Gem = symbol('m3 8 4-5h10l4 5-9 13zM3 8h18m-12 0 3 13 3-13');
export const GitBranch = symbol('M4 4h4v4H4zm12 1h4v4h-4zM4 16h4v4H4zm2-8v8m0-4h9l3-3');
export const History = symbol('M4 12a8 8 0 1 1 3 6m-3-6V6m0 6h5m3-5v5l4 2');
export const LayoutGrid = symbol('M3 4h7v6H3zm11 0h7v6h-7zM3 14h7v6H3zm11 0h7v6h-7z');
export const Lock = symbol('M5 10h14v10H5zM8 10V7l2-3h4l2 3v3m-4 4v3');
export const Map = symbol('m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zm6-2v15m6-12v15');
export const Maximize2 = symbol('M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
export const Medal = symbol('m7 3 2 6h6l2-6M9 3l3 6 3-6m-6 6-3 3v6l3 3h6l3-3v-6l-3-3zm3 4v4');
export const Menu = symbol('M4 6h16M4 12h16M4 18h16');
export const Minus = symbol('M5 12h14');
export const Network = symbol('M10 3h4v4h-4zM3 17h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zm-5-10v10m-7 0v-5h14v5');
export const Orbit = symbol('M8 3h8l5 5v8l-5 5H8l-5-5V8zm-3 14 4-6 6-4 4 1-4 6-6 4zm6-6h2v2h-2z');
export const Pause = symbol('M7 5h3v14H7zm7 0h3v14h-3z');
export const Play = symbol('M7 4v16l13-8z');
export const Radio = symbol('M10 10h4v4h-4zM8 6 5 9v6l3 3m8-12 3 3v6l-3 3M5 3 1 8v8l4 5M19 3l4 5v8l-4 5');
export const RotateCcw = symbol('M5 9l3-4h8l4 4v6l-4 4H9l-4-3M4 4v6h6');
export const ScanLine = symbol('M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M2 12h20');
export const Send = symbol('m3 4 18 8-18 8 3-8zm3 8h9');
export const Settings = symbol('M10 3h4l1 3 3-1 3 3-1 3 2 1-2 2 1 3-3 3-3-1-1 2h-4l-1-2-3 1-3-3 1-3-2-2 2-1-1-3 3-3 3 1zm0 7h4v4h-4z');
export const Shield = symbol('m12 3 8 3v9l-4 4-4 2-4-2-4-4V6zm-4 9 3 3 5-6');
export const Sparkles = symbol('m11 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2zm7 11 1 2 2 1-2 1-1 2-1-2-2-1 2-1z');
export const StepBack = symbol('M5 5v14m13-14v14L7 12z');
export const StepForward = symbol('M19 5v14M6 5v14l11-7z');
export const Terminal = symbol('M3 4h18v16H3zm4 5 3 3-3 3m6 0h4');
export const Trophy = symbol('M7 4h10v8l-3 3h-4l-3-3zm0 2H3v4l4 3m10-7h4v4l-4 3m-5 2v4m-5 1h10');
export const Vault = symbol('M3 4h18v16H3zm3 3h12v10H6zm6 2 3 3-3 3-3-3zm6 3h3');
export const Wallet = symbol('M4 6h15v12H4zm0 0 4-3h9m-3 7h7v5h-7zm2 2h1');
export const X = symbol('m5 5 14 14M19 5 5 19');
export const Zap = symbol('m14 2-9 12h6l-1 8 9-12h-6z');
export const ZoomIn = symbol('M5 4h9l4 4v6l-4 4H5l-3-4V8zm10 12 6 6M7 11h6m-3-3v6');
export const ZoomOut = symbol('M5 4h9l4 4v6l-4 4H5l-3-4V8zm10 12 6 6M7 11h6');
