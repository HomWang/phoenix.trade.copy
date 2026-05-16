import { atom } from "jotai";
import { getStorage } from "@/utils/storage";

/**
 * Agent 钱包地址状态
 * 从 localStorage 中读取初始值
 */
const getInitialWalletAddress = (): string => {
  if (typeof window === "undefined") return "";
  try {
    return getStorage<string>("wallet_address") || "";
  } catch (error) {
    console.error("Failed to read wallet_address from localStorage:", error);
    return "";
  }
};

// 基础 atom
const baseWalletAddressAtom = atom<string>(getInitialWalletAddress());

// 可读写的 atom，自动同步到 localStorage
export const walletAddressAtom = atom(
  get => get(baseWalletAddressAtom),
  (get, set, newValue: string) => {
    set(baseWalletAddressAtom, newValue);
    // 注意：localStorage 的写入已经在 ConnectWallet 中处理了
    // 这里只是更新状态
  }
);

/**
 * 用户连接的钱包地址（来自 wagmi）
 */
export const userWalletAddressAtom = atom<string>("");
