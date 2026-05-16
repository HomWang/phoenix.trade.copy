/**
 * 统一导出所有 React Query hooks
 * 方便组件中使用
 */

// Hyperliquid API hooks
export {
  useUserFills,
  useUserNonFundingLedger,
  useHistoricalOrders,
  useUserTwapSliceFills,
  useMeta,
  useAllMids,
  useL2Book,
  useRecentTrades,
  usePortfolio,
  useActiveAssetData,
  useCandleSnapshot,
  hyperliquidKeys,
} from "@/services/hyperliquid";

// Clearinghouse State hooks
export {
  useClearinghouseState,
  clearinghouseQueryKeys,
} from "@/services/hyperliquidState";

// Trader API hooks
export {
  usePositions,
  useTradeStats as useTraderStats,
  traderKeys,
} from "@/services/trader";

// Wallet API hooks
export {
  useSignMessage,
  useVerifySignature,
  useCreateAgentWallet,
  useAgentAuthorization,
  walletKeys,
} from "@/services/wallet";

// Agent Wallet List hook (已存在)
export { useAgentWalletList } from "@/hooks/useAgentWalletList";

// Deposit/Withdraw hooks
export {
  useWithdrawHistory,
  useInitiateWithdrawal,
  depositKeys,
} from "@/services/deposit";

// KOL API hooks
export { useKOLList, kolKeys } from "@/services/kol";

// Transaction history hooks
export { useTransactionHistory, transactionKeys } from "@/services/transaction";

// Trade & Watchlist API hooks
export {
  useAgentWalletList as useAgentWalletListApi,
  useAgentWallet,
  useTraderInfo,
  useTransactions,
  useImportApi,
  useSetLeverage,
  useUpdateIsolateMargin,
  useCreateOrder,
  useAddWatchlist,
  useRemoveWatchlist,
  apiKeys,
} from "@/services/api";

// Futures API hooks
export {
  useTradeStats as useFuturesTradeStats,
  futuresKeys,
} from "@/services/futures";
