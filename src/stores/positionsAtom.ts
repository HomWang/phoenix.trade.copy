import { atom } from "jotai";
import type { ClearinghouseState } from "@/services/hyperliquidState";

// 直接使用 hyperliquidState 中的类型
type AssetPosition = ClearinghouseState["assetPositions"][0];

interface PositionsState {
  assetPositions: AssetPosition[];
  lastUpdated: number;
}

/**
 * 仓位状态 atom
 * 统一管理来自 API 和 WebSocket 的仓位数据
 */
export const positionsAtom = atom<PositionsState>({
  assetPositions: [],
  lastUpdated: 0,
});

/**
 * 是否有非零仓位的派生 atom
 * 用于控制一键平仓按钮的状态
 */
export const hasNonZeroPositionsAtom = atom(get => {
  const positions = get(positionsAtom);
  const hasNonZero = positions.assetPositions.some(
    pos => parseFloat(pos.position.szi) !== 0
  );
  return hasNonZero;
});

/**
 * 根据币种获取仓位的派生 atom
 */
export const getPositionBySymbolAtom = (symbol: string) =>
  atom(get => {
    const positions = get(positionsAtom);
    return (
      positions.assetPositions.find(pos => pos.position.coin === symbol)
        ?.position || null
    );
  });

/**
 * 更新仓位数据的工具函数
 */
export const updatePositionsAtom = atom(
  null,
  (get, set, newPositions: AssetPosition[]) => {
    set(positionsAtom, {
      assetPositions: newPositions,
      lastUpdated: Date.now(),
    });
  }
);
