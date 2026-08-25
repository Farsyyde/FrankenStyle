// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {BurnVault} from "../src/BurnVault.sol";

/// @notice Deploys BurnVault to a source chain. Run once per source chain
/// (Ethereum, Base, Arbitrum, ...) with the same constructor args so the
/// deployed bytecode/behavior is identical everywhere.
///
///   forge script script/DeployBurnVault.s.sol:DeployBurnVault \
///     --rpc-url base_sepolia --broadcast --verify
contract DeployBurnVault is Script {
    function run() external returns (BurnVault vault) {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address relayer = vm.envOr("RELAYER_ADDRESS", deployer);

        vm.startBroadcast(deployerKey);

        vault = new BurnVault(deployer);
        vault.setRelayer(relayer);

        vm.stopBroadcast();

        console.log("BurnVault deployed to:", address(vault));
        console.log("Owner:", deployer);
        console.log("Relayer:", relayer);
    }
}
