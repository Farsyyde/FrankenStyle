/**
 * ABI for BurnVault.sol. Kept hand-in-sync with contracts/src/BurnVault.sol until the
 * contracts package grows a build step that exports ABIs directly (e.g. via
 * `forge build` + a small script copying out/BurnVault.sol/BurnVault.json here).
 */
export const burnVaultAbi = [
  {
    type: "function",
    name: "burnForFusion",
    stateMutability: "nonpayable",
    inputs: [
      { name: "collections", type: "address[]" },
      { name: "tokenIds", type: "uint256[]" },
    ],
    outputs: [{ name: "requestId", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getLockedFusion",
    stateMutability: "view",
    inputs: [{ name: "requestId", type: "bytes32" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "user", type: "address" },
          { name: "collections", type: "address[]" },
          { name: "tokenIds", type: "uint256[]" },
          { name: "requestedAt", type: "uint256" },
          { name: "status", type: "uint8" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "markCompleted",
    stateMutability: "nonpayable",
    inputs: [{ name: "requestId", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "reclaim",
    stateMutability: "nonpayable",
    inputs: [{ name: "requestId", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "relayer",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "event",
    name: "FusionRequested",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "collections", type: "address[]", indexed: false },
      { name: "tokenIds", type: "uint256[]", indexed: false },
      { name: "requestId", type: "bytes32", indexed: true },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "FusionReclaimed",
    inputs: [
      { name: "requestId", type: "bytes32", indexed: true },
      { name: "user", type: "address", indexed: true },
    ],
    anonymous: false,
  },
] as const;
