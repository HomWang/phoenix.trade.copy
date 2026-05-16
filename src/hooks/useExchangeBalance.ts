import { useAtomValue } from "jotai";
import { selectedExchangeAtom } from "@/stores/settings";
import { useHyperliquidBalance } from "./useHyperliquidBalance";

/**
 * 统一的交易所余额 Hook
 * 根据当前选择的交易所返回对应的余额数据
 */
export function useExchangeBalance() {
  const selectedExchange = useAtomValue(selectedExchangeAtom);

  // Hyperliquid
  const hyperliquidBalance = useHyperliquidBalance();

  // 根据交易所类型返回对应数据
  switch (selectedExchange) {
    case "hyperliquid":
      return hyperliquidBalance;

    case "aster":
      // TODO: 实现 Aster 交易所余额获取
      return {
        balance: null,
        loading: false,
        refetch: async () => {},
      };

    case "binance":
      // TODO: 实现 Binance 交易所余额获取
      return {
        balance: null,
        loading: false,
        refetch: async () => {},
      };

    default:
      return hyperliquidBalance;
  }
}
