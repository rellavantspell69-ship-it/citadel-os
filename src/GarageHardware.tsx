import type { CSSProperties } from 'react';
import { Activity, Blocks, BookOpen, Fingerprint, History, LayoutGrid, Map, Orbit, Radio, ScanLine, Settings, Shield, Terminal, Trophy, Vault, Wallet, Zap } from './InstrumentIcons';
import { moduleTitle, type Module } from './citadelIdentity';

type ModulePlate = {
  hue: string;
  icon: typeof Activity;
};

const plates: Record<Module, ModulePlate> = {
  'Trainer Overview': { hue:'#ffc77e', icon:LayoutGrid },
  'Trainer Story': { hue:'#a7cfff', icon:BookOpen },
  'PokéBank Vault': { hue:'#ffe0a0', icon:Vault },
  'Send PokéCoins': { hue:'#ffac98', icon:Wallet },
  'Transaction History': { hue:'#c8ecb0', icon:History },
  'Blockchain Explorer': { hue:'#78ead3', icon:ScanLine },
  'Pokédex': { hue:'#ffbe9a', icon:Blocks },
  'Battle Power': { hue:'#c2beff', icon:Activity },
  'Gym Rewards': { hue:'#d4e98b', icon:Zap },
  'Achievements': { hue:'#ffd28f', icon:Trophy },
  'Leaderboard': { hue:'#a9dbff', icon:Fingerprint },
  'Multiverse Nexus': { hue:'#9ae6f7', icon:Orbit },
  'R.I.C.K. Intelligence': { hue:'#e4c0ff', icon:Terminal },
  'Cryptography Lab': { hue:'#82ebdc', icon:Shield },
  'Interdimensional Cable': { hue:'#ffa98e', icon:Radio },
  'Consensus Council': { hue:'#d4c4ff', icon:Orbit },
  'Central Finite Curve': { hue:'#ffd268', icon:Orbit },
  'Settings': { hue:'#ffd998', icon:Settings },
};

export const accentFor = (page: Module): CSSProperties => ({ '--garage-accent': plates[page].hue } as CSSProperties);

const compactNames:Partial<Record<Module,string>> = {
  'Trainer Overview':'Command', 'Trainer Story':'Academy', 'PokéBank Vault':'Bank',
  'Send PokéCoins':'Send Portal Credits', 'Multiverse Nexus':'Nexus', 'R.I.C.K. Intelligence':'R.I.C.K.',
};

const switchCircuits: Partial<Record<Module|'launcher',string>> = {
  'Trainer Overview':'M3 5h18v13H3z M7 21h10m-5-3v3 M6 13h3l2-4 2 6 2-3h3',
  'Multiverse Nexus':'M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0Zm0 5 16-10m-10 12-2-4 7-10 4 4-7 10Z',
  'PokéBank Vault':'M7 3h10l4 4v10l-4 4H7l-4-4V7Zm2 6h6v6H9z M12 3v4m0 10v4M3 12h4m10 0h4',
  'Send PokéCoins':'M3 8h4l3-4h5l3 4v8l-3 4h-5l-3-4H3 M5 12h15m-3-3 3 3-3 3',
  'Trainer Story':'M3 4h7l2 2 2-2h7v14h-7l-2 2-2-2H3z M12 6v14M6 8h3m6 0h3M6 12h3m6 0h3',
  'R.I.C.K. Intelligence':'M6 6h12v12H6z M3 8h3m-3 4h3m-3 4h3m12-8h3m-3 4h3m-3 4h3M9 6V3m6 3V3M9 21v-3m6 3v-3M9 13l2-3 2 4 2-2',
  'Interdimensional Cable':'M3 8h18v12H3z M6 11h9v6H6z M17 12h1m-1 4h1M8 4l4 4 5-5',
  'Cryptography Lab':'M3 5h18v14H3z M5 14h3l2-5 3 7 3-6 2 4h2',
  'Blockchain Explorer':'M3 13h18m-9-10v18m-7-8a7 7 0 1 1 14 0 M12 13l5-5m-1 7h2m-9 1H7',
  launcher:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z M10 7h4m-7 3v4m3 3h4m3-7v4',
};

export function GarageSwitchSymbol({page}:{page:Module|'launcher'}) {
  const circuit=switchCircuits[page];
  if (!circuit) {
    const Icon=plates[page as Module].icon;
    return <Icon size={19}/>;
  }
  return <svg className="switch-symbol" aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round">
    <path d={circuit}/>
  </svg>;
}

export function HardwareKey({ page, current, open, compact=false, instrument=false }: {page:Module;current?:Module;open:(page:Module)=>void;compact?:boolean;instrument?:boolean}) {
  const {icon:Icon}=plates[page];
  return <button className="hardware-key" aria-label={moduleTitle(page)} aria-current={page===current?'page':undefined} onClick={()=>open(page)} style={accentFor(page)}>
    {instrument?<GarageSwitchSymbol page={page}/>:<Icon size={19}/>}<span className={compact?'key-long':undefined}>{moduleTitle(page)}</span>{compact&&<span className="key-short" aria-hidden="true">{compactNames[page]}</span>}
  </button>;
}
