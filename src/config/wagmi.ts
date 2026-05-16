import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { arbitrum, base, mainnet, optimism, polygon } from "wagmi/chains";
import {
  injectedWallet,
  metaMaskWallet,
  coinbaseWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";

// WalletConnect Project ID
// 获取方式：
// 1. 访问 https://cloud.walletconnect.com
// 2. 登录并创建新项目
// 3. 复制 Project ID 并替换下面的值
//
// 注意：以下是临时测试 ID，仅用于开发测试
// 生产环境请使用你自己的 Project ID
const WALLETCONNECT_PROJECT_ID =
  import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "YOUR_PROJECT_ID";

// 检测是否在 Binance 或 OKX App 内置浏览器中
const isBinanceApp = () => {
  if (typeof window === "undefined") return false;

  // 多维度检测 Binance App
  const userAgent = window.navigator.userAgent;
  const hasBinanceWallet = window.ethereum?.isBinance;
  const hasBinanceChain = !!window.BinanceChain;
  const userAgentMatch = /BinanceChain|Binance/i.test(userAgent);

  // 更严格的检测：优先检查 User Agent 和移动设备
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent);
  const isActualApp = userAgentMatch && isMobile;

  const result =
    isActualApp ||
    (hasBinanceWallet && isMobile) ||
    (hasBinanceChain && userAgentMatch);

  return result;
};

const isOKXApp = () => {
  if (typeof window === "undefined") return false;

  // 多维度检测 OKX App
  const userAgent = window.navigator.userAgent;
  const hasOKXWallet = window.ethereum?.isOKExWallet;
  const hasOKXGlobal = !!window.okxwallet;
  const userAgentMatch = /OKApp|OKX/i.test(userAgent);

  // 更严格的检测：需要 User Agent 匹配才认为是 App 环境
  // 如果只是有 okxwallet 全局对象，可能只是浏览器扩展
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent);
  const isActualApp = userAgentMatch && isMobile;

  const result =
    isActualApp ||
    (hasOKXWallet && isMobile) ||
    (hasOKXGlobal && userAgentMatch);

  return result;
};

export const wagmiConfig = getDefaultConfig({
  appName: "BesTrader",
  projectId: WALLETCONNECT_PROJECT_ID,
  chains: [mainnet, polygon, optimism, arbitrum, base],
  ssr: false,
  wallets: [
    {
      groupName: "Recommended",
      wallets: [
        // 优先使用 injectedWallet，它会自动检测 Binance/OKX 等内置浏览器
        injectedWallet,
        metaMaskWallet,
        coinbaseWallet,
        walletConnectWallet,
      ],
    },
  ],
});

// 导出检测函数供其他地方使用
export { isBinanceApp, isOKXApp };
