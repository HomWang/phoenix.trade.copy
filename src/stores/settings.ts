import { atom } from "jotai";

/**
 * 主题状态 - 固定为 dark 模式
 */
export const themeAtom = atom<"dark">("dark");

/**
 * 语言状态
 * 语言切换通过 i18next 处理，这里只是一个响应式状态
 */
export const languageAtom = atom<string>("zh-Hans");

/**
 * 交易所选择状态 - 使用 localStorage 持久化
 */
export type ExchangeType = "hyperliquid" | "aster" | "binance";

// 同步读取 localStorage 中的值作为初始值，避免 atomWithStorage 的异步问题
const getInitialExchange = (): ExchangeType => {
  if (typeof window === "undefined") return "hyperliquid";
  try {
    const stored = localStorage.getItem("selectedExchange");
    if (
      stored &&
      (stored === "hyperliquid" || stored === "aster" || stored === "binance")
    ) {
      return stored as ExchangeType;
    }
  } catch (error) {
    console.error("Failed to read selectedExchange from localStorage:", error);
  }
  return "hyperliquid";
};

// 使用普通 atom 避免 atomWithStorage 的 hydration 问题
const baseExchangeAtom = atom<ExchangeType>(getInitialExchange());

// 创建一个可读写的 atom，自动同步到 localStorage
export const selectedExchangeAtom = atom(
  get => get(baseExchangeAtom),
  (get, set, newValue: ExchangeType) => {
    set(baseExchangeAtom, newValue);
    try {
      localStorage.setItem("selectedExchange", newValue);
    } catch (error) {
      console.error("Failed to save selectedExchange to localStorage:", error);
    }
  }
);

/**
 * API Key 状态 - 使用 localStorage 持久化
 */
const getInitialApiKey = (): string => {
  if (typeof window === "undefined") return "";
  try {
    const stored = localStorage.getItem("apiKey");
    return stored || "";
  } catch (error) {
    console.error("Failed to read apiKey from localStorage:", error);
  }
  return "";
};

const baseApiKeyAtom = atom<string>(getInitialApiKey());

export const apiKeyAtom = atom(
  get => get(baseApiKeyAtom),
  (get, set, newValue: string) => {
    set(baseApiKeyAtom, newValue);
    try {
      localStorage.setItem("apiKey", newValue);
    } catch (error) {
      console.error("Failed to save apiKey to localStorage:", error);
    }
  }
);

/**
 * Agent 钱包就绪状态 - 使用 localStorage 持久化
 */
const getInitialAgentWalletReady = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    const approved = localStorage.getItem("hyperliquid_agent_approved");
    const agentAddress = localStorage.getItem("hyperliquid_agent_address");
    return approved === "true" && !!agentAddress;
  } catch (error) {
    console.error(
      "Failed to read agent wallet status from localStorage:",
      error
    );
  }
  return false;
};

const baseAgentWalletReadyAtom = atom<boolean>(getInitialAgentWalletReady());

export const agentWalletReadyAtom = atom(
  get => get(baseAgentWalletReadyAtom),
  (get, set, newValue: boolean) => {
    set(baseAgentWalletReadyAtom, newValue);
    try {
      if (newValue) {
        localStorage.setItem("hyperliquid_agent_approved", "true");
      } else {
        localStorage.removeItem("hyperliquid_agent_approved");
        localStorage.removeItem("hyperliquid_agent_address");
      }
    } catch (error) {
      console.error(
        "Failed to save agent wallet status to localStorage:",
        error
      );
    }
  }
);

/**
 * 合约页面布局设置抽屉开关
 */
const baseLayoutSettingsOpenAtom = atom<boolean>(false);

export const layoutSettingsOpenAtom = atom(
  get => get(baseLayoutSettingsOpenAtom),
  (get, set, newValue: boolean) => {
    set(baseLayoutSettingsOpenAtom, newValue);
  }
);
