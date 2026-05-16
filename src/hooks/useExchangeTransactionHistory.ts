import { useAtomValue } from "jotai";
import { selectedExchangeAtom, ExchangeType } from "@/stores/settings";
import { getTransactionHistory as getHyperliquidHistory } from "@/services/transaction";
import type { DepositRecord, WithdrawRecord } from "@/services/transaction";

/**
 * 获取交易历史的函数
 */
export async function getExchangeTransactionHistory(
  userAddress: string,
  exchange: ExchangeType
): Promise<{
  deposits: DepositRecord[];
  withdraws: WithdrawRecord[];
}> {
  switch (exchange) {
    case "hyperliquid":
      return getHyperliquidHistory(userAddress);

    case "aster":
      // TODO: 实现 Aster 交易所历史记录获取
      return { deposits: [], withdraws: [] };

    case "binance":
      // TODO: 实现 Binance 交易所历史记录获取
      return { deposits: [], withdraws: [] };

    default:
      return getHyperliquidHistory(userAddress);
  }
}

/**
 * 统一的交易所历史记录 Hook
 */
export function useExchangeTransactionHistory() {
  const selectedExchange = useAtomValue(selectedExchangeAtom);

  return {
    getHistory: (userAddress: string) =>
      getExchangeTransactionHistory(userAddress, selectedExchange),
    exchange: selectedExchange,
  };
}
