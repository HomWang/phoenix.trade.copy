import { useEffect, useState } from "react";
import FuturesTabs from "./FuturesTabs";
import type { ExchangeType } from "@/stores/settings";
import { wsManager } from "@/services/websocket";
import { useClearinghouseState } from "@/services/hyperliquidState";

interface FuturesDataTabsProps {
  userAddress: string;
  exchange?: ExchangeType;
}

export default function FuturesDataTabs({
  userAddress,
  exchange = "hyperliquid",
}: FuturesDataTabsProps) {
  const [webData2, setWebData2] = useState<any>(null);
  const [userTwapSliceFills, setUserTwapSliceFills] = useState<any[]>([]);
  const [userFundings, setUserFundings] = useState<any[]>([]);
  const [isLoadingFundings, setIsLoadingFundings] = useState(false);

  // 使用 useClearinghouseState 获取初始数据
  const { data: clearinghouseData, loading: isLoadingInitialData } =
    useClearinghouseState(userAddress);

  // 初始化 webData2 使用 clearinghouseData（只在 WebSocket 还没有数据时）
  useEffect(() => {
    if (clearinghouseData && webData2 === null) {
      const normalizedAddress = userAddress?.toLowerCase();
      // 构造与 WebSocket 格式相同的数据结构
      setWebData2({
        clearinghouseState: clearinghouseData,
        openOrders: [], // 初始为空，等待 WebSocket 更新
        assetCtxs: [],
        meta: {},
        user: normalizedAddress, // 添加 user 字段
      });
    }
  }, [clearinghouseData, userAddress]); // 移除 webData2 依赖，避免循环

  // WebSocket 订阅 - 只在 Hyperliquid 时连接
  useEffect(() => {
    if (!userAddress || exchange !== "hyperliquid") return;

    const normalizedAddress = userAddress.toLowerCase();

    const unsubscribeFns: (() => void)[] = [];

    // 订阅 webData2
    unsubscribeFns.push(
      wsManager.subscribe(
        {
          type: "webData2",
          user: normalizedAddress,
        },
        message => {
          if (message.channel === "webData2") {
            setWebData2(message.data);
          }
        }
      )
    );

    // 订阅 userTwapSliceFills
    unsubscribeFns.push(
      wsManager.subscribe(
        {
          type: "userTwapSliceFills",
          user: normalizedAddress,
        },
        message => {
          if (message.channel === "userTwapSliceFills") {
            setUserTwapSliceFills(message.data || []);
          }
        }
      )
    );

    // 订阅 userFundings
    setIsLoadingFundings(true);
    unsubscribeFns.push(
      wsManager.subscribe(
        {
          type: "userFundings",
          user: normalizedAddress,
        },
        message => {
          if (message.channel === "userFundings") {
            setUserFundings(message.data || []);
            setIsLoadingFundings(false);
          }
        }
      )
    );

    return () => {
      unsubscribeFns.forEach(fn => fn());
    };
  }, [userAddress, exchange]);

  return (
    <FuturesTabs
      userAddress={userAddress}
      webData2={webData2}
      twapSliceFills={userTwapSliceFills}
      userFundings={userFundings}
    />
  );
}
