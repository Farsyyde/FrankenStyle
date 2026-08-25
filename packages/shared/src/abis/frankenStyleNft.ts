/**
 * ABI for FrankenStyleNFT.sol. Kept hand-in-sync with contracts/src/FrankenStyleNFT.sol
 * until the contracts package grows a build step that exports ABIs directly.
 */
export const frankenStyleNftAbi = [
  {
    type: "function",
    name: "completeFusion",
    stateMutability: "nonpayable",
    inputs: [
      { name: "user", type: "address" },
      { name: "requestId", type: "bytes32" },
      {
        name: "traits",
        type: "tuple",
        components: [
          { name: "traitTypes", type: "string[]" },
          { name: "traitValues", type: "string[]" },
          { name: "sourceChainId", type: "uint256" },
          { name: "parentCollections", type: "address[]" },
          { name: "parentTokenIds", type: "uint256[]" },
        ],
      },
    ],
    outputs: [{ name: "newTokenId", type: "uint256" }],
  },
  {
    type: "function",
    name: "getTraits",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "traitTypes", type: "string[]" },
          { name: "traitValues", type: "string[]" },
          { name: "sourceChainId", type: "uint256" },
          { name: "parentCollections", type: "address[]" },
          { name: "parentTokenIds", type: "uint256[]" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "processedRequests",
    stateMutability: "view",
    inputs: [{ name: "requestId", type: "bytes32" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "requestIdToTokenId",
    stateMutability: "view",
    inputs: [{ name: "requestId", type: "bytes32" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "ownerOf",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "tokenURI",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "event",
    name: "FusionCompleted",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "newTokenId", type: "uint256", indexed: true },
      { name: "requestId", type: "bytes32", indexed: true },
    ],
    anonymous: false,
  },
] as const;
