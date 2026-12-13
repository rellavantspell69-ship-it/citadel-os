const { beforeEach, describe, it } = require('mocha');
const { ethers } = require('hardhat');
const assert = require('node:assert/strict');

const pkc = ethers.parseEther;
describe('PokeCoin and PokeBank', () => {
  let owner, alice, bob, carol, token, bank, bankAddress;
  beforeEach(async () => {
    [owner, alice, bob, carol] = await ethers.getSigners();
    token = await ethers.deployContract('PokeCoin');
    bank = await ethers.deployContract('PokeBank', [await token.getAddress()]);
    bankAddress = await bank.getAddress();
    for (const player of [alice, bob, carol]) await token.transfer(player.address, pkc('30000'));
  });
  async function deposit(player, amount) {
    await token.connect(player).approve(bankAddress, amount);
    await bank.connect(player).deposit(amount);
  }
  it('sets a fixed 18-decimal supply and distributes only existing PKC', async () => {
    assert.equal(await token.name(), 'PokeCoin');
    assert.equal(await token.symbol(), 'PKC');
    assert.equal(await token.decimals(), 18n);
    assert.equal(await token.totalSupply(), pkc('1000000'));
    assert.equal(await token.balanceOf(owner.address), pkc('910000'));
    assert.equal(token.interface.hasFunction('mint'), false);
  });
  it('supports ERC-20 transfers, approvals and transferFrom', async () => {
    await token.connect(alice).transfer(bob.address, pkc('20'));
    await token.connect(alice).approve(bob.address, pkc('15'));
    assert.equal(await token.allowance(alice.address, bob.address), pkc('15'));
    await token.connect(bob).transferFrom(alice.address, carol.address, pkc('3'));
    assert.equal(await token.allowance(alice.address, bob.address), pkc('12'));
    assert.equal(await token.balanceOf(bob.address), pkc('30020'));
    assert.equal(await token.balanceOf(carol.address), pkc('30003'));
  });
  it('records fractional deposits and emits the deposit event', async () => {
    const amount = pkc('1.025');
    await token.connect(alice).approve(bankAddress, amount);
    const receipt = await (await bank.connect(alice).deposit(amount)).wait();
    const event = receipt.logs.map(log => bank.interface.parseLog(log)).find(log => log?.name === 'Deposited');
    assert.equal(event.args.trainer, alice.address);
    assert.equal(event.args.amount, amount);
    assert.equal(await bank.deposits(alice.address), amount);
    assert.equal(await bank.totalDeposits(), amount);
    assert.equal(await bank.getBankReserves(), amount);
    assert.equal(await token.allowance(alice.address, bankAddress), 0n);
    assert.equal(await bank.getBattlePower(alice.address), pkc('5.125'));
  });
  it('rolls back deposits with missing or insufficient approval', async () => {
    await assert.rejects(bank.connect(alice).deposit(pkc('1')), /ERC20InsufficientAllowance/);
    await token.connect(alice).approve(bankAddress, pkc('0.5'));
    await assert.rejects(bank.connect(alice).deposit(pkc('1')), /ERC20InsufficientAllowance/);
    assert.equal(await bank.deposits(alice.address), 0n);
    assert.equal(await bank.totalDeposits(), 0n);
  });
  it('rolls back deposits above wallet balance', async () => {
    await token.connect(alice).approve(bankAddress, pkc('50000'));
    await assert.rejects(bank.connect(alice).deposit(pkc('50000')), /ERC20InsufficientBalance/);
    assert.equal(await bank.totalDeposits(), 0n);
    assert.equal(await bank.getBankReserves(), 0n);
    assert.equal(await token.allowance(alice.address, bankAddress), pkc('50000'));
  });
  it('withdraws to the trainer wallet and updates reserves', async () => {
    await deposit(alice, pkc('100'));
    const receipt = await (await bank.connect(alice).withdraw(pkc('30'))).wait();
    const event = receipt.logs.map(log => bank.interface.parseLog(log)).find(log => log?.name === 'Withdrawn');
    assert.equal(event.args.trainer, alice.address);
    assert.equal(event.args.amount, pkc('30'));
    assert.equal(await token.balanceOf(alice.address), pkc('29930'));
    assert.equal(await bank.totalDeposits(), pkc('70'));
    assert.equal(await bank.getBankReserves(), pkc('70'));
    assert.equal(await bank.getBattlePower(alice.address), pkc('350'));
  });
  it('blocks excessive withdrawals and internal transfers', async () => {
    await deposit(alice, pkc('2'));
    await assert.rejects(bank.connect(alice).withdraw(pkc('3')), /InsufficientDeposit/);
    await assert.rejects(bank.connect(alice).transferInternal(bob.address, pkc('3')), /InsufficientDeposit/);
    assert.equal(await bank.totalDeposits(), pkc('2'));
  });
  it('moves only recorded balances for internal transfers', async () => {
    await deposit(alice, pkc('120'));
    const receipt = await (await bank.connect(alice).transferInternal(bob.address, pkc('110'))).wait();
    const event = bank.interface.parseLog(receipt.logs[0]);
    assert.equal(event.name, 'InternalTransfer');
    assert.equal(event.args.sender, alice.address);
    assert.equal(event.args.receiver, bob.address);
    assert.equal(event.args.amount, pkc('110'));
    assert.equal(await bank.deposits(alice.address), pkc('10'));
    assert.equal(await bank.deposits(bob.address), pkc('110'));
    assert.equal(await bank.totalDeposits(), pkc('120'));
    assert.equal(await bank.getBankReserves(), pkc('120'));
    assert.equal(await token.balanceOf(bob.address), pkc('30000'));
    assert.equal(await bank.getTrainerRank(bob.address), 1n);
  });
  it('rejects zero amounts and forbidden internal recipients', async () => {
    await deposit(alice, pkc('1'));
    await assert.rejects(bank.connect(alice).deposit(0), /InvalidAmount/);
    await assert.rejects(bank.connect(alice).withdraw(0), /InvalidAmount/);
    await assert.rejects(bank.connect(alice).transferInternal(bob.address, 0), /InvalidAmount/);
    for (const to of [ethers.ZeroAddress, alice.address, bankAddress]) {
      await assert.rejects(bank.connect(alice).transferInternal(to, 1), /InvalidRecipient/);
    }
    await assert.rejects(ethers.deployContract('PokeBank', [ethers.ZeroAddress]), /InvalidToken/);
  });
  it('changes rank at each exact threshold, including one base unit below', async () => {
    let previous = 0n;
    for (const [index, limit] of [100, 500, 1000, 5000, 10000].entries()) {
      const boundary = pkc(String(limit));
      await deposit(alice, boundary - previous - 1n);
      assert.equal(await bank.getTrainerRank(alice.address), BigInt(index));
      await deposit(alice, 1n);
      assert.equal(await bank.getTrainerRank(alice.address), BigInt(index + 1));
      previous = boundary;
    }
  });
  it('distinguishes donated reserves from recorded deposits', async () => {
    await deposit(alice, pkc('42'));
    await token.transfer(bankAddress, pkc('7'));
    assert.equal(await bank.totalDeposits(), pkc('42'));
    assert.equal(await bank.getBankReserves(), pkc('49'));
    assert.equal(await bank.isSolvent(), true);
    await bank.connect(alice).withdraw(pkc('42'));
    assert.equal(await bank.getBankReserves(), pkc('7'));
  });
  it('preserves solvency and summed deposits through repeated operations', async () => {
    const trainers = [alice, bob, carol];
    const expected = [0n,0n,0n];
    for (let step = 0; step < 24; step++) {
      const actor = step % 3;
      const other = (actor + 1) % 3;
      const amount = BigInt(step + 1) * pkc('0.025');
      if (step % 4 === 0 && expected[actor] >= amount) {
        await bank.connect(trainers[actor]).withdraw(amount);
        expected[actor] -= amount;
      } else if (step % 4 === 1 && expected[actor] >= amount) {
        await bank.connect(trainers[actor]).transferInternal(trainers[other].address, amount);
        expected[actor] -= amount;
        expected[other] += amount;
      } else {
        await deposit(trainers[actor], amount);
        expected[actor] += amount;
      }
      const total = expected.reduce((a,b) => a+b, 0n);
      assert.equal(await bank.totalDeposits(), total);
      assert.equal(await bank.getBankReserves(), total);
      assert.equal(await bank.isSolvent(), true);
      for (const [index, trainer] of trainers.entries()) assert.equal(await bank.deposits(trainer.address), expected[index]);
    }
  });
});

