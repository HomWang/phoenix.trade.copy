import { useEffect, useState } from "react";
import { useConnect } from "wagmi";
import { isBinanceApp, isOKXApp } from "@/config/wagmi";

// 检测内置浏览器钱包的 hook
export function useInAppWalletDetection() {
  const [detectedWallet, setDetectedWallet] = useState<string | null>(null);
  const { connectors, connect } = useConnect();

  const getUsableInjectedConnector = () => {
    return connectors.find(connector => {
      const isInjectedLike =
        connector.name.toLowerCase().includes("injected") ||
        connector.id === "injected";
      const hasRequiredMethods =
        typeof (connector as any)?.getChainId === "function" &&
        typeof (connector as any)?.connect === "function";
      return isInjectedLike && hasRequiredMethods;
    });
  };

  useEffect(() => {
    // 检测当前环境
    if (typeof window === "undefined") return;

    let walletType = null;

    if (isBinanceApp()) {
      walletType = "Binance Wallet";
    } else if (isOKXApp()) {
      walletType = "OKX Wallet";
    } else if (window.ethereum) {
      // 其他注入的钱包
      if (window.ethereum.isMetaMask) {
        walletType = "MetaMask";
      } else if (window.ethereum.isCoinbaseWallet) {
        walletType = "Coinbase Wallet";
      } else {
        walletType = "Browser Wallet";
      }
    }

    setDetectedWallet(walletType);
  }, []);

  // 自动连接内置钱包
  const autoConnectInAppWallet = async () => {
    if (!detectedWallet) {
      return false;
    }

    // 在 Binance 或 OKX App 中，直接使用 ethereum.request
    if ((isBinanceApp() || isOKXApp()) && window.ethereum) {
      try {
        const accounts = await window.ethereum.request({
          method: "eth_requestAccounts",
        });

        if (accounts && accounts.length > 0) {
          // 直接连接成功后，同时使用 wagmi connector 来同步状态
          const injectedConnector = getUsableInjectedConnector();

          if (injectedConnector) {
            try {
              await connect({ connector: injectedConnector });
              return true;
            } catch (error) {
              console.error("[Auto Connect] Wagmi sync failed:", error);
              return false;
            }
          } else {
            return false;
          }
        }
      } catch (error) {
        console.error("[Auto Connect] Direct connection failed:", error);
      }
    }

    // 备用方案：使用 wagmi connectors
    const injectedConnector = getUsableInjectedConnector();

    if (injectedConnector) {
      try {
        await connect({ connector: injectedConnector });
        return true;
      } catch (error) {
        console.error("[Auto Connect] Connector connection failed:", error);
      }
    }

    return false;
  };

  return {
    detectedWallet,
    isBinanceApp: isBinanceApp(),
    isOKXApp: isOKXApp(),
    autoConnectInAppWallet,
  };
}
