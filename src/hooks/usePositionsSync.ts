import { useEffect, useRef } from "react";
import { useAtom } from "jotai";
import { wsManager } from "@/services/websocket";
import {
  useClearinghouseState,
  type ClearinghouseState,
} from "@/services/hyperliquidState";
import { updatePositionsAtom } from "@/stores/positionsAtom";

/**
 * 监听仓位变化并更新 positionsAtom 的 Hook
 * @param userAddress 用户钱包地址
 */
export function usePositionsSync(userAddress: string | null) {
  const [positions, updatePositions] = useAtom(updatePositionsAtom);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  // 获取初始仓位数据
  const { data: clearinghouseData, loading: stateLoading } =
    useClearinghouseState(userAddress);

  // 从数据中更新仓位
  const updatePositionFromData = (data: ClearinghouseState) => {
    if (data?.assetPositions) {
      // 过滤掉已平仓的持仓（szi 为 0）
      const activePositions = data.assetPositions.filter((pos: any) => {
        const szi = parseFloat(pos.position?.szi || "0");
        return szi !== 0;
      });
      updatePositions(activePositions);
    }
  };

  // 监听缓存数据变化，更新仓位
  useEffect(() => {
    if (clearinghouseData) {
      updatePositionFromData(clearinghouseData);
    }
  }, [clearinghouseData]);

  // WebSocket 订阅，只依赖 userAddress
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

    // 订阅 WebSocket 数据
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
  }, [userAddress]);

  return {
    loading: stateLoading,
  };
}
