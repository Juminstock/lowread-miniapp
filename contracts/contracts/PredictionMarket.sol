// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * PredictionMarket — binary prediction pools settled in USDSC.
 *
 * Fee model:
 *   - Protocol takes 20% of the total pool on resolution.
 *   - Winners share the remaining 80%, proportional to their bet size.
 *   - If no winner is declared, the entire pool goes to the protocol.
 *
 * Security assumptions:
 *   - Owner is a trusted multisig/oracle that resolves pools.
 *   - USDSC is a standard ERC-20 with no fee-on-transfer or rebase mechanics.
 */
contract PredictionMarket is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable usdsc;

    uint256 public constant FEE_BPS = 2_000;  // 20 %
    uint256 public constant BPS_BASE = 10_000;
    uint256 public constant MIN_BET = 1e6;    // 1 USDSC (6 decimals)

    enum Option   { None, A, B }
    enum PoolStatus { Open, Resolved, NoWinner }

    struct Pool {
        string question;
        string optionA;
        string optionB;
        uint256 deadline;
        uint256 totalA;
        uint256 totalB;
        Option  winner;
        PoolStatus status;
        address creator;
    }

    uint256 public poolCount;
    uint256 public accumulatedFees;

    mapping(uint256 => Pool) private _pools;
    // poolId => user => Option => amount
    mapping(uint256 => mapping(address => mapping(Option => uint256))) private _bets;
    // poolId => user => has claimed
    mapping(uint256 => mapping(address => bool)) private _claimed;

    event PoolCreated(
        uint256 indexed poolId,
        address indexed creator,
        string question,
        string optionA,
        string optionB,
        uint256 deadline
    );
    event BetPlaced(uint256 indexed poolId, address indexed bettor, Option option, uint256 amount);
    event PoolResolved(uint256 indexed poolId, Option winner, uint256 fee);
    event PoolNoWinner(uint256 indexed poolId, uint256 amountToProtocol);
    event WinningsClaimed(uint256 indexed poolId, address indexed user, uint256 amount);
    event FeesWithdrawn(address indexed to, uint256 amount);

    constructor(address _usdsc, address _owner) Ownable(_owner) {
        require(_usdsc != address(0), "zero usdsc");
        usdsc = IERC20(_usdsc);
    }

    // -------------------------------------------------------------------------
    // Pool lifecycle
    // -------------------------------------------------------------------------

    function createPool(
        string calldata question,
        string calldata optionA,
        string calldata optionB,
        uint256 deadline
    ) external returns (uint256 poolId) {
        require(deadline > block.timestamp, "deadline in past");
        require(bytes(question).length > 0, "empty question");
        require(bytes(optionA).length > 0 && bytes(optionB).length > 0, "empty option");

        poolId = poolCount++;
        _pools[poolId] = Pool({
            question:  question,
            optionA:   optionA,
            optionB:   optionB,
            deadline:  deadline,
            totalA:    0,
            totalB:    0,
            winner:    Option.None,
            status:    PoolStatus.Open,
            creator:   msg.sender
        });

        emit PoolCreated(poolId, msg.sender, question, optionA, optionB, deadline);
    }

    function placeBet(uint256 poolId, Option option, uint256 amount) external nonReentrant {
        Pool storage pool = _pools[poolId];
        require(pool.status == PoolStatus.Open, "pool not open");
        require(block.timestamp < pool.deadline, "deadline passed");
        require(option == Option.A || option == Option.B, "invalid option");
        require(amount >= MIN_BET, "below minimum bet");

        _bets[poolId][msg.sender][option] += amount;

        if (option == Option.A) {
            pool.totalA += amount;
        } else {
            pool.totalB += amount;
        }

        usdsc.safeTransferFrom(msg.sender, address(this), amount);
        emit BetPlaced(poolId, msg.sender, option, amount);
    }

    // -------------------------------------------------------------------------
    // Resolution — owner only
    // -------------------------------------------------------------------------

    function resolvePool(uint256 poolId, Option winner) external onlyOwner {
        Pool storage pool = _pools[poolId];
        require(pool.status == PoolStatus.Open, "already resolved");
        require(block.timestamp >= pool.deadline, "deadline not reached");
        require(winner == Option.A || winner == Option.B, "invalid winner");

        pool.winner = winner;
        pool.status = PoolStatus.Resolved;

        uint256 total = pool.totalA + pool.totalB;
        uint256 fee   = (total * FEE_BPS) / BPS_BASE;
        accumulatedFees += fee;

        emit PoolResolved(poolId, winner, fee);
    }

    // Called when neither option can be declared the winner.
    // The full pool goes to the protocol as per spec.
    function resolvePoolNoWinner(uint256 poolId) external onlyOwner {
        Pool storage pool = _pools[poolId];
        require(pool.status == PoolStatus.Open, "already resolved");
        require(block.timestamp >= pool.deadline, "deadline not reached");

        pool.status = PoolStatus.NoWinner;

        uint256 total = pool.totalA + pool.totalB;
        accumulatedFees += total;

        emit PoolNoWinner(poolId, total);
    }

    // -------------------------------------------------------------------------
    // Claiming
    // -------------------------------------------------------------------------

    function claimWinnings(uint256 poolId) external nonReentrant {
        Pool storage pool = _pools[poolId];
        require(pool.status == PoolStatus.Resolved, "not resolved");
        require(!_claimed[poolId][msg.sender], "already claimed");

        uint256 userBet = _bets[poolId][msg.sender][pool.winner];
        require(userBet > 0, "no winning bet");

        _claimed[poolId][msg.sender] = true;

        uint256 total       = pool.totalA + pool.totalB;
        uint256 winnerPool  = pool.winner == Option.A ? pool.totalA : pool.totalB;
        uint256 payoutTotal = (total * (BPS_BASE - FEE_BPS)) / BPS_BASE; // 80% of total
        uint256 payout      = (payoutTotal * userBet) / winnerPool;

        usdsc.safeTransfer(msg.sender, payout);
        emit WinningsClaimed(poolId, msg.sender, payout);
    }

    // -------------------------------------------------------------------------
    // Protocol fee withdrawal
    // -------------------------------------------------------------------------

    function withdrawFees(address to) external onlyOwner {
        require(to != address(0), "zero address");
        uint256 amount = accumulatedFees;
        require(amount > 0, "nothing to withdraw");
        accumulatedFees = 0;
        usdsc.safeTransfer(to, amount);
        emit FeesWithdrawn(to, amount);
    }

    // -------------------------------------------------------------------------
    // View helpers
    // -------------------------------------------------------------------------

    function getPool(uint256 poolId) external view returns (Pool memory) {
        return _pools[poolId];
    }

    function getUserBets(
        uint256 poolId,
        address user
    ) external view returns (uint256 betA, uint256 betB) {
        betA = _bets[poolId][user][Option.A];
        betB = _bets[poolId][user][Option.B];
    }

    function hasClaimed(uint256 poolId, address user) external view returns (bool) {
        return _claimed[poolId][user];
    }
}
