import type { CSSProperties } from 'react';
import { Activity, Blocks, BookOpen, Fingerprint, History, LayoutGrid, Map, Orbit, Radio, ScanLine, Settings, Shield, Terminal, Trophy, Vault, Wallet, Zap } from './InstrumentIcons';
import { moduleTitle, type Module } from './citadelIdentity';

type ModulePlate = {
  hue: string;
  serial: string;
  icon: typeof Activity;
  drawing: string;
};

const plates: Record<Module, ModulePlate> = {
  'Trainer Overview': { hue:'#ffc77e', serial:'GX-137', icon:LayoutGrid, drawing:'M16 30h96v72H16z M120 30h95v53h-95z M120 91h95v38h-95z M35 111h54m-27-9v9 M28 73h9l9-16 10 28 12-36 11 24h21 M130 66h74 M134 53h15m8 0h18m9 0h13 M133 107h12m10 0h24m10 0h12' },
  'Trainer Story': { hue:'#a7cfff', serial:'ED-12', icon:BookOpen, drawing:'M26 28h176v108H26z M42 44h144v68H42z M79 137v12h68v-12 M54 96l27-32 35 14 45-24 11 14 M81 58v13m-6-7h12 m29 8v13m-6-7h12 m45-30v13m-6-7h12 M55 122h30m57 0h13m8 0h13' },
  'PokéBank Vault': { hue:'#ffe0a0', serial:'VB-301', icon:Vault, drawing:'M57 20h109l26 26v80l-26 25H57l-26-25V46z M66 33h91l21 21v64l-21 20H66l-21-20V54z M80 66h64v42H80z M91 77h42v19H91z M21 60h18m-18 50h18m146-50h24m-24 50h24 M112 33v24m0 58v23m-68-53h27m82 0h25 M59 52l13 10m84 45 12 12m-13-58 13-10m-98 57-12 12' },
  'Send PokéCoins': { hue:'#ffac98', serial:'PT-404', icon:Wallet, drawing:'M19 62h55l18-32h50l20 32h40l16 22-16 22h-40l-20 32H92l-18-32H19 M90 64l17-19h22l17 19v42l-17 19h-22l-17-19z M25 83h44m98 0h43 M55 72l14 11-14 11 M183 72l14 11-14 11 M118 54v59 M99 83h39' },
  'Transaction History': { hue:'#c8ecb0', serial:'LG-016', icon:History, drawing:'M40 32h153v106H40z M53 46h127v78H53z M64 63h104m-104 14h104m-104 15h104m-104 14h104 M86 54v58m61-58v58 M32 48h8m-8 25h8m-8 25h8m-8 25h8 M193 48h8m-8 25h8m-8 25h8m-8 25h8' },
  'Blockchain Explorer': { hue:'#78ead3', serial:'RS-24', icon:ScanLine, drawing:'M39 124a79 79 0 1 1 149 0 M59 115a57 57 0 1 1 108 0 M81 108a34 34 0 1 1 64 0 M112 94l56-56 M112 94l42-66 M26 94h175m-89-78v135 M26 137h43m85 0h47 M71 64h9v9h-9zm78 44h9v9h-9z' },
  'Pokédex': { hue:'#ffbe9a', serial:'AR-08', icon:Blocks, drawing:'M24 49l16-18h38l16 18v89H24z M83 49l16-18h38l16 18v89H83z M142 49l16-18h38l16 18v89h-70z M31 75h49v33H31z M99 75h40m18 0h40 M33 119h45m21-14h35m24 0h35 M101 119h34m25 0h32' },
  'Battle Power': { hue:'#c2beff', serial:'TP-57', icon:Activity, drawing:'M22 33h188v97H22z M38 49h155m-155 22h155m-155 21h155m-155 20h155 M41 58v54m34-54v54m34-54v54m34-54v54m34-54v54 M40 97h22l16-14 15 4 21-18 11 7 18-24 18 15 16-12 16 3' },
  'Gym Rewards': { hue:'#d4e98b', serial:'ER-00', icon:Zap, drawing:'M75 28h74v17H75z M64 45h96l20 19v60l-20 19H64l-20-19V64z M64 76h96v36H64z M76 76v36m18-36v36m18-36v36m18-36v36m18-36v36 M20 83h24m136 0h31 M88 137v13m49-13v13' },
  'Achievements': { hue:'#ffd28f', serial:'MC-13', icon:Trophy, drawing:'M37 25h158v117H37z M51 40h129v86H51z M78 53l30 7 10 22-10 23-30 8-17-31z M88 67l13 15-13 16-13-16z M128 64h42m-42 15h33m-33 15h39m-39 15h28 M67 105l-4 18 15-8m30-9 7 17-16-7' },
  'Leaderboard': { hue:'#a9dbff', serial:'ID-06', icon:Fingerprint, drawing:'M30 41v-15h33m108 0h31v15m0 84v15h-31m-108 0H30v-15 M47 46h67v74H47z M81 58l17 10v19L81 98 64 87V68z M73 76h17m-32 30h47 M128 52h61m-61 17h61m-61 17h44m-44 17h52m-52 17h39 M34 91h174' },
  'Multiverse Nexus': { hue:'#9ae6f7', serial:'NX-06', icon:Orbit, drawing:'M20 101l60-46 55 57 71-66 M80 55l55-25 71 16v68l-71-2-55 31-60-42 M71 49l9-5 9 5v11l-9 5-9-5z M124 106l11-6 11 6v12l-11 6-11-6z' },
  'R.I.C.K. Intelligence': { hue:'#e4c0ff', serial:'AI-051', icon:Terminal, drawing:'M78 46h78v78H78z M91 59h52v52H91z M28 57h30l20 17m-50 11h50m-50 28h31l19-17 M156 74l20-17h29m-49 28h49m-49 11 20 17h29 M96 46V25h46v21m-46 78v21h46v-21 M100 91l8-14 9 16 8-16 9 14 M31 52v10m0 18v10m0 18v10 M202 52v10m0 18v10m0 18v10' },
  'Cryptography Lab': { hue:'#82ebdc', serial:'CR-256', icon:Shield, drawing:'M17 41h199v89H17z M33 56h166m-166 59h166 M42 86h25l9-22 14 44 14-44 16 44 13-44 10 22h45 M45 58v56m35-56v56m35-56v56m35-56v56m35-56v56 M37 132v13m158-13v13' },
  'Interdimensional Cable': { hue:'#ffa98e', serial:'TV-09', icon:Radio, drawing:'M24 35h183v103H24z M40 48h116v74H40z M50 59h96m-96 13h96m-96 13h96m-96 13h96m-96 13h96 M172 57h18v15h-18zm0 27h18v15h-18z M167 113h30 M76 35l-18-21m45 21 20-18' },
  'Consensus Council': { hue:'#d4c4ff', serial:'CC-04', icon:Orbit, drawing:'M116 24l58 24 29 37-29 37-58 24-57-24-29-37 29-37z M116 54l40 31-40 31-40-31z M116 24v30m0 62v30m-86-61h46m80 0h47 M105 24h22m-22 122h22 M24 75v20m185-20v20 M105 85l8 8 16-18' },
  'Central Finite Curve': { hue:'#ffd268', serial:'CF-11', icon:Orbit, drawing:'M23 118C34 34 155 8 200 61S118 153 80 112 159 28 182 66 129 127 106 102 155 66 163 80 M38 117C66 60 117 39 157 45 M45 128c50 18 122 3 158-32 M77 34l9 16m97 69 14 5 M32 108l10 12m120-53 11-4' },
  'Settings': { hue:'#ffd998', serial:'IO-00', icon:Settings, drawing:'M28 38h176v99H28z M43 55h146 M65 66v57m35-57v57m32-57v57m35-57v57 M54 75h22v12H54zm35 27h22v12H89zm32-19h22v12h-22zm35-10h22v12h-22z' },
};

export const plateFor = (page: Module) => plates[page];
export const accentFor = (page: Module): CSSProperties => ({ '--garage-accent': plates[page].hue } as CSSProperties);

export function GarageDiagram({ page }: {page:Module}) {
  return <svg aria-hidden="true" className="garage-diagram" viewBox="0 0 232 167" fill="none">
    <path className="diagram-frame" d="M8 27V10h17m182 0h17v17m0 113v17h-17m-182 0H8v-17 M8 84h9m198 0h9M116 10v7m0 133v7"/>
    <path className="diagram-trace" d={plates[page].drawing}/>
  </svg>;
}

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
