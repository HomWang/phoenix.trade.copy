import { useQuery } from "@tanstack/react-query";

/**
 * 用户活跃资产数据接口
 */
export interface UserActiveAssetData {
  leverage: {
    type: "cross" | "isolated";
    value: number;
  };
  marginMode: "cross" | "isolated";
  accountMode?: "classic" | "portfolio";
}

/**
 * Hyperliquid API 查询键工厂
 */
export const hyperliquidKeys = {
  all: ["hyperliquid"] as const,
  userFills: (user: string) => ["hyperliquid", "userFills", user] as const,
  userNonFundingLedger: (user: string) =>
    ["hyperliquid", "userNonFundingLedger", user] as const,
  historicalOrders: (user: string) =>
    ["hyperliquid", "historicalOrders", user] as const,
  userTwapSliceFills: (user: string) =>
    ["hyperliquid", "userTwapSliceFills", user] as const,
  meta: () => ["hyperliquid", "meta"] as const,
  metaAndAssetCtxs: () => ["hyperliquid", "metaAndAssetCtxs"] as const,
  allMids: () => ["hyperliquid", "allMids"] as const,
  l2Book: (coin: string) => ["hyperliquid", "l2Book", coin] as const,
  recentTrades: (coin: string) =>
    ["hyperliquid", "recentTrades", coin] as const,
  portfolio: (user: string) => ["hyperliquid", "portfolio", user] as const,
  activeAssetData: (user: string, coin: string) =>
    ["hyperliquid", "activeAssetData", user, coin] as const,
  referral: (user: string) => ["hyperliquid", "referral", user] as const,
  candleSnapshot: (
    coin: string,
    interval: string,
    startTime: number,
    endTime: number
  ) =>
    [
      "hyperliquid",
      "candleSnapshot",
      coin,
      interval,
      startTime,
      endTime,
    ] as const,
};

/**
 * 通用的 Hyperliquid API 请求函数
 */
export async function fetchHyperliquidInfo<T>(
  body: Record<string, any>
): Promise<T> {
  const response = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

/**
 * 获取用户成交记录
 */
export function useUserFills(userAddress: string | null) {
  return useQuery({
    queryKey: hyperliquidKeys.userFills(userAddress || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "userFills",
        user: userAddress?.toLowerCase(),
        aggregateByTime: true,
      }),
    enabled: !!userAddress,
    staleTime: 30000, // 30秒缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取用户存取款记录
 */
export function useUserNonFundingLedger(userAddress: string | null) {
  return useQuery({
    queryKey: hyperliquidKeys.userNonFundingLedger(userAddress || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "userNonFundingLedgerUpdates",
        user: userAddress?.toLowerCase(),
      }),
    enabled: !!userAddress,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取用户历史委托
 */
export function useHistoricalOrders(userAddress: string | null) {
  return useQuery({
    queryKey: hyperliquidKeys.historicalOrders(userAddress || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "historicalOrders",
        user: userAddress?.toLowerCase(),
      }),
    enabled: !!userAddress,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取 TWAP 切片成交记录
 */
export function useUserTwapSliceFills(userAddress: string | null) {
  return useQuery({
    queryKey: hyperliquidKeys.userTwapSliceFills(userAddress || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "userTwapSliceFills",
        user: userAddress?.toLowerCase(),
      }),
    enabled: !!userAddress,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取交易对元数据
 */
export function useMeta() {
  return useQuery<any>({
    queryKey: hyperliquidKeys.meta(),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "meta",
      }),
    staleTime: 5 * 60 * 1000, // 5分钟缓存，元数据更新不频繁
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取所有交易对的元数据和资产上下文（币种列表、价格、资金费率等）
 */
export function useMetaAndAssetCtxs(enabled: boolean = true) {
  return useQuery<any>({
    queryKey: hyperliquidKeys.metaAndAssetCtxs(),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "metaAndAssetCtxs",
      }),
    staleTime: 30000, // 30秒缓存
    // refetchInterval: enabled ? 30000 : false, // 30秒自动刷新
    refetchOnWindowFocus: false,
    enabled,
  });
}

/**
 * 获取所有交易对的中间价
 */
export function useAllMids(enabled: boolean = true) {
  return useQuery({
    queryKey: hyperliquidKeys.allMids(),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "allMids",
      }),
    staleTime: 10000, // 10秒缓存
    refetchInterval: enabled ? 10000 : false, // 只在启用时自动刷新
    refetchOnWindowFocus: false,
    enabled, // 控制是否启用查询
  });
}

/**
 * 获取订单簿
 */
export function useL2Book(coin: string | null) {
  return useQuery({
    queryKey: hyperliquidKeys.l2Book(coin || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "l2Book",
        coin: coin,
      }),
    enabled: !!coin,
    staleTime: 5000, // 5秒缓存
    refetchInterval: 5000, // 5秒自动刷新
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取最近成交
 */
export function useRecentTrades(coin: string | null) {
  return useQuery({
    queryKey: hyperliquidKeys.recentTrades(coin || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "recentTrades",
        coin: coin,
      }),
    enabled: !!coin,
    staleTime: 5000, // 5秒缓存
    refetchInterval: 5000, // 5秒自动刷新
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取用户投资组合历史数据
 */
export function usePortfolio(userAddress: string | null) {
  return useQuery({
    queryKey: hyperliquidKeys.portfolio(userAddress || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "portfolio",
        user: userAddress?.toLowerCase(),
      }),
    enabled: !!userAddress,
    staleTime: 60000, // 1分钟缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取用户活跃资产数据（杠杆、保证金模式等）
 */
export function useActiveAssetData(
  userAddress: string | null,
  coin: string | null
) {
  return useQuery({
    queryKey: hyperliquidKeys.activeAssetData(userAddress || "", coin || ""),
    queryFn: async (): Promise<UserActiveAssetData | null> => {
      if (!userAddress || !coin) return null;

      const data: any = await fetchHyperliquidInfo({
        type: "activeAssetData",
        user: userAddress?.toLowerCase(),
        coin: coin,
      });

      if (!data || !data.leverage) {
        return null;
      }

      // 转换为统一格式
      return {
        leverage: {
          type: (data.leverage.type as "cross" | "isolated") || "cross",
          value: data.leverage.value || 1,
        },
        marginMode: (data.leverage.type as "cross" | "isolated") || "cross",
        accountMode: "classic", // 默认为 classic 模式
      };
    },
    enabled: !!userAddress && !!coin,
    staleTime: 30000, // 30秒缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取用户邀请码信息
 */
export function useReferral(
  userAddress: string | null,
  enabled: boolean = true
) {
  return useQuery<any>({
    queryKey: hyperliquidKeys.referral(userAddress || ""),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "referral",
        user: userAddress?.toLowerCase(),
      }),
    enabled: !!userAddress && enabled,
    staleTime: 5 * 60 * 1000, // 5分钟缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * 获取 K 线数据（蜡烛图快照）
 */
export function useCandleSnapshot(
  coin: string | null,
  interval: string,
  startTime: number,
  endTime: number,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: hyperliquidKeys.candleSnapshot(
      coin || "",
      interval,
      startTime,
      endTime
    ),
    queryFn: () =>
      fetchHyperliquidInfo({
        type: "candleSnapshot",
        req: {
          coin,
          interval,
          startTime,
          endTime,
        },
      }),
    enabled: !!coin && enabled,
    staleTime: 60000, // 60秒缓存，K线数据变化不频繁
    gcTime: 5 * 60 * 1000, // 5分钟垃圾回收
    refetchOnWindowFocus: false,
  });
}
