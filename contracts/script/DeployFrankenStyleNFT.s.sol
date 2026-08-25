// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {FrankenStyleNFT} from "../src/FrankenStyleNFT.sol";

/// @notice Deploys the FrankenStyleNFT collection to Robinhood Chain.
///
///   forge script script/DeployFrankenStyleNFT.s.sol:DeployFrankenStyleNFT \
///     --rpc-url robinhood_chain_testnet --broadcast
contract DeployFrankenStyleNFT is Script {
    function run() external returns (FrankenStyleNFT nft) {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address relayer = vm.envOr("RELAYER_ADDRESS", deployer);
        string memory baseURI =
            vm.envOr("METADATA_BASE_URI", string("https://renderer.frankenstyle.xyz/metadata/"));

        vm.startBroadcast(deployerKey);

        nft = new FrankenStyleNFT(deployer, relayer, baseURI);

        vm.stopBroadcast();

        console.log("FrankenStyleNFT deployed to:", address(nft));
        console.log("Admin:", deployer);
        console.log("Relayer:", relayer);
    }
}
