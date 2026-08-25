// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title BurnVault
/// @notice Deployed on each supported source chain (Ethereum, Base, Arbitrum, ...).
/// Users lock 2+ NFTs here to request a FrankenStyle fusion mint on Robinhood Chain.
/// NFTs are held in this vault rather than sent to a dead address so a request can be
/// reversed by the owner (e.g. relayer outage, indexer mismatch, user dispute) before
/// the fusion completes on the destination chain. Deploy the identical bytecode on every
/// source chain so `requestId` derivation and off-chain tooling stay chain-agnostic.
contract BurnVault is Ownable, Pausable, ReentrancyGuard, IERC721Receiver {
    enum FusionStatus {
        None,
        Locked,
        Completed,
        Reclaimed
    }

    struct LockedFusion {
        address user;
        address[] collections;
        uint256[] tokenIds;
        uint256 requestedAt;
        FusionStatus status;
    }

    /// @notice Minimum number of NFTs required to request a fusion.
    uint256 public constant MIN_FUSION_INPUTS = 2;

    /// @notice Monotonic nonce mixed into requestId derivation to prevent collisions.
    uint256 private _nonce;

    /// @dev requestId => locked fusion request details.
    mapping(bytes32 => LockedFusion) private _lockedFusions;

    /// @notice Optional collection allowlist. When enabled, only whitelisted collections
    /// may be burned. Mirrors the indexer's whitelist so unindexed collections can't be
    /// used to request a fusion with no trait data behind it.
    bool public allowlistEnabled;
    mapping(address => bool) public allowedCollections;

    event FusionRequested(
        address indexed user, address[] collections, uint256[] tokenIds, bytes32 indexed requestId
    );
    event FusionReclaimed(bytes32 indexed requestId, address indexed user);
    event FusionMarkedCompleted(bytes32 indexed requestId);
    event CollectionAllowlistUpdated(address indexed collection, bool allowed);
    event AllowlistEnabledUpdated(bool enabled);
    /// @notice Emitted by the owner-controlled relayer role, not the mint contract itself
    /// (that lives on the destination chain) - used to close out a request on this chain
    /// once the relayer confirms the mint succeeded, so it can no longer be reclaimed.
    address public relayer;
    event RelayerUpdated(address indexed relayer);

    error InvalidInputLength();
    error TooFewInputs();
    error NotLocked();
    error NotRequestOwner();
    error CollectionNotAllowed(address collection);
    error NotRelayer();

    constructor(address initialOwner) Ownable(initialOwner) {}

    modifier onlyRelayer() {
        if (msg.sender != relayer) revert NotRelayer();
        _;
    }

    /// @notice Lock 2+ NFTs to request a FrankenStyle fusion mint on Robinhood Chain.
    /// Caller must have approved this contract (`approve`/`setApprovalForAll`) for every
    /// token beforehand. Gas for this call is paid by the user.
    /// @param collections ERC-721 contract addresses, one per tokenId (parallel arrays).
    /// @param tokenIds Token IDs to lock, parallel to `collections`.
    /// @return requestId Deterministic id the relayer/indexer correlate this request by.
    function burnForFusion(address[] calldata collections, uint256[] calldata tokenIds)
        external
        nonReentrant
        whenNotPaused
        returns (bytes32 requestId)
    {
        uint256 len = collections.length;
        if (len != tokenIds.length) revert InvalidInputLength();
        if (len < MIN_FUSION_INPUTS) revert TooFewInputs();

        for (uint256 i = 0; i < len; ++i) {
            if (allowlistEnabled && !allowedCollections[collections[i]]) {
                revert CollectionNotAllowed(collections[i]);
            }
            IERC721(collections[i]).safeTransferFrom(msg.sender, address(this), tokenIds[i]);
        }

        requestId = keccak256(
            abi.encode(address(this), block.chainid, msg.sender, collections, tokenIds, _nonce++)
        );

        _lockedFusions[requestId] = LockedFusion({
            user: msg.sender,
            collections: collections,
            tokenIds: tokenIds,
            requestedAt: block.timestamp,
            status: FusionStatus.Locked
        });

        emit FusionRequested(msg.sender, collections, tokenIds, requestId);
    }

    /// @notice Called by the relayer once `completeFusion()` has succeeded on Robinhood
    /// Chain, so the locked NFTs can no longer be reclaimed for this request.
    function markCompleted(bytes32 requestId) external onlyRelayer {
        LockedFusion storage fusion = _lockedFusions[requestId];
        if (fusion.status != FusionStatus.Locked) revert NotLocked();
        fusion.status = FusionStatus.Completed;
        emit FusionMarkedCompleted(requestId);
    }

    /// @notice Emergency/dispute path: return locked NFTs to the requesting user without
    /// completing the fusion. Owner-gated for v1 (see docs/ARCHITECTURE.md trust
    /// assumptions) - a request-owner self-service reclaim window can be added later.
    function reclaim(bytes32 requestId) external onlyOwner nonReentrant {
        LockedFusion storage fusion = _lockedFusions[requestId];
        if (fusion.status != FusionStatus.Locked) revert NotLocked();
        fusion.status = FusionStatus.Reclaimed;

        address user = fusion.user;
        for (uint256 i = 0; i < fusion.collections.length; ++i) {
            IERC721(fusion.collections[i]).safeTransferFrom(address(this), user, fusion.tokenIds[i]);
        }

        emit FusionReclaimed(requestId, user);
    }

    function getLockedFusion(bytes32 requestId) external view returns (LockedFusion memory) {
        return _lockedFusions[requestId];
    }

    function setRelayer(address newRelayer) external onlyOwner {
        relayer = newRelayer;
        emit RelayerUpdated(newRelayer);
    }

    function setAllowlistEnabled(bool enabled) external onlyOwner {
        allowlistEnabled = enabled;
        emit AllowlistEnabledUpdated(enabled);
    }

    function setCollectionAllowed(address collection, bool allowed) external onlyOwner {
        allowedCollections[collection] = allowed;
        emit CollectionAllowlistUpdated(collection, allowed);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function onERC721Received(address, address, uint256, bytes calldata)
        external
        pure
        override
        returns (bytes4)
    {
        return IERC721Receiver.onERC721Received.selector;
    }
}
