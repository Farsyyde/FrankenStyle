// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {FrankenStyleNFT} from "../src/FrankenStyleNFT.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";

contract FrankenStyleNFTTest is Test {
    FrankenStyleNFT internal nft;

    address internal admin = makeAddr("admin");
    address internal relayer = makeAddr("relayer");
    address internal user = makeAddr("user");

    function setUp() public {
        nft = new FrankenStyleNFT(admin, relayer, "https://renderer.frankenstyle.xyz/metadata/");
    }

    function _sampleTraits() internal pure returns (FrankenStyleNFT.TraitData memory traits) {
        string[] memory types = new string[](2);
        types[0] = "Background";
        types[1] = "Eyes";
        string[] memory values = new string[](2);
        values[0] = "Cosmic Void";
        values[1] = "Laser";

        address[] memory parentCollections = new address[](2);
        parentCollections[0] = address(0xA11CE);
        parentCollections[1] = address(0xB0B);
        uint256[] memory parentTokenIds = new uint256[](2);
        parentTokenIds[0] = 1;
        parentTokenIds[1] = 42;

        traits = FrankenStyleNFT.TraitData({
            traitTypes: types,
            traitValues: values,
            sourceChainId: 8453,
            parentCollections: parentCollections,
            parentTokenIds: parentTokenIds
        });
    }

    function test_completeFusion_mintsToUser() public {
        bytes32 requestId = keccak256("request-1");

        vm.prank(relayer);
        uint256 tokenId = nft.completeFusion(user, requestId, _sampleTraits());

        assertEq(nft.ownerOf(tokenId), user);
        assertTrue(nft.processedRequests(requestId));
        assertEq(nft.requestIdToTokenId(requestId), tokenId);
    }

    function test_completeFusion_revertsForNonRelayer() public {
        bytes32 requestId = keccak256("request-1");

        vm.prank(user);
        vm.expectRevert();
        nft.completeFusion(user, requestId, _sampleTraits());
    }

    function test_completeFusion_isIdempotent() public {
        bytes32 requestId = keccak256("request-1");

        vm.prank(relayer);
        nft.completeFusion(user, requestId, _sampleTraits());

        vm.prank(relayer);
        vm.expectRevert(
            abi.encodeWithSelector(FrankenStyleNFT.RequestAlreadyProcessed.selector, requestId)
        );
        nft.completeFusion(user, requestId, _sampleTraits());
    }

    function test_completeFusion_revertsWhenPaused() public {
        vm.prank(admin);
        nft.pause();

        vm.prank(relayer);
        vm.expectRevert();
        nft.completeFusion(user, keccak256("request-1"), _sampleTraits());
    }

    function test_getTraits_returnsStoredTraits() public {
        bytes32 requestId = keccak256("request-1");

        vm.prank(relayer);
        uint256 tokenId = nft.completeFusion(user, requestId, _sampleTraits());

        FrankenStyleNFT.TraitData memory traits = nft.getTraits(tokenId);
        assertEq(traits.traitTypes.length, 2);
        assertEq(traits.traitValues[0], "Cosmic Void");
        assertEq(traits.sourceChainId, 8453);
    }

    function test_admin_canGrantAndRevokeRelayerRole() public {
        address newRelayer = makeAddr("newRelayer");

        vm.prank(admin);
        nft.grantRole(nft.RELAYER_ROLE(), newRelayer);
        assertTrue(nft.hasRole(nft.RELAYER_ROLE(), newRelayer));

        vm.prank(admin);
        nft.revokeRole(nft.RELAYER_ROLE(), relayer);
        assertFalse(nft.hasRole(nft.RELAYER_ROLE(), relayer));
    }
}
