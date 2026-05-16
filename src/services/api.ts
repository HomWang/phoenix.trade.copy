/**
 * API 服务层示例
 * 展示如何使用封装的 axios
 */

import { createDynamicHttp, get, http, post } from "@/utils/request";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * 策略数据类型
 */
export interface StrategyData {
  id: number;
  coin: string; // 交易对
  created: number; // 创建时间（时间戳）
  name: string; // 策略标题
  remark?: string; // 备注
  status: number; // 策略状态: 1进行中 2已触发 3已完成
  trade_address: string; // 下单地址
  trade_side: number; // 下单方向: 1买 2卖
  trade_size: number; // 下单数量
  trade_status: number; // 交易状态: 1等待 2成功 3失败
  whale_address: string; // 监控钱包
  whale_trigger_action: number; // 监控行为: 1开多 2开空 3平多 4平空
}

/**
 * Query keys factory
 */
export const apiKeys = {
  all: ["api"] as const,
  agentWallets: () => [...apiKeys.all, "agentWallets"] as const,
  agentWallet: () => [...apiKeys.all, "agentWallet"] as const,
  traderInfo: (address: string) =>
    [...apiKeys.all, "traderInfo", address] as const,
  transactions: (address: string, params?: any) =>
    [...apiKeys.all, "transactions", address, params] as const,
  strategies: () => [...apiKeys.all, "strategies"] as const,
};

/**
 * 用户相关 API
 */
export const userApi = {
  /**
   * 用户登录
   */
  login(data: { username: string; password: string }) {
    return post<{ token: string; userInfo: any }>("/user/login", data, {
      showError: true,
      showSuccess: true,
      successMessage: "登录成功",
    });
  },

  /**
   * 获取用户信息
   */
  getProfile() {
    return get<{ id: string; name: string; email: string }>("/user/profile", {
      needToken: true,
    });
  },

  /**
   * 更新用户信息
   */
  updateProfile(data: any) {
    return http.put("/user/profile", data, {
      showSuccess: true,
      successMessage: "更新成功",
    });
  },

  /**
   * 退出登录
   */
  logout() {
    return post(
      "/user/logout",
      {},
      {
        showSuccess: true,
        successMessage: "已退出登录",
      }
    );
  },
};

/**
 * 使用动态 API 地址的示例
 * 例如：根据不同的服务创建不同的实例
 */
export class DynamicApiService {
  private http: ReturnType<typeof createDynamicHttp>;

  constructor(baseURL: string) {
    this.http = createDynamicHttp(baseURL);
  }

  /**
   * 获取数据
   */
  getData<T = any>(endpoint: string) {
    return this.http.get<T>(endpoint);
  }

  /**
   * 提交数据
   */
  postData<T = any>(endpoint: string, data: any) {
    return this.http.post<T>(endpoint, data);
  }
}

/**
 * 创建针对特定服务的 API 实例
 */
export const externalApi = new DynamicApiService("https://api.example.com");

/**
 * 另一个外部 API 示例
 */
export const anotherApi = new DynamicApiService(
  "https://another-api.example.com"
);

/**
 * 交易相关 API（使用固定基础 URL）
 */
export const traderApi = {
  /**
   * 获取交易者信息
   */
  getTraderInfo(address: string) {
    return get<{
      address: string;
      balance: number;
      transactions: number;
    }>(`/trader/${address}`);
  },

  /**
   * 获取交易历史
   */
  getTransactions(address: string, params?: { page?: number; limit?: number }) {
    return get(`/trader/${address}/transactions`, { params });
  },
};

/**
 * 使用不同 baseURL 的一次性请求示例
 */
export const customRequest = {
  /**
   * 向自定义 URL 发起请求
   */
  fetch<T = any>(url: string, customBaseURL: string) {
    return get<T>(url, {
      customBaseURL,
      showError: true,
    });
  },
};

/**
 * 交易相关 API
 */
export const tradeApi = {
  /**
   * 获取Agent钱包列表
   */
  getAgentWalletList() {
    return get<
      Array<{
        exchange: string;
        api_key?: string;
        expired?: number;
        status?: string;
      }>
    >("/trade/apiList", { needToken: true });
  },

  /**
   * 获取Agent钱包地址
   */
  getAgentWallet() {
    return get<{ wallet_address: string; message?: string }>(
      "/trade/getAgentWallet",
      { needToken: true }
    );
  },

  /**
   * 导入代理钱包
   */
  importApi(data: {
    // Hyperliquid交易钱包地址
    api_key: string;
    // 代理钱包地址
    agent_address: string;
    // API备注
    remark: string;
  }) {
    return post<{ success: boolean; message?: string }>(
      "/trade/importApi",
      data,
      {
        needToken: true,
        showError: true,
      }
    );
  },

  /**
   * 提币请求（通过后端处理）
   */
  withdraw(data: { amount: string; destination: string }) {
    return post<{
      success: boolean;
      message?: string;
      txHash?: string;
    }>("/trade/withdraw", data, {
      needToken: true,
      showError: true,
      showSuccess: false, // 手动控制成功消息
    });
  },

  /**
   * 设置杠杆
   */
  setLeverage(data: {
    // Hyperliquid交易钱包地址
    api_key: string;
    // 交易
    symbol: string;
    // 杠杆倍数
    leverage: number;
    // 是否全仓
    is_cross: boolean;
  }) {
    return post<{ success: boolean; message?: string }>(
      "/trade/setLeverage",
      data,
      {
        needToken: true,
        showError: true,
      }
    );
  },

  /**
   * 调整逐仓保证金
   */
  updateIsolateMargin(data: {
    // Hyperliquid交易钱包地址
    api_key: string;
    // 交易
    symbol: string;
    // 多 true 空 false
    is_buy: boolean;
    // 调整金额，正数为增加，负数为减少
    amount: number;
  }) {
    return post<{ success: boolean; message?: string }>(
      "/trade/updateIsolateMargin",
      data,
      {
        needToken: true,
        showError: true,
        showSuccess: true,
        successMessage: "保证金调整成功",
      }
    );
  },

  /**
   * 批量下单
   */
  createOrder(data: {
    api_key: string;
    order_params: Array<{
      type: "limit" | "market" | "tp" | "sl";
      symbol: string;
      is_buy: boolean;
      size: string | number;
      reduce_only: boolean;
      price?: number;
      tif?: string;
      trigger_price?: number;
      is_market?: boolean;
      take_profit_price?: number;
      stop_loss_price?: number;
    }>;
    close_position?: boolean;
  }) {
    return post<{
      orderId: string;
      symbol: string;
      status: string;
      message?: string;
    }>("/trade/order", data, {
      needToken: true,
      showError: true,
      showSuccess: true,
      successMessage: "下单成功",
    });
  },

  /**
   * 反手操作专用方法
   */
  reversePosition(data: {
    api_key: string;
    order_params: Array<{
      type: "limit" | "market" | "tp" | "sl";
      symbol: string;
      is_buy: boolean;
      size: number;
      reduce_only: boolean;
      price?: number;
      tif?: string;
      trigger_price?: number;
      is_market?: boolean;
    }>;
  }) {
    return post<{
      orderId: string;
      symbol: string;
      status: string;
      message?: string;
    }>("/trade/order", data, {
      needToken: true,
      showError: true,
      showSuccess: true,
      successMessage: "反手成功",
    });
  },

  /**
   * 限价平仓专用方法
   */
  limitClose(data: {
    api_key: string;
    order_params: Array<{
      type: "limit" | "market" | "tp" | "sl";
      symbol: string;
      is_buy: boolean;
      size: number;
      reduce_only: boolean;
      price?: number;
      tif?: string;
      trigger_price?: number;
      is_market?: boolean;
    }>;
  }) {
    return post<{
      orderId: string;
      symbol: string;
      status: string;
      message?: string;
    }>("/trade/order", data, {
      needToken: true,
      showError: true,
      showSuccess: true,
      successMessage: "限价平仓成功",
    });
  },

  /**
   * 市价平仓专用方法
   */
  marketClose(data: {
    api_key: string;
    order_params: Array<{
      type: "limit" | "market" | "tp" | "sl";
      symbol: string;
      is_buy: boolean;
      size: number;
      reduce_only: boolean;
      price?: number;
      tif?: string;
      trigger_price?: number;
      is_market?: boolean;
    }>;
  }) {
    return post<{
      orderId: string;
      symbol: string;
      status: string;
      message?: string;
    }>("/trade/order", data, {
      needToken: true,
      showError: true,
      showSuccess: true,
      successMessage: "市价平仓成功",
    });
  },

  /**
   * 撤单操作
   */
  cancelOrder(data: {
    api_key: string;
    cancel_params: Array<{
      symbol: string;
      oid: string; // Hyperliquid订单ID
    }>;
  }) {
    return post<{
      success: boolean;
      message?: string;
    }>("/trade/cancel", data, {
      needToken: true,
      showError: true,
      showSuccess: true,
      successMessage: "撤单成功",
    });
  },
};

/**
 * 关注列表相关 API
 */
export const watchlistApi = {
  /**
   * 获取关注列表
   */
  getList() {
    return get<{
      long_count: number;
      short_count: number;
      long_value: string;
      short_value: string;
      top3: Record<
        string,
        {
          long_count: number;
          short_count: number;
          long_value: number;
          short_value: number;
          value: number;
        }
      >;
      position_distribution: Record<string, any>;
      latest_operation: any[];
      address_list: Array<{
        positions: Array<{
          address: string;
          direction: "long" | "short";
          size: string;
          open_price: string;
          worth: string;
          unrealized_pnl: string;
          liquidation_price: string;
        }>;
        address: string;
        remark: string;
        total: number;
        profit: number;
        long_leverage: number;
        short_leverage: number;
        unrealized_profit: number;
      }>;
    }>("/watchlist", {
      needToken: true,
    });
  },

  /**
   * 添加关注
   */
  add(data: { address: string }) {
    return post<{ success: boolean; message?: string }>(
      "/watchlist/add",
      data,
      {
        needToken: true,
        showError: true,
      }
    );
  },

  /**
   * 取消关注
   */
  remove(data: { address: string }) {
    return post<{ success: boolean; message?: string }>(
      "/watchlist/del",
      data,
      {
        needToken: true,
        showError: true,
      }
    );
  },
};

/**
 * 策略相关 API
 */
export const strategyApi = {
  /**
   * 创建策略
   */
  add(data: {
    title: string; // 策略标题
    symbol: string; // 交易对
    whale_address: string; // 监控钱包地址
    condition: string; // 条件：1开多 2开空 3平多 4平空
    trade_address: string; // 交易钱包（用户apikey）
    trade_side: string; // 1买 2卖
    amount: string; // 下单数量
  }) {
    return post<{ code: string; message: string }>("/strategy/add", data, {
      needToken: true,
      showError: true,
      showSuccess: true,
      successMessage: "策略创建成功",
    });
  },

  /**
   * 取消策略
   */
  cancel(data: { id: string }) {
    return post<{ code: string; message: string }>("/strategy/cancel", data, {
      needToken: true,
      showError: true,
      showSuccess: true,
      successMessage: "策略已取消",
    });
  },

  /**
   * 获取策略列表
   */
  list() {
    return get<{
      code: string;
      data: StrategyData[];
      message: string;
    }>("/strategy/list", {
      needToken: true,
    });
  },
};

// ==================== React Query Hooks ====================

/**
 * Hook: 获取 Agent 钱包列表
 */
export function useAgentWalletList() {
  return useQuery({
    queryKey: apiKeys.agentWallets(),
    queryFn: () => tradeApi.getAgentWalletList(),
    staleTime: 60000, // 60秒缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 获取 Agent 钱包地址
 */
export function useAgentWallet() {
  return useQuery({
    queryKey: apiKeys.agentWallet(),
    queryFn: () => tradeApi.getAgentWallet(),
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 获取交易者信息
 */
export function useTraderInfo(address: string | null) {
  return useQuery({
    queryKey: apiKeys.traderInfo(address || ""),
    queryFn: () => traderApi.getTraderInfo(address!),
    enabled: !!address,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 获取交易历史
 */
export function useTransactions(
  address: string | null,
  params?: { page?: number; limit?: number }
) {
  return useQuery({
    queryKey: apiKeys.transactions(address || "", params),
    queryFn: () => traderApi.getTransactions(address!, params),
    enabled: !!address,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 导入代理钱包（mutation）
 */
export function useImportApi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      api_key: string;
      agent_address: string;
      remark: string;
    }) => tradeApi.importApi(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: apiKeys.agentWallets() });
    },
  });
}

/**
 * Hook: 设置杠杆（mutation）
 */
export function useSetLeverage() {
  return useMutation({
    mutationFn: (data: {
      api_key: string;
      symbol: string;
      leverage: number;
      is_cross: boolean;
    }) => tradeApi.setLeverage(data),
  });
}

/**
 * Hook: 调整逐仓保证金（mutation）
 */
export function useUpdateIsolateMargin() {
  return useMutation({
    mutationFn: (data: {
      api_key: string;
      symbol: string;
      is_buy: boolean;
      amount: number;
    }) => tradeApi.updateIsolateMargin(data),
  });
}

/**
 * Hook: 创建订单（mutation）
 */
export function useCreateOrder() {
  return useMutation({
    mutationFn: (data: Parameters<typeof tradeApi.createOrder>[0]) =>
      tradeApi.createOrder(data),
  });
}

/**
 * Hook: 获取关注列表
 */
export function useWatchlist() {
  return useQuery({
    queryKey: ["watchlist"],
    queryFn: () => watchlistApi.getList(),
    staleTime: 60000, // 60秒缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 添加关注（mutation）
 */
export function useAddWatchlist() {
  return useMutation({
    mutationFn: (data: { address: string }) => watchlistApi.add(data),
  });
}

/**
 * Hook: 取消关注（mutation）
 */
export function useRemoveWatchlist() {
  return useMutation({
    mutationFn: (data: { address: string }) => watchlistApi.remove(data),
  });
}

/**
 * Hook: 创建策略（mutation）
 */
export function useCreateStrategy() {
  return useMutation({
    mutationFn: (data: Parameters<typeof strategyApi.add>[0]) =>
      strategyApi.add(data),
  });
}

/**
 * Hook: 获取策略列表
 */
export function useStrategyList() {
  return useQuery({
    queryKey: apiKeys.strategies(),
    queryFn: () => strategyApi.list(),
    staleTime: 30000, // 30秒缓存
    select: data => data, // Request 已返回 data 数组
  });
}

/**
 * Hook: 取消策略
 */
export function useCancelStrategy() {
  return useMutation({
    mutationFn: (data: { id: string }) => strategyApi.cancel(data),
  });
}

/**
 * Hook: 反手操作（mutation）
 */
export function useReversePosition() {
  return useMutation({
    mutationFn: (data: Parameters<typeof tradeApi.reversePosition>[0]) =>
      tradeApi.reversePosition(data),
  });
}

/**
 * Hook: 限价平仓（mutation）
 */
export function useLimitClose() {
  return useMutation({
    mutationFn: (data: Parameters<typeof tradeApi.limitClose>[0]) =>
      tradeApi.limitClose(data),
  });
}

/**
 * Hook: 市价平仓（mutation）
 */
export function useMarketClose() {
  return useMutation({
    mutationFn: (data: Parameters<typeof tradeApi.marketClose>[0]) =>
      tradeApi.marketClose(data),
  });
}

/**
 * Hook: 撤单（mutation）
 */
export function useCancelOrder() {
  return useMutation({
    mutationFn: (data: Parameters<typeof tradeApi.cancelOrder>[0]) =>
      tradeApi.cancelOrder(data),
  });
}

/**
 * Hook: 获取 Agent 钱包（mutation）
 */
export function useGetAgentWallet() {
  return useMutation({
    mutationFn: () => tradeApi.getAgentWallet(),
  });
}
