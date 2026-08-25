// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {BurnVault} from "../src/BurnVault.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

contract MockNFT is ERC721 {
    uint256 public nextId = 1;

    constructor() ERC721("Mock", "MOCK") {}

    function mint(address to) external returns (uint256 id) {
        id = nextId++;
        _mint(to, id);
    }
}

contract BurnVaultTest is Test {
    BurnVault internal vault;
    MockNFT internal collectionA;
    MockNFT internal collectionB;

    address internal owner = makeAddr("owner");
    address internal relayer = makeAddr("relayer");
    address internal user = makeAddr("user");

    function setUp() public {
        vm.prank(owner);
        vault = new BurnVault(owner);

        vm.prank(owner);
        vault.setRelayer(relayer);

        collectionA = new MockNFT();
        collectionB = new MockNFT();
    }

    function _mintAndApprove(MockNFT nft) internal returns (uint256 tokenId) {
        tokenId = nft.mint(user);
        vm.prank(user);
        nft.approve(address(vault), tokenId);
    }

    function test_burnForFusion_locksNftsAndEmitsEvent() public {
        uint256 tokenA = _mintAndApprove(collectionA);
        uint256 tokenB = _mintAndApprove(collectionB);

        address[] memory collections = new address[](2);
        collections[0] = address(collectionA);
        collections[1] = address(collectionB);
        uint256[] memory tokenIds = new uint256[](2);
        tokenIds[0] = tokenA;
        tokenIds[1] = tokenB;

        vm.expectEmit(true, false, false, false);
        emit BurnVault.FusionRequested(user, collections, tokenIds, bytes32(0));

        vm.prank(user);
        bytes32 requestId = vault.burnForFusion(collections, tokenIds);

        assertEq(collectionA.ownerOf(tokenA), address(vault));
        assertEq(collectionB.ownerOf(tokenB), address(vault));

        BurnVault.LockedFusion memory locked = vault.getLockedFusion(requestId);
        assertEq(locked.user, user);
        assertEq(uint8(locked.status), uint8(BurnVault.FusionStatus.Locked));
    }

    function test_burnForFusion_revertsBelowMinimum() public {
        uint256 tokenA = _mintAndApprove(collectionA);

        address[] memory collections = new address[](1);
        collections[0] = address(collectionA);
        uint256[] memory tokenIds = new uint256[](1);
        tokenIds[0] = tokenA;

        vm.prank(user);
        vm.expectRevert(BurnVault.TooFewInputs.selector);
        vault.burnForFusion(collections, tokenIds);
    }

    function test_burnForFusion_revertsOnMismatchedArrayLengths() public {
        address[] memory collections = new address[](2);
        uint256[] memory tokenIds = new uint256[](1);

        vm.prank(user);
        vm.expectRevert(BurnVault.InvalidInputLength.selector);
        vault.burnForFusion(collections, tokenIds);
    }

    function test_burnForFusion_revertsWhenPaused() public {
        uint256 tokenA = _mintAndApprove(collectionA);
        uint256 tokenB = _mintAndApprove(collectionB);

        vm.prank(owner);
        vault.pause();

        address[] memory collections = new address[](2);
        collections[0] = address(collectionA);
        collections[1] = address(collectionB);
        uint256[] memory tokenIds = new uint256[](2);
        tokenIds[0] = tokenA;
        tokenIds[1] = tokenB;

        vm.prank(user);
        vm.expectRevert();
        vault.burnForFusion(collections, tokenIds);
    }

    function test_allowlist_blocksNonWhitelistedCollection() public {
        vm.startPrank(owner);
        vault.setAllowlistEnabled(true);
        vault.setCollectionAllowed(address(collectionA), true);
        vm.stopPrank();

        uint256 tokenA = _mintAndApprove(collectionA);
        uint256 tokenB = _mintAndApprove(collectionB);

        address[] memory collections = new address[](2);
        collections[0] = address(collectionA);
        collections[1] = address(collectionB);
        uint256[] memory tokenIds = new uint256[](2);
        tokenIds[0] = tokenA;
        tokenIds[1] = tokenB;

        vm.prank(user);
        vm.expectRevert(abi.encodeWithSelector(BurnVault.CollectionNotAllowed.selector, address(collectionB)));
        vault.burnForFusion(collections, tokenIds);
    }

    function test_reclaim_returnsNftsToUser() public {
        uint256 tokenA = _mintAndApprove(collectionA);
        uint256 tokenB = _mintAndApprove(collectionB);

        address[] memory collections = new address[](2);
        collections[0] = address(collectionA);
        collections[1] = address(collectionB);
        uint256[] memory tokenIds = new uint256[](2);
        tokenIds[0] = tokenA;
        tokenIds[1] = tokenB;

        vm.prank(user);
        bytes32 requestId = vault.burnForFusion(collections, tokenIds);

        vm.prank(owner);
        vault.reclaim(requestId);

        assertEq(collectionA.ownerOf(tokenA), user);
        assertEq(collectionB.ownerOf(tokenB), user);
    }

    function test_reclaim_revertsForNonOwner() public {
        uint256 tokenA = _mintAndApprove(collectionA);
        uint256 tokenB = _mintAndApprove(collectionB);

        address[] memory collections = new address[](2);
        collections[0] = address(collectionA);
        collections[1] = address(collectionB);
        uint256[] memory tokenIds = new uint256[](2);
        tokenIds[0] = tokenA;
        tokenIds[1] = tokenB;

        vm.prank(user);
        bytes32 requestId = vault.burnForFusion(collections, tokenIds);

        vm.prank(user);
        vm.expectRevert();
        vault.reclaim(requestId);
    }

    function test_markCompleted_onlyRelayer() public {
        uint256 tokenA = _mintAndApprove(collectionA);
        uint256 tokenB = _mintAndApprove(collectionB);

        address[] memory collections = new address[](2);
        collections[0] = address(collectionA);
        collections[1] = address(collectionB);
        uint256[] memory tokenIds = new uint256[](2);
        tokenIds[0] = tokenA;
        tokenIds[1] = tokenB;

        vm.prank(user);
        bytes32 requestId = vault.burnForFusion(collections, tokenIds);

        vm.prank(user);
        vm.expectRevert(BurnVault.NotRelayer.selector);
        vault.markCompleted(requestId);

        vm.prank(relayer);
        vault.markCompleted(requestId);

        vm.prank(owner);
        vm.expectRevert(BurnVault.NotLocked.selector);
        vault.reclaim(requestId);
    }
}
