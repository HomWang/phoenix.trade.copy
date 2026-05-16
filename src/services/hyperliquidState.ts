import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

// Hyperliquid clearinghouse state 数据类型
export interface ClearinghouseState {
  assetPositions: Array<{
    position: {
      coin: string;
      entryPx: string | null;
      leverage: {
        type: string;
        value: number;
        rawUsd: string;
      };
      liquidationPx: string | null;
      marginUsed: string;
      maxLeverage: number;
      positionValue: string;
      returnOnEquity: string;
      szi: string;
      unrealizedPnl: string;
    };
    type: string;
  }>;
  crossMaintenanceMarginUsed: string;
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
  time: number;
  withdrawable: string;
  approvedAgents?: string[]; // 用于检查agent授权状态
}

// Query Keys
export const clearinghouseQueryKeys = {
  all: ["clearinghouse"] as const,
  user: (address: string) => ["clearinghouse", address] as const,
};

// 获取 clearinghouse state 的服务
export class HyperliquidStateService {
  private static CACHE_DURATION = 30000; // 30秒缓存
  private static ongoingRequests = new Map<
    string,
    Promise<ClearinghouseState | null>
  >();

  // 向后兼容方法（建议使用 useClearinghouseState Hook）
  static async getClearinghouseState(
    userAddress: string,
    forceRefresh = false
  ): Promise<ClearinghouseState | null> {
    return this.fetchClearinghouseState(userAddress);
  }

  // 实际的API请求（带请求去重）
  static async fetchClearinghouseState(
    userAddress: string
  ): Promise<ClearinghouseState | null> {
    // 如果已有正在进行的请求，直接返回
    if (this.ongoingRequests.has(userAddress)) {
      return this.ongoingRequests.get(userAddress)!;
    }

    // 创建新请求
    const requestPromise = (async () => {
      try {
        const response = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "clearinghouseState",
            user: userAddress,
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data: ClearinghouseState = await response.json();
        return data;
      } catch (error) {
        console.error("❌ 获取 clearinghouse state 失败:", error);
        return null;
      } finally {
        // 请求完成后清除
        this.ongoingRequests.delete(userAddress);
      }
    })();

    // 存储正在进行的请求
    this.ongoingRequests.set(userAddress, requestPromise);
    return requestPromise;
  }

  // 检查agent授权状态（从缓存的数据中提取）
  static checkAgentAuthorization(
    clearinghouseState: ClearinghouseState | null,
    agentAddress: string
  ): boolean {
    if (
      !clearinghouseState?.approvedAgents ||
      !Array.isArray(clearinghouseState.approvedAgents)
    ) {
      return false;
    }

    return clearinghouseState.approvedAgents.some(
      (agent: string) => agent.toLowerCase() === agentAddress.toLowerCase()
    );
  }

  // 获取余额信息
  static getBalanceInfo(clearinghouseState: ClearinghouseState | null) {
    if (!clearinghouseState) {
      return {
        accountValue: "0",
        totalMarginUsed: "0",
        withdrawable: "0",
        totalNtlPos: "0",
      };
    }

    return {
      accountValue: clearinghouseState.marginSummary?.accountValue || "0",
      totalMarginUsed: clearinghouseState.marginSummary?.totalMarginUsed || "0",
      withdrawable: clearinghouseState.withdrawable || "0",
      totalNtlPos: clearinghouseState.marginSummary?.totalNtlPos || "0",
    };
  }

  // 获取持仓信息
  static getPositionInfo(
    clearinghouseState: ClearinghouseState | null,
    symbol?: string
  ) {
    if (!clearinghouseState?.assetPositions) {
      return symbol ? null : [];
    }

    const positions = clearinghouseState.assetPositions.filter(
      pos => pos.position && parseFloat(pos.position.szi) !== 0
    );

    if (symbol) {
      return (
        positions.find(pos => pos.position.coin === symbol)?.position || null
      );
    }

    return positions.map(pos => pos.position);
  }
}

// React Hook 用于获取 clearinghouse state（使用 react-query）
export const useClearinghouseState = (userAddress: string | null) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: clearinghouseQueryKeys.user(userAddress || ""),
    queryFn: () =>
      HyperliquidStateService.fetchClearinghouseState(userAddress!),
    enabled: !!userAddress,
    staleTime: 30000, // 30秒缓存
    gcTime: 5 * 60 * 1000, // 5分钟垃圾回收时间 (原 cacheTime)
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const refetch = useCallback(() => {
    if (userAddress) {
      queryClient.invalidateQueries({
        queryKey: clearinghouseQueryKeys.user(userAddress),
      });
    }
  }, [userAddress, queryClient]);

  return {
    data: query.data || null,
    loading: query.isLoading,
    error: query.error ? String(query.error) : null,
    refetch,
  };
};
