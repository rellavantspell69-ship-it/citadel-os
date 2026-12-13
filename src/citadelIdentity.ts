export const modules = {
  'Trainer Overview': ['Command Terminal', 'command-terminal', '01'],
  'Trainer Story': ['Interdimensional Academy', 'academy', '02'],
  'PokéBank Vault': ['Citadel Bank', 'citadel-bank', '03'],
  'Send PokéCoins': ['Send Portal Credits', 'send-credits', '03'],
  'Transaction History': ['Multiverse Ledger', 'multiverse-ledger', '04'],
  'Blockchain Explorer': ['Reality Scanner', 'reality-scanner', '04'],
  'Pokédex': ['Interdimensional Archive', 'archive', '05'],
  'Battle Power': ['Lab Progress', 'lab-progress', '05'],
  'Gym Rewards': ['Research Reserve', 'research-reserve', '05'],
  'Achievements': ['Research Milestones', 'milestones', '05'],
  'Leaderboard': ['Peer Records', 'peer-records', '05'],
  'Multiverse Nexus': ['Multiverse Nexus', 'multiverse-nexus', '06'],
  'R.I.C.K. Intelligence': ['R.I.C.K. Intelligence', 'intelligence', '07'],
  'Cryptography Lab': ['Cryptography Lab', 'cryptography-lab', '08'],
  'Interdimensional Cable': ['Interdimensional Cable', 'cable', '09'],
  'Consensus Council': ['Council of Ricks', 'consensus-council', '10'],
  'Central Finite Curve': ['Central Finite Curve', 'central-finite-curve', '11'],
  'Settings': ['System Settings', 'settings', '00'],
} as const;

export type Module = keyof typeof modules;
export const moduleTitle = (page: Module) => modules[page][0];

export function presentation(text:string) {
  return text.replaceAll('PKC','PC').replaceAll('PokéNet','Citadel Protocol')
    .replaceAll('PokéBank','Citadel Bank').replaceAll('PokéCoins','Portal Credits').replaceAll('PokéCoin','Portal Credit')
    .replaceAll('Pokédex','Interdimensional Archive').replaceAll('Ranger Outpost','Relay Outpost')
    .replaceAll('Trainer Center','Operations Center').replaceAll('Rookie Trainer','Lab Intern')
    .replaceAll('Field Trainer','Field Analyst').replaceAll('trainer wallet','operator wallet')
    .replaceAll('trainer account','operator account');
}
