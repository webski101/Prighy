// Copied verbatim (internalType stripped) from poidh's own app source:
// https://github.com/picsoritdidnthappen/poidh-app/blob/main/src/constant/abi/abi.ts (PoidhV3)
// https://github.com/picsoritdidnthappen/poidh-app/blob/main/src/constant/abi/abiNFT.ts (PoidhV3 NFT)
// Only the entries this app uses are kept.
export const poidhAbi = [
  {
    "inputs": [
      {
        "name": "bountyId",
        "type": "uint256"
      }
    ],
    "name": "getParticipants",
    "outputs": [
      {
        "name": "",
        "type": "address[]"
      },
      {
        "name": "",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "name": "id",
        "type": "uint256"
      },
      {
        "indexed": true,
        "name": "issuer",
        "type": "address"
      },
      {
        "indexed": false,
        "name": "title",
        "type": "string"
      },
      {
        "indexed": false,
        "name": "description",
        "type": "string"
      },
      {
        "indexed": false,
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "name": "createdAt",
        "type": "uint256"
      },
      {
        "indexed": false,
        "name": "isOpenBounty",
        "type": "bool"
      },
      {
        "indexed": false,
        "name": "round",
        "type": "uint256"
      }
    ],
    "name": "BountyCreated",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "MIN_BOUNTY_AMOUNT",
    "outputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "bounties",
    "outputs": [
      {
        "name": "id",
        "type": "uint256"
      },
      {
        "name": "issuer",
        "type": "address"
      },
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "description",
        "type": "string"
      },
      {
        "name": "amount",
        "type": "uint256"
      },
      {
        "name": "claimer",
        "type": "address"
      },
      {
        "name": "createdAt",
        "type": "uint256"
      },
      {
        "name": "claimId",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "bountyCounter",
    "outputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "claims",
    "outputs": [
      {
        "name": "id",
        "type": "uint256"
      },
      {
        "name": "issuer",
        "type": "address"
      },
      {
        "name": "bountyId",
        "type": "uint256"
      },
      {
        "name": "bountyIssuer",
        "type": "address"
      },
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "description",
        "type": "string"
      },
      {
        "name": "createdAt",
        "type": "uint256"
      },
      {
        "name": "accepted",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "description",
        "type": "string"
      }
    ],
    "name": "createOpenBounty",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "offset",
        "type": "uint256"
      }
    ],
    "name": "getBounties",
    "outputs": [
      {
        "components": [
          {
            "name": "id",
            "type": "uint256"
          },
          {
            "name": "issuer",
            "type": "address"
          },
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "description",
            "type": "string"
          },
          {
            "name": "amount",
            "type": "uint256"
          },
          {
            "name": "claimer",
            "type": "address"
          },
          {
            "name": "createdAt",
            "type": "uint256"
          },
          {
            "name": "claimId",
            "type": "uint256"
          }
        ],
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getBountiesLength",
    "outputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "bountyId",
        "type": "uint256"
      },
      {
        "name": "offset",
        "type": "uint256"
      }
    ],
    "name": "getClaimsByBountyId",
    "outputs": [
      {
        "components": [
          {
            "name": "id",
            "type": "uint256"
          },
          {
            "name": "issuer",
            "type": "address"
          },
          {
            "name": "bountyId",
            "type": "uint256"
          },
          {
            "name": "bountyIssuer",
            "type": "address"
          },
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "description",
            "type": "string"
          },
          {
            "name": "createdAt",
            "type": "uint256"
          },
          {
            "name": "accepted",
            "type": "bool"
          }
        ],
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "poidhNft",
    "outputs": [
      {
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

export const poidhNftAbi = [
  {
    "inputs": [
      {
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "tokenURI",
    "outputs": [
      {
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;
