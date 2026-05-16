/**
 * Hyperliquid 交易历史服务
 */

import { useQuery } from "@tanstack/react-query";

export interface LedgerUpdate {
  time: number;
  hash: string;
  delta: {
    type: string;
    usdc?: string;
    token?: string;
  };
}

export interface DepositRecord {
  id: string;
  amount: number;
  txHash: string;
  timestamp: number;
  status: "completed";
}

export interface WithdrawRecord {
  id: string;
  amount: number;
  fee: number;
  txHash: string;
  destination: string;
  timestamp: number;
  status: "completed";
}

/**
 * 获取用户的充值和提币记录
 * 使用 Hyperliquid 的 userNonFundingLedgerUpdates 接口
 */
export async function getTransactionHistory(userAddress: string): Promise<{
  deposits: DepositRecord[];
  withdraws: WithdrawRecord[];
}> {
  try {
    const response = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "userNonFundingLedgerUpdates",
        user: userAddress,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to fetch transaction history");
    }

    const updates: LedgerUpdate[] = await response.json();

    const deposits: DepositRecord[] = [];
    const withdraws: WithdrawRecord[] = [];

    updates.forEach(update => {
      const { delta, time, hash } = update;

      // 充值记录 (deposit, accountClassTransfer 等)
      if (
        delta.type === "deposit" ||
        (delta.type === "accountClassTransfer" &&
          parseFloat(delta.usdc || "0") > 0)
      ) {
        deposits.push({
          id: hash,
          amount: Math.abs(parseFloat(delta.usdc || "0")),
          txHash: hash,
          timestamp: time,
          status: "completed",
        });
      }

      // 提币记录 (withdraw)
      if (
        delta.type === "withdraw" ||
        (delta.type === "accountClassTransfer" &&
          parseFloat(delta.usdc || "0") < 0)
      ) {
        withdraws.push({
          id: hash,
          amount: Math.abs(parseFloat(delta.usdc || "0")),
          fee: 1, // Hyperliquid 提币手续费固定为 1 USDC
          txHash: hash, // 添加交易哈希字段
          destination: userAddress, // Hyperliquid API 不直接返回目标地址
          timestamp: time,
          status: "completed",
        });
      }
    });

    // 按时间倒序排列
    deposits.sort((a, b) => b.timestamp - a.timestamp);
    withdraws.sort((a, b) => b.timestamp - a.timestamp);

    return { deposits, withdraws };
  } catch (error) {
    console.error("Error fetching transaction history:", error);
    return { deposits: [], withdraws: [] };
  }
}

// Query keys factory
export const transactionKeys = {
  all: ["transaction"] as const,
  history: (userAddress: string) =>
    [...transactionKeys.all, "history", userAddress] as const,
};

/**
 * Hook: 获取交易历史（充值和提币记录）
 */
export function useTransactionHistory(userAddress: string | null) {
  return useQuery({
    queryKey: transactionKeys.history(userAddress || ""),
    queryFn: () => getTransactionHistory(userAddress!),
    enabled: !!userAddress,
    staleTime: 30000, // 30秒缓存
    refetchOnWindowFocus: false,
  });
}
