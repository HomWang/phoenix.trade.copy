/**
 * 交易相关 API 服务
 */
import { getAsterKlines } from "./aster";
import type { ExchangeType } from "@/stores/settings";
import { hyperliquidKeys } from "./hyperliquid";
import { useQuery } from "@tanstack/react-query";

const HYPERLIQUID_API = "https://api.hyperliquid.xyz";

// 用于手动管理缓存的 QueryClient（从全局获取）
let queryClientInstance: any = null;

/**
 * 设置 QueryClient 实例（由 main.tsx 调用）
 */
export function setQueryClient(client: any) {
  queryClientInstance = client;
}

/**
 * 获取交易数据（K线）- 支持多交易所
 */
export async function getTradingData(
  symbol: string,
  interval: string,
  periodParams: { from: number; to: number },
  exchange: ExchangeType = "hyperliquid"
) {
  // 如果是 Aster 交易所，使用 Aster API
  if (exchange === "aster") {
    try {
      const data = await getAsterKlines({
        symbol,
        interval,
        startTime: periodParams.from * 1000,
        endTime: periodParams.to * 1000,
        limit: 200,
      });

      // 转换为统一格式
      return data.map((bar: any) => ({
        time: bar.timestamp,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume || 0,
      }));
    } catch (error) {
      console.error("Get Aster trading data error:", error);
      return [];
    }
  }

  // Hyperliquid 交易所逻辑
  try {
    // 如果有 QueryClient，使用缓存
    if (queryClientInstance) {
      const queryKey = hyperliquidKeys.candleSnapshot(
        symbol,
        interval,
        periodParams.from * 1000,
        periodParams.to * 1000
      );

      // 尝试从缓存获取
      const cachedData = queryClientInstance.getQueryData(queryKey);
      if (cachedData) {
        return transformCandleData(cachedData);
      }

      // 缓存未命中，发起请求并缓存
      const data = await queryClientInstance.fetchQuery({
        queryKey,
        queryFn: () =>
          fetch(`${HYPERLIQUID_API}/info`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "candleSnapshot",
              req: {
                coin: symbol,
                interval,
                startTime: periodParams.from * 1000,
                endTime: periodParams.to * 1000,
              },
            }),
          }).then(res => res.json()),
        staleTime: 60000, // 60秒缓存
        gcTime: 5 * 60 * 1000, // 5分钟垃圾回收
      });

      return transformCandleData(data);
    }

    // 降级方案：无缓存直接请求
    const response = await fetch(`${HYPERLIQUID_API}/info`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "candleSnapshot",
        req: {
          coin: symbol,
          interval,
          startTime: periodParams.from * 1000,
          endTime: periodParams.to * 1000,
        },
      }),
    });

    const data = await response.json();
    return transformCandleData(data);
  } catch (error) {
    console.error("Get trading data error:", error);
    return [];
  }
}

/**
 * 转换 candle 数据为统一格式
 */
function transformCandleData(data: any) {
  // 检查响应格式
  if (!data) {
    console.error("Empty response from API");
    return [];
  }

  // Hyperliquid 可能返回不同格式的数据
  let candles = [];

  if (Array.isArray(data)) {
    candles = data;
  } else if (data.candles && Array.isArray(data.candles)) {
    candles = data.candles;
  } else if (data.data && Array.isArray(data.data)) {
    candles = data.data;
  } else {
    console.error("Unexpected API response format:", data);
    return [];
  }

  // 转换为统一格式
  return candles.map((candle: any) => ({
    time: candle.t || candle.time || candle.timestamp,
    open: parseFloat(candle.o || candle.open),
    high: parseFloat(candle.h || candle.high),
    low: parseFloat(candle.l || candle.low),
    close: parseFloat(candle.c || candle.close),
    volume: parseFloat(candle.v || candle.volume || 0),
  }));
}

/**
 * 交易统计数据类型定义
 */
export interface TradeStatsPosition {
  address: string;
  direction: "long" | "short";
  size: string;
  open_price: string;
  worth: string;
  unrealized_pnl: string;
  liquidation_price: string;
  remark?: string; // 备注
}

export interface TradeStatsResponse {
  code: number;
  message: string;
  data: {
    long_worth: number;
    short_worth: number;
    long_count: number;
    short_count: number;
    liquidation_price: Record<string, number>;
    positions: TradeStatsPosition[];
  };
}

/**
 * 获取交易统计数据
 * @param coin 币种符号，如 "btc"
 */
export async function getTradeStats(coin: string): Promise<TradeStatsResponse> {
  const API_BASE = "https://demoapi.bestrader.ai/api";

  try {
    const response = await fetch(
      `${API_BASE}/trade_stats/${coin.toLowerCase()}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Get trade stats error:", error);
    throw error;
  }
}

// Query keys factory for futures
export const futuresKeys = {
  all: ["futures"] as const,
  tradeStats: (coin: string) =>
    [...futuresKeys.all, "tradeStats", coin] as const,
};

/**
 * Hook: 获取交易统计数据
 */
export function useTradeStats(coin: string | null) {
  return useQuery({
    queryKey: futuresKeys.tradeStats(coin?.toLowerCase() || ""),
    queryFn: () => getTradeStats(coin!),
    enabled: !!coin,
    staleTime: 60000, // 60秒缓存
    refetchOnWindowFocus: false,
  });
}
