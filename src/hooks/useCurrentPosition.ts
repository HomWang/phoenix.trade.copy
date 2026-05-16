import { useState, useEffect, useRef } from "react";
import { wsManager } from "@/services/websocket";
import {
  useClearinghouseState,
  HyperliquidStateService,
} from "@/services/hyperliquidState";

interface AssetPosition {
  position: {
    coin: string;
    szi: string; // 持仓大小，正数为多仓，负数为空仓
    entryPx: string;
    leverage: {
      type: string;
      value: number;
    };
    liquidationPx: string | null;
    marginUsed: string;
    positionValue: string;
    returnOnEquity: string;
    unrealizedPnl: string;
  };
  type: string;
}

interface ClearinghouseState {
  assetPositions: AssetPosition[];
  marginSummary: {
    accountValue: string;
    totalMarginUsed: string;
    totalNtlPos: string;
    totalRawUsd: string;
  };
  withdrawable: string;
}

/**
 * Hook to get current position for a specific symbol
 * @param userAddress - User wallet address
 * @param symbol - Trading symbol (e.g., "BTC")
 */
export function useCurrentPosition(userAddress: string | null, symbol: string) {
  const [position, setPosition] = useState<number>(0);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const symbolRef = useRef(symbol);

  // 更新 symbolRef
  useEffect(() => {
    symbolRef.current = symbol;
  }, [symbol]);

  // 使用统一的 clearinghouse state 服务
  const {
    data: clearinghouseData,
    loading: stateLoading,
    refetch,
  } = useClearinghouseState(userAddress);

  const updatePositionFromData = (data: any) => {
    if (data.assetPositions) {
      const currentPosition = data.assetPositions.find(
        (pos: any) => pos.position.coin === symbolRef.current
      );

      if (currentPosition) {
        // szi 是持仓大小，正数为多仓，负数为空仓
        const positionSize = Math.abs(parseFloat(currentPosition.position.szi));
        setPosition(positionSize);
      } else {
        setPosition(0);
      }
    } else {
      setPosition(0);
    }
  };

  // 监听缓存数据变化，自动更新仓位
  useEffect(() => {
    if (!userAddress) {
      setPosition(0);
      return;
    }

    if (clearinghouseData) {
      updatePositionFromData(clearinghouseData);
    } else if (!stateLoading) {
      // 数据加载完成但没有数据，设置为 0
      setPosition(0);
    }
  }, [userAddress, symbol, clearinghouseData, stateLoading]);

  // 单独的 WebSocket 订阅 useEffect，只依赖 userAddress
  useEffect(() => {
    if (!userAddress) {
      // 清理订阅
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      return;
    }

    // 清理之前的订阅
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }

    // 使用 WebSocket 管理器订阅
    unsubscribeRef.current = wsManager.subscribe(
      {
        type: "webData2",
        user: userAddress.toLowerCase(),
      },
      message => {
        if (
          message.channel === "webData2" &&
          message.data?.clearinghouseState
        ) {
          const data: ClearinghouseState = message.data.clearinghouseState;
          updatePositionFromData(data);
        }
      }
    );

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [userAddress]); // 只依赖 userAddress

  return {
    position,
    loading: stateLoading,
    refetch,
  };
}
