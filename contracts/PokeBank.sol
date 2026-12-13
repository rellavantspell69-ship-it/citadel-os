// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract PokeBank is ReentrancyGuard {
    using SafeERC20 for IERC20;

    error InvalidToken();
    error InvalidAmount();
    error InvalidRecipient();
    error InsufficientDeposit();
    error UnexpectedTokenReceipt();

    IERC20 public immutable token;
    mapping(address => uint256) public deposits;
    uint256 public totalDeposits;
    uint256 public constant BATTLE_POWER_MULTIPLIER = 5;

    event Deposited(address indexed trainer, uint256 amount);
    event Withdrawn(address indexed trainer, uint256 amount);
    event InternalTransfer(address indexed sender, address indexed receiver, uint256 amount);

    constructor(IERC20 token_) {
        if (address(token_).code.length == 0) revert InvalidToken();
        token = token_;
    }

    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        uint256 beforeDeposit = getBankReserves();
        deposits[msg.sender] += amount;
        totalDeposits += amount;
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (getBankReserves() - beforeDeposit != amount) revert UnexpectedTokenReceipt();
        emit Deposited(msg.sender, amount);
    }

    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (amount > deposits[msg.sender]) revert InsufficientDeposit();
        deposits[msg.sender] -= amount;
        totalDeposits -= amount;
        token.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    function transferInternal(address receiver, uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (receiver == address(0) || receiver == msg.sender || receiver == address(this)) revert InvalidRecipient();
        if (amount > deposits[msg.sender]) revert InsufficientDeposit();
        deposits[msg.sender] -= amount;
        deposits[receiver] += amount;
        emit InternalTransfer(msg.sender, receiver, amount);
    }

    // Returns power in 18-decimal fixed-point units so fractional PKC retains precision.
    function getBattlePower(address trainer) external view returns (uint256) {
        return deposits[trainer] * BATTLE_POWER_MULTIPLIER;
    }

    // Rank indices map to the frontend's ordered rank names.
    function getTrainerRank(address trainer) external view returns (uint8) {
        uint256 amount = deposits[trainer];
        if (amount >= 10_000 ether) return 5;
        if (amount >= 5_000 ether) return 4;
        if (amount >= 1_000 ether) return 3;
        if (amount >= 500 ether) return 2;
        if (amount >= 100 ether) return 1;
        return 0;
    }

    function getBankReserves() public view returns (uint256) {
        return token.balanceOf(address(this));
    }

    function isSolvent() external view returns (bool) {
        return getBankReserves() >= totalDeposits;
    }
}
