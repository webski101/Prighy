export const POIDH_ADDRESS = "0x5555Fa783936C260f77385b4E153B9725feF1719" as const;
export const BASE_CHAIN_ID = 8453;
/** poidh.xyz web ids on Base are on-chain ids + 986 (bounties 0..985 live on older contracts). */
export const POIDH_WEB_OFFSET = 986;
export const poidhBountyUrl = (onchainId: number | bigint) =>
  `https://poidh.xyz/base/bounty/${Number(onchainId) + POIDH_WEB_OFFSET}`;
export const DEFAULT_BASE_RPC = "https://mainnet.base.org";
