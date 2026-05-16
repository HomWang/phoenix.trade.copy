import { useState, useEffect } from "react";
import { useAtomValue } from "jotai";
import { userWalletAddressAtom } from "@/stores";
import { useWebSocketSubscription } from "./useWebSocketSubscription";
import {
  useClearinghouseState,
  HyperliquidStateService,
} from "@/services/hyperliquidState";

/**
 * Hyperliquid 用户状态
 */
interface UserState {
  assetPositions: Array<{
    position: {
      coin: string;
      entryPx: string;
      leverage: {
        type: string;
        value: number;
      };
      liquidationPx: string | null;
      marginUsed: string;
      positionValue: string;
      returnOnEquity: string;
      szi: string;
      unrealizedPnl: string;
    };
    type: string;
  }>;
  crossMarginSummary: {
    accountValue: string;
    totalMarginUsed: string;
    totalNtlPos: string;
    totalRawUsd: string;
  };
  marginSummary: {
    accountValue: string;
    totalMarginUsed: string;
    totalNtlPos: string;
    totalRawUsd: string;
  };
  withdrawable: string;
}

/**
 * Hyperliquid 余额数据
 */
export interface HyperliquidBalance {
  accountValue: number; // 账户价值
  withdrawable: number; // 可提取余额
  totalMarginUsed: number; // 已用保证金
  marginUsageRate: number; // 保证金使用率 (%)
  totalPnl: number; // 总盈亏
}

/**
 * 获取 Hyperliquid 账户余额
 */
export function useHyperliquidBalance() {
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const normalizedAddress = userWalletAddress?.toLowerCase();
  const [balance, setBalance] = useState<HyperliquidBalance | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // 使用统一的 clearinghouse state 服务
  const {
    data: clearinghouseData,
    loading: stateLoading,
    refetch,
  } = useClearinghouseState(userWalletAddress);

  const fetchBalance = async () => {
    if (!userWalletAddress) {
      setBalance(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // 使用统一的服务获取数据
      const data = await HyperliquidStateService.getClearinghouseState(
        userWalletAddress,
        true
      );

      if (data) {
        updateBalanceFromData(data);
      } else {
        setBalance(null);
      }
    } catch (err) {
      console.error("❌ Error fetching Hyperliquid balance:", err);
      setError(err as Error);
      setBalance(null);
    } finally {
      setLoading(false);
    }
  };

  // 从 API 响应数据更新余额
  const updateBalanceFromData = (data: any) => {
    // 优先使用 marginSummary，如果不存在则使用 crossMarginSummary
    const summary = data.marginSummary || data.crossMarginSummary;

    const accountValue = parseFloat(summary?.accountValue || "0");
    const withdrawable = parseFloat(data.withdrawable || "0");
    const totalMarginUsed = parseFloat(summary?.totalMarginUsed || "0");

    const marginUsageRate =
      accountValue > 0 ? (totalMarginUsed / accountValue) * 100 : 0;

    // 计算总盈亏
    let totalPnl = 0;
    if (data.assetPositions) {
      totalPnl = data.assetPositions.reduce((sum: number, pos: any) => {
        return sum + parseFloat(pos.position?.unrealizedPnl || "0");
      }, 0);
    }

    setBalance({
      accountValue,
      withdrawable,
      totalMarginUsed,
      marginUsageRate,
      totalPnl,
    });
  };

  // 首次加载时通过 REST API 获取数据
  useEffect(() => {
    if (userWalletAddress) {
      fetchBalance();
    }
  }, [userWalletAddress]);

  // WebSocket 订阅 - 使用统一的 Hook
  useWebSocketSubscription(
    {
      type: "webData2",
      user: normalizedAddress || "",
    },
    message => {
      // 处理用户数据更新 - 必须验证是当前登录用户的数据
      if (
        message.channel === "webData2" &&
        message.data &&
        message.data.user?.toLowerCase() === normalizedAddress
      ) {
        const data: UserState = message.data.clearinghouseState;
        if (data) {
          updateBalanceFromData(data);
        }
      }
    },
    [normalizedAddress]
  );

  // 监听 clearinghouse data 变化，自动更新余额
  useEffect(() => {
    if (clearinghouseData) {
      updateBalanceFromData(clearinghouseData);
    } else {
      setBalance(null);
    }
  }, [clearinghouseData]);

  return {
    balance,
    loading: loading || stateLoading,
    error,
    refetch: fetchBalance,
  };
}
