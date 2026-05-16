import { request } from "@/utils/request";
import { useQuery } from "@tanstack/react-query";

// 仓位数据接口
export interface Position {
  symbol: string; // 交易对
  direction: "long" | "short"; // 方向
  size: string; // 持仓量
  open_price: string; // 开仓价格
  close_price: string; // 平仓价格
  start_time: number; // 开仓时间
  end_time: number; // 平仓时间
  total_fee: string; // 手续费
  profit: string; // 收益
}

// 交易统计数据接口
export interface TradeStats {
  remark: string; // 备注
  is_watched: boolean; // 是否已关注
  trade_count: number; // 总交易次数
  trade_win_count: number; // 盈利次数
  trade_lose_count: number; // 亏损次数
  trade_win_rate: number; // 胜率
  risk_reward_ratio: number; // 盈亏比
  profit_total: number; // 总盈利
  long_profit: number; // 多单盈利
  short_profit: number; // 空单盈利
  long_count: number; // 多单次数
  short_count: number; // 空单次数
  min_hold_time: string; // 最小持仓时间
  max_hold_time: string; // 最大持仓时间
  avg_hold_time: string; // 平均持仓时间
  profit_ranks: Position[]; // 最佳交易列表
  max_drawdown_ratio: string; // 最大回撤率
}

// API响应接口
interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

/**
 * 获取仓位列表
 * @param address 钱包地址
 */
export const getPositions = async (address: string): Promise<Position[]> => {
  const response = await request.get<ApiResponse<Position[]>>(
    `/position/${address}`
  );
  return response.data.data;
};

/**
 * 获取交易分析统计
 * @param address 钱包地址
 * @param timeframe 时间范围: 7d | 30d | all
 */
export const getTradeStats = async (
  address: string,
  timeframe: "7d" | "30d" | "all" = "all"
): Promise<TradeStats> => {
  const response = await request.get<ApiResponse<TradeStats>>(
    `/stats/${address}/${timeframe}`
  );
  return response.data.data;
};

// Query keys factory
export const traderKeys = {
  all: ["trader"] as const,
  positions: (address: string) =>
    [...traderKeys.all, "positions", address] as const,
  stats: (address: string, timeframe: string) =>
    [...traderKeys.all, "stats", address, timeframe] as const,
};

/**
 * Hook to get user's completed positions with caching
 * 使用 react-query 优化，消除重复请求
 */
export function usePositions(address: string | null) {
  return useQuery({
    queryKey: traderKeys.positions(address || ""),
    queryFn: () => getPositions(address!),
    enabled: !!address,
    staleTime: 30000, // 30秒缓存
    gcTime: 5 * 60 * 1000, // 5分钟垃圾回收
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to get user's trade statistics with caching
 */
export function useTradeStats(
  address: string | null,
  timeframe: "7d" | "30d" | "all" = "all"
) {
  return useQuery({
    queryKey: traderKeys.stats(address || "", timeframe),
    queryFn: () => getTradeStats(address!, timeframe),
    enabled: !!address,
    staleTime: 60000, // 60秒缓存
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
