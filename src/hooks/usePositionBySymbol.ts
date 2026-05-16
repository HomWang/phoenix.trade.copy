import { useState, useEffect, useRef } from "react";
import { wsManager } from "@/services/websocket";
import {
  useClearinghouseState,
  HyperliquidStateService,
} from "@/services/hyperliquidState";

interface PositionInfo {
  side: "long" | "short";
  entryPrice: number;
  quantity: number;
  pnl: number;
  pnlPercent: number;
  leverage: number;
  liquidationPrice: number;
  marginUsed: number;
  positionValue: number;
  symbol: string;
  // 注意：不包含takeProfitPrice、stopLossPrice、limitPrice
  // 这些字段不应该缓存到本地，也不是持仓数据的一部分
}

interface AssetPosition {
  position: {
    coin: string;
    szi: string; // 持仓大小，正数为多仓，负数为空仓
    entryPx: string; // 入场价格
    leverage: {
      type: string;
      value: number;
    };
    liquidationPx: string | null; // 清算价格
    marginUsed: string; // 保证金
    positionValue: string; // 持仓价值
    returnOnEquity: string; // ROE
    unrealizedPnl: string; // 未实现盈亏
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
 * Hook to get position info for a specific symbol
 * @param userAddress - User wallet address
 * @param symbol - Trading symbol (e.g., "BTC")
 */
export function usePositionBySymbol(
  userAddress: string | null,
  symbol: string
) {
  const [position, setPosition] = useState<PositionInfo | null>(null);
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
        const pos = currentPosition.position;
        const szi = parseFloat(pos.szi);
        const quantity = Math.abs(szi);

        // 如果持仓数量为 0，说明已经平仓，设置为 null
        if (quantity === 0 || szi === 0) {
          setPosition(null);
          return;
        }

        // 检测方向：szi > 0 是多仓，< 0 是空仓
        const side = szi > 0 ? ("long" as const) : ("short" as const);

        const positionInfo: PositionInfo = {
          side,
          entryPrice: parseFloat(pos.entryPx),
          quantity,
          pnl: parseFloat(pos.unrealizedPnl),
          pnlPercent: parseFloat(pos.returnOnEquity) * 100,
          leverage: pos.leverage?.value || 1,
          liquidationPrice: pos.liquidationPx
            ? parseFloat(pos.liquidationPx)
            : 0,
          marginUsed: parseFloat(pos.marginUsed),
          positionValue: parseFloat(pos.positionValue),
          symbol: symbolRef.current,
        };
        setPosition(positionInfo);
      } else {
        setPosition(null);
      }
    } else {
      setPosition(null);
    }
  };

  // 监听缓存数据变化，自动更新仓位
  useEffect(() => {
    if (!userAddress) {
      setPosition(null);
      return;
    }

    if (clearinghouseData) {
      updatePositionFromData(clearinghouseData);
    } else if (!stateLoading) {
      // 数据加载完成但没有数据，设置为 null
      setPosition(null);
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
