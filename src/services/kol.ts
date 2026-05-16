/**
 * KOL (Key Opinion Leader) 相关 API
 * 用于获取和管理交易者数据
 */

import { get, post } from "@/utils/request";
import { useQuery, useMutation } from "@tanstack/react-query";

/**
 * KOL 数据类型
 */
export interface KOLData {
  address: string; // 地址
  margin_ratio: number; // 保证金使用率
  positions: number; // 当前持仓数量
  win_ratio: number; // 胜率
  risk_reward_ratio: number; // 风险收益比
  trade_count: number; // 交易次数
  profit_trade_count: number; // 盈利次数
  loss_trade_count: number; // 亏损次数
  total: number; // 总资产
  spot_total: number; // 现货资产
  future_total: number; // 合约资产
  profit: number; // 总收益
  long_profit: number; // 多单收益
  short_profit: number; // 空单收益
  max_drawdown_ratio: string; // 最大回撤率
  long_leverage?: number; // 多单杠杆倍数
  short_leverage?: number; // 空单杠杆倍数
  remark?: string; // 备注
}

/**
 * KOL 列表请求参数
 */
export interface KOLListParams {
  tab?: "popular" | "smart" | "kol"; // 标签类型
  timeRange?: "1d" | "1w" | "1m" | "all"; // 时间范围
  order?:
    | "total"
    | "win_ratio"
    | "risk_reward_ratio"
    | "trade_count"
    | "profit_trade_count"
    | "max_drawdown_ratio"
    | "profit"; // 排序字段
  orderby?: "asc" | "desc"; // 排序方式：asc正序 desc倒序
  search?: string; // 搜索关键词（地址）
  page?: number; // 页码
  limit?: number; // 每页数量
}

/**
 * KOL 备注请求参数
 */
export interface KOLRemarkRequest {
  /**
   * KOL地址
   */
  address: string;
  /**
   * 备注信息
   */
  remark: string;
  [property: string]: any;
}

/**
 * KOL 备注响应
 */
export interface KOLRemarkResponse {
  code: number;
  data: null;
  message: string;
  [property: string]: any;
}

/**
 * API 响应类型
 */
interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

/**
 * KOL API 服务
 */
export const kolApi = {
  /**
   * 获取 KOL 列表
   */
  getKOLList(params?: KOLListParams) {
    return get<ApiResponse<KOLData[]>>("/kol", {
      params,
    });
  },

  /**
   * 保存 KOL 备注
   */
  saveRemark(data: KOLRemarkRequest) {
    return post<KOLRemarkResponse>("/kol/remark", data);
  },
};

// Query keys factory
export const kolKeys = {
  all: ["kol"] as const,
  list: (params?: KOLListParams) => [...kolKeys.all, "list", params] as const,
};

/**
 * Hook: 获取 KOL 列表
 */
export function useKOLList(params?: KOLListParams) {
  return useQuery({
    queryKey: kolKeys.list(params),
    queryFn: () => kolApi.getKOLList(params),
    staleTime: 60000, // 60秒缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 保存 KOL 备注（mutation）
 */
export function useSaveRemark() {
  return useMutation({
    mutationFn: (data: KOLRemarkRequest) => kolApi.saveRemark(data),
  });
}
