import request from "@/utils/request";
import { useQuery, useMutation } from "@tanstack/react-query";

// 获取签名文本响应
interface MessageResponse {
  message: string;
  expires_in: number;
}

// 签名检查响应
interface SignatureResponse {
  auth_token: string;
  expires_in: number;
}

// Agent 钱包信息
export interface AgentWallet {
  id: string;
  address: string;
  wallet_address: string; // Agent 钱包地址，用于交易
  name: string;
  type: string;
  created_at: string;
}

/**
 * 获取签名文本
 * @param address 钱包地址
 * @returns 签名文本和过期时间
 */
export const getSignMessage = async (
  address: string
): Promise<MessageResponse> => {
  return request.get<MessageResponse>(`/wallet/message?address=${address}`);
};

/**
 * 签名检查
 * @param address 钱包地址
 * @param signature 签名信息
 * @returns JWT token 和过期时间
 */
export const verifySignature = async (
  address: string,
  signature: string
): Promise<SignatureResponse> => {
  return request.post<SignatureResponse>("/wallet/signature", {
    address,
    signature,
  });
};

/**
 * 获取 Agent 钱包列表
 * @returns Agent 钱包列表
 */
export const getAgentWalletList = async (): Promise<AgentWallet[]> => {
  return request.get<AgentWallet[]>("/trade/apiList");
};

/**
 * 获取/创建 Agent 钱包
 * @returns Agent 钱包信息
 */
export const createAgentWallet = async (): Promise<AgentWallet> => {
  return request.get<AgentWallet>("/trade/getAgentWallet");
};
/**
 * 检查 Agent 钱包是否已授权交易
 * @param userAddress 用户钱包地址
 * @returns 是否已授权
 */
export const checkAgentAuthorization = async (
  userAddress: string
): Promise<boolean> => {
  try {
    const response = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "spotClearinghouseState",
        user: userAddress,
      }),
    });

    const data = await response.json();

    // 检查 approvedAgents 列表中是否包含该用户自己的地址
    if (data && data.approvedAgents) {
      return data.approvedAgents.some(
        (agent: any) => agent.toLowerCase() === userAddress.toLowerCase()
      );
    }
    return false;
  } catch (error) {
    console.error("Failed to check agent authorization:", error);
    return false;
  }
};

// Query keys factory
export const walletKeys = {
  all: ["wallet"] as const,
  signMessage: (address: string) =>
    [...walletKeys.all, "signMessage", address] as const,
  agentWallets: () => [...walletKeys.all, "agentWallets"] as const,
  agentAuthorization: (userAddress: string) =>
    [...walletKeys.all, "agentAuthorization", userAddress] as const,
};

/**
 * Hook: 获取签名文本
 */
export function useSignMessage(address: string | null) {
  return useQuery({
    queryKey: walletKeys.signMessage(address || ""),
    queryFn: () => getSignMessage(address!),
    enabled: !!address,
    staleTime: 5 * 60 * 1000, // 5分钟缓存
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook: 验证签名（mutation）
 */
export function useVerifySignature() {
  return useMutation({
    mutationFn: ({
      address,
      signature,
    }: {
      address: string;
      signature: string;
    }) => verifySignature(address, signature),
  });
}

/**
 * Hook: 创建 Agent 钱包（mutation）
 */
export function useCreateAgentWallet() {
  return useMutation({
    mutationFn: createAgentWallet,
  });
}

/**
 * Hook: 检查 Agent 授权状态
 */
export function useAgentAuthorization(userAddress: string | null) {
  return useQuery({
    queryKey: walletKeys.agentAuthorization(userAddress || ""),
    queryFn: () => checkAgentAuthorization(userAddress!),
    enabled: !!userAddress,
    staleTime: 30000, // 30秒缓存
    refetchOnWindowFocus: false,
  });
}
