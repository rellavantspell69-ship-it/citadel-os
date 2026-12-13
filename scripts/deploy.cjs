const { ContractFactory, JsonRpcProvider, parseEther } = require('ethers');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');

function artifact(name) {
  return require(path.join(__dirname, '..', 'artifacts', 'contracts', `${name}.sol`, `${name}.json`));
}

async function main() {
  const provider = new JsonRpcProvider('http://127.0.0.1:8545');
  const network = await provider.getNetwork();
  if (network.chainId !== 31337n) throw new Error('Deployment requires the loopback Hardhat network.');
  const [owner, ...trainers] = await provider.listAccounts();
  const deploy = (name, ...args) => {
    const { abi, bytecode } = artifact(name);
    return new ContractFactory(abi, bytecode, owner).deploy(...args);
  };
  const token = await deploy('PokeCoin');
  const tokenReceipt = await token.deploymentTransaction().wait();
  const bank = await deploy('PokeBank', await token.getAddress());
  const bankReceipt = await bank.deploymentTransaction().wait();
  for (const trainer of trainers.slice(0, 5)) {
    await (await token.transfer(trainer.address, parseEther('12000'))).wait();
  }
  const config = {
    chainId: 31337, token: await token.getAddress(), bank: await bank.getAddress(),
    fromBlock: tokenReceipt.blockNumber, bankBlock: bankReceipt.blockNumber,
    bankBlockHash: bankReceipt.blockHash, bankDeploymentHash: bankReceipt.hash,
    trainingAccount: trainers[0].address
  };
  const stateDir = path.join(__dirname, '..', '.local-runtime');
  await mkdir(stateDir, { recursive: true });
  await writeFile(path.join(stateDir, 'local-deployment.json'), JSON.stringify(config, null, 2) + '\n');
  console.log('Local contracts ready. Trainer account: ' + config.trainingAccount + ' · deployer: ' + owner.address);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
