import { useEffect, useRef } from "react";
import { useAccount } from "wagmi";
import { useNetworkCheck } from "@/hooks/useNetworkCheck";

/**
 * 网络守卫组件
 * 当用户连接钱包但不在 Arbitrum 网络时，自动提示切换网络
 */
export default function NetworkGuard() {
  const { isConnected, address } = useAccount();
  const { isOnArbitrum, ensureArbitrumNetwork, currentChainId } =
    useNetworkCheck();
  const isCheckingRef = useRef(false);
  const hasCheckedForAddressRef = useRef<string | undefined>();

  useEffect(() => {
    // 只有在已连接且有地址时才检查
    if (!isConnected || !address) {
      hasCheckedForAddressRef.current = undefined;
      return;
    }

    // 如果已经在 Arbitrum 网络上，清除检查标记
    if (isOnArbitrum) {
      hasCheckedForAddressRef.current = undefined;
      return;
    }

    // 如果已经为当前地址检查过，不再重复检查（避免用户拒绝后反复弹窗）
    if (hasCheckedForAddressRef.current === address) {
      return;
    }

    // 如果正在检查中，不重复触发
    if (isCheckingRef.current) {
      return;
    }

    // 执行网络切换检查
    isCheckingRef.current = true;
    hasCheckedForAddressRef.current = address;

    console.log("Triggering network switch for address:", address);

    ensureArbitrumNetwork().finally(() => {
      isCheckingRef.current = false;
    });
  }, [
    isConnected,
    address,
    isOnArbitrum,
    currentChainId,
    ensureArbitrumNetwork,
  ]);

  return null;
}
