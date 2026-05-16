import { useQuery } from "@tanstack/react-query";
import { tradeApi } from "@/services/api";

/**
 * Query Keys
 */
export const agentWalletKeys = {
  all: ["agentWallet"] as const,
  list: (key?: string | null) => ["agentWallet", "list", key] as const,
};

/**
 * Agent 钱包列表数据类型
 */
export interface AgentWalletItem {
  exchange: string;
  api_key?: string;
  expired?: number;
  status?: string;
}

/**
 * 使用 React Query 获取 Agent 钱包列表
 *
 * @param enabled - 是否启用查询（需要用户已登录）
 */
export function useAgentWalletList(
  enabled: boolean = true,
  cacheKey?: string | null
) {
  return useQuery({
    queryKey: agentWalletKeys.list(cacheKey || "default"),
    queryFn: () => tradeApi.getAgentWalletList(),
    enabled,
    staleTime: 60000, // 1分钟缓存
    gcTime: 5 * 60 * 1000, // 5分钟垃圾回收
    refetchOnWindowFocus: false,
    retry: 1,
  });
}
