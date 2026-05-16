import request from "@/utils/request";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * Hyperliquid 提币请求
 */
export interface WithdrawRequest {
  amount: string; // USDC 数量
  destination: string; // 目标地址
}

/**
 * Hyperliquid 提币响应
 */
export interface WithdrawResponse {
  status: string;
  response: {
    type: string;
  };
}

/**
 * 发起提币请求
 *
 * 后端需要实现 Hyperliquid withdraw3 action:
 * POST https://api.hyperliquid.xyz/exchange
 * {
 *   "action": {
 *     "type": "withdraw3",
 *     "hyperliquidChain": "Mainnet",
 *     "signatureChainId": "0xa4b1",
 *     "amount": amount,
 *     "time": timestamp,
 *     "destination": destination
 *   },
 *   "nonce": timestamp,
 *   "signature": <使用Agent钱包私钥签名>
 * }
 *
 * @param amount USDC 数量
 * @param destination 目标地址
 * @returns 提币响应
 */
export const initiateWithdrawal = async (
  amount: string,
  destination: string
): Promise<WithdrawResponse> => {
  return request.post<WithdrawResponse>("/trade/withdraw", {
    amount,
    destination,
  });
};

/**
 * 获取提币历史
 */
export interface WithdrawHistory {
  id: string;
  amount: string;
  destination: string;
  status: "pending" | "completed" | "failed";
  timestamp: number;
  txHash?: string;
}

export const getWithdrawHistory = async (): Promise<WithdrawHistory[]> => {
  return request.get<WithdrawHistory[]>("/trade/withdraw/history");
};

// Query keys factory
export const depositKeys = {
  all: ["deposit"] as const,
  withdrawHistory: () => [...depositKeys.all, "withdrawHistory"] as const,
};

/**
 * Hook: 获取提币历史
 */
export function useWithdrawHistory() {
  return useQuery({
    queryKey: depositKeys.withdrawHistory(),
    queryFn: getWithdrawHistory,
    staleTime: 30000, // 30秒缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 发起提币（mutation）
 */
export function useInitiateWithdrawal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      amount,
      destination,
    }: {
      amount: string;
      destination: string;
    }) => initiateWithdrawal(amount, destination),
    onSuccess: () => {
      // 提币成功后，刷新提币历史
      queryClient.invalidateQueries({
        queryKey: depositKeys.withdrawHistory(),
      });
    },
  });
}
