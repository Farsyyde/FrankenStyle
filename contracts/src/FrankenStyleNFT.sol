// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title FrankenStyleNFT
/// @notice The single FrankenStyle collection, deployed on Robinhood Chain. New tokens are
/// minted only via `completeFusion()`, called by the relayer once it has verified a burn/
/// lock on a source chain and derived the fused trait set. Minting is sponsored gas for the
/// end user - the relayer (or an ERC-4337 paymaster-backed relayer signer) pays L2 gas, the
/// user pays nothing to receive the new token.
contract FrankenStyleNFT is ERC721, AccessControl, Pausable {
    bytes32 public constant RELAYER_ROLE = keccak256("RELAYER_ROLE");

    /// @notice On-chain trait record for a minted token. Full image compositing happens
    /// off-chain in the renderer service; this is enough to reconstruct it and to keep
    /// provenance (source chain + parent tokens + fusion request) verifiable on-chain.
    struct TraitData {
        string[] traitTypes;
        string[] traitValues;
        uint256 sourceChainId;
        address[] parentCollections;
        uint256[] parentTokenIds;
    }

    uint256 private _nextTokenId = 1;
    string private _baseTokenURI;

    mapping(uint256 => TraitData) private _tokenTraits;
    /// @dev requestId => already minted. Enforces idempotency so a redelivered/duplicated
    /// relayer event can never mint twice for the same source-chain burn.
    mapping(bytes32 => bool) public processedRequests;
    mapping(bytes32 => uint256) public requestIdToTokenId;

    event FusionCompleted(address indexed user, uint256 indexed newTokenId, bytes32 indexed requestId);
    event BaseURIUpdated(string baseURI);

    error RequestAlreadyProcessed(bytes32 requestId);
    error TraitArrayLengthMismatch();
    error ParentArrayLengthMismatch();

    constructor(address admin, address initialRelayer, string memory baseTokenURI)
        ERC721("FrankenStyle", "FRANKEN")
    {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        if (initialRelayer != address(0)) {
            _grantRole(RELAYER_ROLE, initialRelayer);
        }
        _baseTokenURI = baseTokenURI;
    }

    /// @notice Mint the fused NFT for a completed, verified fusion request. Relayer-only;
    /// gas is sponsored via the relayer's ERC-4337 paymaster so this is free for `user`.
    /// @param user Recipient of the new fused NFT (the wallet that burned the parents).
    /// @param requestId The BurnVault requestId this mint fulfills - enforces idempotency.
    /// @param traits Derived trait set plus provenance back to the burned parent tokens.
    function completeFusion(address user, bytes32 requestId, TraitData calldata traits)
        external
        onlyRole(RELAYER_ROLE)
        whenNotPaused
        returns (uint256 newTokenId)
    {
        if (processedRequests[requestId]) revert RequestAlreadyProcessed(requestId);
        if (traits.traitTypes.length != traits.traitValues.length) revert TraitArrayLengthMismatch();
        if (traits.parentCollections.length != traits.parentTokenIds.length) {
            revert ParentArrayLengthMismatch();
        }

        processedRequests[requestId] = true;

        newTokenId = _nextTokenId++;
        _tokenTraits[newTokenId] = traits;
        requestIdToTokenId[requestId] = newTokenId;

        _safeMint(user, newTokenId);

        emit FusionCompleted(user, newTokenId, requestId);
    }

    function getTraits(uint256 tokenId) external view returns (TraitData memory) {
        _requireOwned(tokenId);
        return _tokenTraits[tokenId];
    }

    function setBaseURI(string calldata baseTokenURI) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _baseTokenURI = baseTokenURI;
        emit BaseURIUpdated(baseTokenURI);
    }

    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    function _update(address to, uint256 tokenId, address auth)
        internal
        override
        whenNotPaused
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
