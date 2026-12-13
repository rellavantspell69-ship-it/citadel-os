import { BrowserProvider, Contract, JsonRpcProvider, getAddress, type Eip1193Provider, type EventLog, type TransactionResponse } from 'ethers';
import { errorMessage, same, type Activity, type Operation, type Snapshot } from '../src/domain';

export const LOCAL_ID = 31337;
const rpc = 'http://127.0.0.1:8545';
type Injected = Eip1193Provider & { on?(name: string, handler: () => void): void; removeListener?(name: string, handler: () => void): void };
export const walletProvider = () => (window as Window & { ethereum?: Injected }).ethereum;
export const isLoopback = () => ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname);
const tokenAbi = [
  'function balanceOf(address) view returns(uint256)', 'function allowance(address,address) view returns(uint256)',
  'function totalSupply() view returns(uint256)', 'function approve(address,uint256) returns(bool)',
  'function transfer(address,uint256) returns(bool)', 'event Transfer(address indexed from,address indexed to,uint256 amount)'
];
const bankAbi = [
  'function token() view returns(address)', 'function deposits(address) view returns(uint256)',
  'function totalDeposits() view returns(uint256)', 'function getBankReserves() view returns(uint256)',
  'function isSolvent() view returns(bool)', 'function deposit(uint256)', 'function withdraw(uint256)',
  'function transferInternal(address,uint256)', 'event Deposited(address indexed trainer,uint256 amount)',
  'event Withdrawn(address indexed trainer,uint256 amount)', 'event InternalTransfer(address indexed sender,address indexed receiver,uint256 amount)'
];
export type Deployment = { chainId: number; token: string; bank: string; fromBlock: number; bankBlock: number; bankBlockHash: string; bankDeploymentHash: string; trainingAccount: string };
export type Session = { address: string; kind: 'training' | 'wallet'; config: Deployment; provider: JsonRpcProvider; browser?: BrowserProvider };
export type Stage = 'Checking allowance' | 'Approve PKC in wallet' | 'Waiting for approval' | 'Confirm transaction' | 'Waiting for confirmation' | 'Confirmed';

export function requireLocalNetwork(chainId: unknown) {
  if (chainId !== '0x7a69' && chainId !== LOCAL_ID && chainId !== 31337n) throw Error('Network mismatch. Select Local Hardhat (chain 31337) in your wallet.');
}

async function checkDeployment(provider: JsonRpcProvider | BrowserProvider, config: Deployment) {
  requireLocalNetwork(await provider.send('eth_chainId', []));
  const [receipt, bankCode, tokenCode, tokenRef] = await Promise.all([
    provider.getTransactionReceipt(config.bankDeploymentHash), provider.getCode(config.bank), provider.getCode(config.token),
    new Contract(config.bank, bankAbi, provider).token().catch(() => '')
  ]);
  if (!receipt?.contractAddress || !same(receipt.contractAddress, config.bank) || receipt.blockHash !== config.bankBlockHash ||
    bankCode === '0x' || tokenCode === '0x' || !same(tokenRef, config.token)) {
    throw Error('Local deployment changed. Run npm run deploy:local and reconnect.');
  }
}

export async function connect(kind: Session['kind']): Promise<Session> {
  if (!isLoopback()) throw Error('Open the app from a loopback URL to connect to local Hardhat.');
  const injected = kind === 'wallet' ? walletProvider() : undefined;
  if (kind === 'wallet' && !injected) throw Error('No browser wallet detected. Use the Hardhat training account or demo mode.');
  let browser: BrowserProvider | undefined;
  if (injected) {
    requireLocalNetwork(await injected.request({ method: 'eth_chainId' }));
    await injected.request({ method: 'eth_requestAccounts' });
    requireLocalNetwork(await injected.request({ method: 'eth_chainId' }));
    browser = new BrowserProvider(injected, 'any');
  }
  const response = await fetch('/local-deployment.json', { cache: 'no-store' });
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw Error('Run npm run deploy:local before connecting.');
  const config: Deployment = await response.json();
  requireLocalNetwork(config.chainId);
  const provider = new JsonRpcProvider(rpc, LOCAL_ID, { cacheTimeout: -1 });
  try {
    await checkDeployment(provider, config);
    if (browser) await checkDeployment(browser, config);
    const signer = browser ? await browser.getSigner() : await provider.getSigner(config.trainingAccount);
    return { address: getAddress(await signer.getAddress()), kind, config, provider, browser };
  } catch (error) {
    provider.destroy();
    const message = errorMessage(error);
    if (/fetch|network error|ECONNREFUSED/i.test(message)) throw Error('Start your loopback Hardhat node with npm run chain.');
    throw error;
  }
}

export async function snapshot(session: Session): Promise<Snapshot> {
  const { provider, address, config } = session;
  const token = new Contract(config.token, tokenAbi, provider);
  const bank = new Contract(config.bank, bankAbi, provider);
  const block = await provider.getBlockNumber();
  const at = { blockTag: block };
  const [wallet, deposited, total, reserves, allowance, supply, solvent] = await Promise.all([
    token.balanceOf(address, at), bank.deposits(address, at), bank.totalDeposits(at), bank.getBankReserves(at),
    token.allowance(address, config.bank, at), token.totalSupply(at), bank.isSolvent(at)
  ]);
  return { wallet, deposited, total, reserves, allowance, supply, block, solvent };
}

export async function history(session: Session, block: number): Promise<Activity[]> {
  const { provider, address, config } = session;
  const bank = new Contract(config.bank, bankAbi, provider);
  const token = new Contract(config.token, tokenAbi, provider);
  const filters = [
    { contract: bank, filter: bank.filters.Deposited(address), type: 'Deposit' },
    { contract: bank, filter: bank.filters.Withdrawn(address), type: 'Withdrawal' },
    { contract: bank, filter: bank.filters.InternalTransfer(address, null), type: 'Internal transfer' },
    { contract: bank, filter: bank.filters.InternalTransfer(null, address), type: 'Internal transfer' },
    { contract: token, filter: token.filters.Transfer(address, null), type: 'Wallet transfer' },
    { contract: token, filter: token.filters.Transfer(null, address), type: 'Wallet transfer' }
  ] as const;
  const results = await Promise.all(filters.map(async ({contract, filter, type}) => {
    const events: EventLog[] = [];
    for (let start = config.fromBlock; start <= block; start += 1500) {
      const logs = await contract.queryFilter(filter, start, Math.min(start + 1499, block));
      events.push(...logs.filter((log): log is EventLog => 'args' in log));
    }
    return events.map(event => ({ event, type }));
  }));
  const events = results.flat().filter(({ event, type }) => type !== 'Wallet transfer' ||
      (!same(event.args[0], config.bank) && !same(event.args[1], config.bank)));
  const unique = [...new Map(events.map(item => [item.event.transactionHash + ':' + item.event.index, item])).entries()]
    .sort(([, a], [, b]) => b.event.blockNumber - a.event.blockNumber || b.event.index - a.event.index);
  const times = new Map<number, Promise<number>>();
  return Promise.all(unique.map(async ([id, {event, type}]) => {
    let time = times.get(event.blockNumber);
    if (!time) {
      time = event.getBlock().then(item => item.timestamp * 1000);
      times.set(event.blockNumber, time);
    }
    const [first, second, third] = event.args;
    return {
      id, type, hash: event.transactionHash,
      from: type === 'Withdrawal' ? config.bank : first,
      to: type === 'Deposit' ? config.bank : type === 'Withdrawal' ? first : second,
      amount: third ?? second, time: await time, status: 'Confirmed'
    };
  }));
}

export async function estimateTransferFee(session: Session, type: 'Wallet transfer' | 'Internal transfer', amount: bigint, to: string) {
  const { config, address, provider } = session;
  const contract = type === 'Wallet transfer' ? new Contract(config.token, tokenAbi, provider) : new Contract(config.bank, bankAbi, provider);
  const method = type === 'Wallet transfer' ? contract.transfer : contract.transferInternal;
  const [gas, fees] = await Promise.all([method.estimateGas(to, amount, { from: address }), provider.getFeeData()]);
  const price = fees.maxFeePerGas ?? fees.gasPrice;
  return price === null ? null : gas * price;
}

export async function transact(session: Session, type: Operation, amount: bigint, to: string, progress: (stage: Stage, hash?: string) => void) {
  const { config, address, provider, browser } = session;
  const source = browser ?? provider;
  await checkDeployment(source, config);
  const signer = browser ? await browser.getSigner() : await provider.getSigner(address);
  if (!same(await signer.getAddress(), address)) throw Error('Wallet account changed. Reconnect before sending.');
  const token = new Contract(config.token, tokenAbi, signer);
  const bank = new Contract(config.bank, bankAbi, signer);
  const chain = { chainId: LOCAL_ID };

  if (type === 'Deposit') {
    progress('Checking allowance');
    if (await token.allowance(address, config.bank) < amount) {
      progress('Approve PKC in wallet');
      const approval = await token.approve(config.bank, amount, chain);
      progress('Waiting for approval');
      if ((await approval.wait())?.status !== 1) throw Error('Approval failed.');
    }
  }
  await checkDeployment(source, config);
  progress('Confirm transaction');
  let tx: TransactionResponse;
  switch (type) {
    case 'Deposit': tx = await bank.deposit(amount, chain); break;
    case 'Withdrawal': tx = await bank.withdraw(amount, chain); break;
    case 'Internal transfer': tx = await bank.transferInternal(to, amount, chain); break;
    case 'Wallet transfer': tx = await token.transfer(to, amount, chain); break;
  }
  progress('Waiting for confirmation', tx.hash);
  if ((await tx.wait())?.status !== 1) throw Error('The transaction did not confirm.');
  progress('Confirmed', tx.hash);
  return tx.hash;
}

