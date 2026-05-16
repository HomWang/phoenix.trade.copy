import { useCallback, useMemo } from "react";
import { useChainId, useSwitchChain } from "wagmi";
import { arbitrum } from "wagmi/chains";
import { App } from "antd";
import { useTranslation } from "react-i18next";

/**
 * 网络检查和切换的 Hook
 * 确保用户在 Arbitrum 网络上
 */
export function useNetworkCheck() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();

  /**
   * 检查当前是否在 Arbitrum 网络
   */
  const isOnArbitrum = chainId === arbitrum.id;

  /**
   * 确保用户在 Arbitrum 网络上，如果不在则自动切换
   * @returns Promise<boolean> - 返回是否成功切换或已经在 Arbitrum 网络上
   */
  const ensureArbitrumNetwork = useCallback(async (): Promise<boolean> => {
    // 如果已经在 Arbitrum 网络上，直接返回成功
    if (chainId === arbitrum.id) {
      return true;
    }

    try {
      message.info(t("network.switchingToArbitrum"));
      await switchChain({ chainId: arbitrum.id });
      message.success(t("network.switchedToArbitrum"));
      return true;
    } catch (error: any) {
      console.error("Switch network error:", error);

      // 检查是否是用户拒绝
      if (
        error.message?.includes("User rejected") ||
        error.message?.includes("User denied") ||
        error.code === 4001
      ) {
        message.warning(t("network.switchRejected"));
      } else {
        message.error(t("network.switchFailed"));
      }

      return false;
    }
  }, [chainId, switchChain, message, t]);

  return {
    isOnArbitrum,
    ensureArbitrumNetwork,
    currentChainId: chainId,
  };
}
