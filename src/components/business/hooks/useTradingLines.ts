import { useEffect, useRef } from "react";
import { message } from "antd";
import { useTranslation } from "react-i18next";

// 仓位信息接口
export interface Position {
  side: "long" | "short";
  entryPrice: number;
  quantity: number;
  pnl: number;
  pnlPercent: number;
  leverage: number;
  liquidationPrice?: number;
  takeProfitPrice?: number; // 保留单个值用于向后兼容
  stopLossPrice?: number; // 保留单个值用于向后兼容
  takeProfitPrices?: number[]; // 多个止盈价格
  stopLossPrices?: number[]; // 多个止损价格
  limitPrice?: number;
  symbol: string;
}

interface UseTradingLinesProps {
  chart: any; // KLineCharts 实例
  position: Position | null;
  currentPrice: number;
  onTPSLChange?: (
    type: "takeProfit" | "stopLoss",
    newPrice: number
  ) => Promise<boolean>;
  onLimitPriceChange?: (newPrice: number) => void;
  onClosePosition?: () => void;
  onReversePosition?: () => void;
  showPositionLine?: boolean;
  showLimitLine?: boolean;
  showTPSLLines?: boolean;
  showLiquidationLine?: boolean;
  // 限价单价格数组
  limitOrders?: number[];
  refreshKey?: number;
}

export const useTradingLines = ({
  chart,
  position,
  currentPrice,
  onTPSLChange,
  onLimitPriceChange,
  onClosePosition,
  onReversePosition,
  showPositionLine = true,
  showLimitLine = true,
  showTPSLLines = true,
  showLiquidationLine = true,
  limitOrders = [], // 接收限价单数组
  refreshKey,
}: UseTradingLinesProps) => {
  const { t } = useTranslation();

  const overlayIdsRef = useRef<{
    position?: string;
    takeProfits?: string[]; // 多个止盈线
    stopLosses?: string[]; // 多个止损线
    liquidation?: string;
    limits?: string[]; // 多个限价单线
  }>({});

  // 记录上次的价格，避免不必要的重新创建
  const lastPricesRef = useRef<{
    entry?: number;
    takeProfits?: number[]; // 多个止盈价格
    stopLosses?: number[]; // 多个止损价格
    liquidation?: number;
    limits?: number[]; // 多个限价单价格
  }>({});

  // 追踪是否正在拖拽
  const isDraggingRef = useRef(false);

  // 追踪临时线ID（用于拖拽创建TP/SL）
  const tempLineIdRef = useRef<string | null>(null);

  // 标记是否需要完全重建所有线
  const needsFullRebuildRef = useRef(false);
  const lastRefreshKeyRef = useRef<number | undefined>(undefined);

  // 清除所有交易线
  const clearAllLines = () => {
    if (!chart) return;

    Object.values(overlayIdsRef.current).forEach(id => {
      if (id && id !== tempLineIdRef.current) {
        // 不清除临时线
        chart.removeOverlay(id);
      }
    });

    overlayIdsRef.current = {};
  };

  const hasOverlay = (id?: string) => {
    if (!chart || !id) return false;
    const overlays = chart.getOverlays?.() || [];
    return overlays.some((overlay: any) => overlay.id === id);
  };

  // 更新仓位线
  const updatePositionLine = () => {
    // 如果配置关闭，清除仓位线
    if (!showPositionLine) {
      if (overlayIdsRef.current.position) {
        const allDeleted = safelyClearOverlays(
          [overlayIdsRef.current.position],
          "仓位线"
        );
        overlayIdsRef.current.position = undefined;
        lastPricesRef.current.entry = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    if (!chart || !position) {
      // 如果没有仓位，清除仓位线
      if (overlayIdsRef.current.position) {
        const allDeleted = safelyClearOverlays(
          [overlayIdsRef.current.position],
          "仓位线"
        );
        overlayIdsRef.current.position = undefined;
        lastPricesRef.current.entry = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    // 如果开仓价没变，不重新创建（pnl 等数据的变化不应该触发重建）
    if (
      overlayIdsRef.current.position &&
      !hasOverlay(overlayIdsRef.current.position)
    ) {
      overlayIdsRef.current.position = undefined;
      lastPricesRef.current.entry = undefined;
    }

    if (
      lastPricesRef.current.entry === position.entryPrice &&
      overlayIdsRef.current.position
    ) {
      return;
    }

    // 移除旧的仓位线
    if (overlayIdsRef.current.position) {
      const allDeleted = safelyClearOverlays(
        [overlayIdsRef.current.position],
        "仓位线(价格变化)"
      );
      if (allDeleted) {
        resetAllReferences();
        return;
      }
    }

    lastPricesRef.current.entry = position.entryPrice;

    // 创建新的仓位线
    const id = chart.createOverlay({
      name: "positionLine",
      points: [{ value: position.entryPrice, timestamp: Date.now() }],
      extendData: {
        side: position.side,
        entryPrice: position.entryPrice,
        quantity: position.quantity,
        pnl: position.pnl,
        pnlPercent: position.pnlPercent,
        leverage: position.leverage,
        symbol: position.symbol,
        labels: {
          closePosition: t("kline.tradingLines.closePosition"),
          reversePosition: t("kline.tradingLines.reversePosition"),
          tpslSetting: t("kline.tradingLines.tpslSetting"),
          takeProfit: t("kline.tradingLines.takeProfit"),
          stopLoss: t("kline.tradingLines.stopLoss"),
        },
      },
      lock: true, // 不允许拖动，但允许点击按钮
      styles: {
        line: {
          style: "dashed",
          size: 2,
        },
      },
    });

    if (id) {
      overlayIdsRef.current.position = id;

      // 绑定回调函数到覆盖物实例
      const overlays = chart.getOverlays();
      const overlay = overlays.find((o: any) => o.id === id);
      if (overlay) {
        // 平仓回调
        (overlay as any)._onClosePosition = () => {
          onClosePosition?.();
        };

        // 反手回调
        (overlay as any)._onReversePosition = () => {
          onReversePosition?.();
        };

        // 止盈止损拖拽开始回调 - 创建新的临时线跟随鼠标
        (overlay as any)._onTPSLDragStart = (
          startPrice: number,
          timestamp: number,
          updateCallback: (newPrice: number, newTimestamp: number) => void
        ) => {
          // 立即设置拖拽状态，防止临时线被更新逻辑删除
          isDraggingRef.current = true;

          // 设置图表拖拽标记，用于隐藏 crosshair 差价显示
          (chart as any)._isDraggingTradingLine = true;

          // 使用仓位价（entryPrice）来判断初始类型，而非图表最新价
          const entryPrice = position.entryPrice;

          // 根据持仓方向和相对于仓位价格的位置判断初始类型
          const isAboveEntry = startPrice > entryPrice;
          const isTakeProfit =
            position.side === "long" ? isAboveEntry : !isAboveEntry;
          const initialType = isTakeProfit ? "takeProfit" : "stopLoss";
          const initialLabel = isTakeProfit
            ? t("kline.tradingLines.takeProfit")
            : t("kline.tradingLines.stopLoss");

          // 创建临时的止盈止损线用于拖拽（通过 positionLine 的 mousemove 控制位置更新）
          const tempLineId = chart.createOverlay({
            name: "tpslLine",
            points: [{ value: startPrice, timestamp: timestamp }],
            extendData: {
              type: initialType,
              price: startPrice,
              editable: false, // 不可编辑
              label: initialLabel,
              isTemporary: true, // 标记为临时线
              basePrice: position.entryPrice,
            },
            lock: false, // 不锁定，让它可见
            mode: "normal",
          });

          // 记录临时线ID
          tempLineIdRef.current = tempLineId;

          return tempLineId;
        };

        // 止盈止损拖拽结束回调
        (overlay as any)._onTPSLDragEnd = async (
          tempLineId: string,
          finalPrice: number
        ) => {
          isDraggingRef.current = false;

          // 清除图表拖拽标记
          (chart as any)._isDraggingTradingLine = false;

          // 判断是止盈还是止损
          const isAboveEntry = finalPrice > position.entryPrice;
          const isTakeProfit =
            position.side === "long" ? isAboveEntry : !isAboveEntry;

          try {
            // 触发回调并等待结果
            let success = false;
            if (isTakeProfit) {
              success =
                (await onTPSLChange?.("takeProfit", finalPrice)) ?? false;
            } else {
              success = (await onTPSLChange?.("stopLoss", finalPrice)) ?? false;
            }

            // 如果操作失败，删除临时线
            if (!success) {
              chart.overrideOverlay({
                id: tempLineId,
                visible: false,
                extendData: {
                  ...(chart.getOverlays().find((o: any) => o.id === tempLineId)
                    ?.extendData as any),
                  isTemporary: false,
                },
              });
            } else {
              // 操作成功，隐藏临时线（实际的止盈止损线会通过updateTakeProfitLine/updateStopLossLine创建）
              chart.overrideOverlay({
                id: tempLineId,
                visible: false,
                extendData: {
                  ...(chart.getOverlays().find((o: any) => o.id === tempLineId)
                    ?.extendData as any),
                  isTemporary: false,
                },
              });
            }
          } catch (error) {
            // 发生异常时也要隐藏临时线
            chart.overrideOverlay({
              id: tempLineId,
              visible: false,
              extendData: {
                ...(chart.getOverlays().find((o: any) => o.id === tempLineId)
                  ?.extendData as any),
                isTemporary: false,
              },
            });
          }

          // 清除临时线ID引用
          tempLineIdRef.current = null;
        };
      }
    }
  };

  // 安全清除覆盖物的函数 - 处理removeOverlay的bug
  const safelyClearOverlays = (
    ids: string[],
    type: string,
    shouldResetAll = false
  ) => {
    if (!ids || ids.length === 0) return false;

    ids.forEach(id => {
      try {
        chart.removeOverlay(id);
      } catch (error) {
        // Handle error silently
      }
    });

    // 检查是否所有覆盖物都被误删了
    const allOverlaysDeleted = chart.getOverlays().length === 0;

    return allOverlaysDeleted;
  };

  // 重置所有引用以触发全面重建
  const resetAllReferences = () => {
    overlayIdsRef.current = {
      liquidation: undefined,
      takeProfits: undefined,
      stopLosses: undefined,
      limits: undefined, // 添加限价单引用
    };
    lastPricesRef.current = {
      liquidation: undefined,
      takeProfits: undefined,
      stopLosses: undefined,
      limits: undefined, // 添加限价单价格
    };

    // 设置一个标记，表示需要重新开始整个更新过程
    needsFullRebuildRef.current = true;
  };

  // 更新止盈线（支持多个）
  const updateTakeProfitLine = () => {
    // 如果配置关闭，清除所有止盈线
    if (!showTPSLLines) {
      if (overlayIdsRef.current.takeProfits) {
        const allDeleted = safelyClearOverlays(
          overlayIdsRef.current.takeProfits,
          "止盈线"
        );
        overlayIdsRef.current.takeProfits = undefined;
        lastPricesRef.current.takeProfits = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    const takeProfitPrices = position?.takeProfitPrices || [];

    if (!chart || !position || takeProfitPrices.length === 0) {
      if (overlayIdsRef.current.takeProfits) {
        const allDeleted = safelyClearOverlays(
          overlayIdsRef.current.takeProfits,
          "止盈线"
        );
        overlayIdsRef.current.takeProfits = undefined;
        lastPricesRef.current.takeProfits = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    // 如果正在拖拽，跳过更新
    if (isDraggingRef.current) {
      return;
    }

    // 检查覆盖物是否与引用同步，如果不同步则重置引用
    const actualOverlays = chart.getOverlays();
    const currentIds = overlayIdsRef.current.takeProfits || [];
    const hasValidOverlays =
      currentIds.length > 0 &&
      currentIds.every(id =>
        actualOverlays.some((overlay: any) => overlay.id === id)
      );

    // 如果引用与实际不匹配，重置并重建
    if (currentIds.length > 0 && !hasValidOverlays) {
      overlayIdsRef.current.takeProfits = undefined;
      lastPricesRef.current.takeProfits = undefined;
    }

    // 重新获取当前的ID数组（可能已经被重置）
    const updatedCurrentIds = overlayIdsRef.current.takeProfits || [];

    // 检查价格是否有变化
    const pricesChanged =
      !lastPricesRef.current.takeProfits ||
      lastPricesRef.current.takeProfits.length !== takeProfitPrices.length ||
      lastPricesRef.current.takeProfits.some(
        (p, i) => p !== takeProfitPrices[i]
      );

    if (!pricesChanged && updatedCurrentIds.length > 0) {
      return;
    }

    // 由于chart.removeOverlay()有bug会删除所有覆盖物，我们改用安全清除策略
    if (updatedCurrentIds.length > 0) {
      const allDeleted = safelyClearOverlays(
        updatedCurrentIds,
        "止盈线(批量重建)"
      );

      // 重置引用
      overlayIdsRef.current.takeProfits = undefined;
      lastPricesRef.current.takeProfits = undefined;

      // 如果所有覆盖物都被误删了，我们需要重建其他类型的线
      if (allDeleted) {
        resetAllReferences();
        // 早期返回，让useEffect重新执行来重建所有线
        return;
      }
    }

    lastPricesRef.current.takeProfits = takeProfitPrices;
    const newIds: string[] = [];

    // 创建所有止盈线（现在都是新创建，因为旧的已被清空）
    takeProfitPrices.forEach((price, index) => {
      const id = createNewTakeProfitLine(price, index);
      if (id) {
        newIds.push(id);
      }
    });

    overlayIdsRef.current.takeProfits = newIds;
  };

  // 创建新的止盈线的辅助函数
  const createNewTakeProfitLine = (price: number, index: number): string => {
    const label =
      (position?.takeProfitPrices?.length || 0) > 1
        ? t("kline.tradingLines.takeProfit")
        : t("kline.tradingLines.takeProfit");

    try {
      const newId = chart.createOverlay({
        name: "tpslLine",
        points: [{ value: price, timestamp: Date.now() }],
        extendData: {
          type: "takeProfit",
          price: price,
          editable: true,
          label: label,
          index: index,
        },
        lock: false,
        ignoreEvent: true,
        onPressedMoveStart: () => {
          isDraggingRef.current = true;
          (chart as any)._isDraggingTradingLine = true;
          return true;
        },
        onPressedMoveEnd: async ({ overlay }: any) => {
          isDraggingRef.current = false;
          (chart as any)._isDraggingTradingLine = false;
          const newPrice = overlay.points[0].value;
          // 更新价格引用
          if (lastPricesRef.current.takeProfits) {
            lastPricesRef.current.takeProfits[index] = newPrice;
          }
          const success =
            (await onTPSLChange?.("takeProfit", newPrice)) ?? false;
          if (success) {
            message.success(t("futures.orderSuccess"));
          }
        },
      });

      return newId;
    } catch (error) {
      return "";
    }
  };

  // 更新止损线（支持多个）
  const updateStopLossLine = () => {
    // 如果配置关闭，清除所有止损线
    if (!showTPSLLines) {
      if (overlayIdsRef.current.stopLosses) {
        const allDeleted = safelyClearOverlays(
          overlayIdsRef.current.stopLosses,
          "止损线"
        );
        overlayIdsRef.current.stopLosses = undefined;
        lastPricesRef.current.stopLosses = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    const stopLossPrices = position?.stopLossPrices || [];

    if (!chart || !position || stopLossPrices.length === 0) {
      if (overlayIdsRef.current.stopLosses) {
        const allDeleted = safelyClearOverlays(
          overlayIdsRef.current.stopLosses,
          "止损线"
        );
        overlayIdsRef.current.stopLosses = undefined;
        lastPricesRef.current.stopLosses = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    // 如果正在拖拽，跳过更新
    if (isDraggingRef.current) {
      return;
    }

    // 检查覆盖物是否与引用同步，如果不同步则重置引用
    const actualOverlays = chart.getOverlays();
    const currentIds = overlayIdsRef.current.stopLosses || [];

    const hasValidOverlays =
      currentIds.length > 0 &&
      currentIds.every(id => {
        const exists = actualOverlays.some((overlay: any) => overlay.id === id);
        return exists;
      });

    // 如果引用与实际不匹配，重置并重建
    if (currentIds.length > 0 && !hasValidOverlays) {
      overlayIdsRef.current.stopLosses = undefined;
      lastPricesRef.current.stopLosses = undefined;
    }

    // 检查价格是否有变化
    const pricesChanged =
      !lastPricesRef.current.stopLosses ||
      lastPricesRef.current.stopLosses.length !== stopLossPrices.length ||
      lastPricesRef.current.stopLosses.some((p, i) => p !== stopLossPrices[i]);

    const updatedCurrentIds = overlayIdsRef.current.stopLosses || [];
    if (!pricesChanged && updatedCurrentIds.length > 0) {
      return;
    }

    // 由于chart.removeOverlay()有bug会删除所有覆盖物，我们改用安全清除策略
    if (updatedCurrentIds.length > 0) {
      const allDeleted = safelyClearOverlays(
        updatedCurrentIds,
        "止损线(批量重建)"
      );

      // 重置引用
      overlayIdsRef.current.stopLosses = undefined;
      lastPricesRef.current.stopLosses = undefined;

      // 如果所有覆盖物都被误删了，我们需要重建其他类型的线
      if (allDeleted) {
        resetAllReferences();
        // 早期返回，让useEffect重新执行来重建所有线
        return;
      }
    }

    lastPricesRef.current.stopLosses = stopLossPrices;
    const newIds: string[] = [];

    // 创建所有止损线（现在都是新创建，因为旧的已被清空）
    stopLossPrices.forEach((price, index) => {
      const id = createNewStopLossLine(price, index);

      if (id) {
        newIds.push(id);
      }
    });

    overlayIdsRef.current.stopLosses = newIds;
  };

  // 创建新的止损线的辅助函数
  const createNewStopLossLine = (price: number, index: number): string => {
    const label =
      (position?.stopLossPrices?.length || 0) > 1
        ? t("kline.tradingLines.stopLoss")
        : t("kline.tradingLines.stopLoss");

    return chart.createOverlay({
      name: "tpslLine",
      points: [{ value: price, timestamp: Date.now() }],
      extendData: {
        type: "stopLoss",
        label: label,
        price: price,
        editable: true,
        index: index,
      },
      lock: false,
      ignoreEvent: true,
      onPressedMoveStart: () => {
        isDraggingRef.current = true;
        (chart as any)._isDraggingTradingLine = true;
        return true;
      },
      onPressedMoveEnd: async ({ overlay }: any) => {
        isDraggingRef.current = false;
        (chart as any)._isDraggingTradingLine = false;
        const newPrice = overlay.points[0].value;
        // 更新价格引用
        if (lastPricesRef.current.stopLosses) {
          lastPricesRef.current.stopLosses[index] = newPrice;
        }
        const success = (await onTPSLChange?.("stopLoss", newPrice)) ?? false;
        if (success) {
          message.success(t("futures.orderSuccess"));
        }
      },
    });
  };

  // 更新强平线
  const updateLiquidationLine = () => {
    // 如果配置关闭，清除强平价线
    if (!showLiquidationLine) {
      if (overlayIdsRef.current.liquidation) {
        const allDeleted = safelyClearOverlays(
          [overlayIdsRef.current.liquidation],
          "预估强评价线"
        );
        overlayIdsRef.current.liquidation = undefined;
        lastPricesRef.current.liquidation = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    if (!chart || !position || !position.liquidationPrice) {
      if (overlayIdsRef.current.liquidation) {
        const allDeleted = safelyClearOverlays(
          [overlayIdsRef.current.liquidation],
          "预估强评价线"
        );
        overlayIdsRef.current.liquidation = undefined;
        lastPricesRef.current.liquidation = undefined;

        if (allDeleted) {
          resetAllReferences();
        }
      }
      return;
    }

    // 如果价格没变，不重新创建
    if (
      lastPricesRef.current.liquidation === position.liquidationPrice &&
      overlayIdsRef.current.liquidation
    ) {
      return;
    }

    if (overlayIdsRef.current.liquidation) {
      const allDeleted = safelyClearOverlays(
        [overlayIdsRef.current.liquidation],
        "预估强评价线(价格变化)"
      );
      if (allDeleted) {
        resetAllReferences();
        return;
      }
    }

    lastPricesRef.current.liquidation = position.liquidationPrice;

    const id = chart.createOverlay({
      name: "tradingLine",
      points: [{ value: position.liquidationPrice, timestamp: Date.now() }],
      extendData: {
        type: "liquidation",
        price: position.liquidationPrice,
        label: t("kline.tradingLines.liquidation"),
      },
      lock: true, // 强平线不可拖动
      ignoreEvent: true, // 禁用所有事件，不显示编辑菜单
    });

    if (id) {
      overlayIdsRef.current.liquidation = id;
    }
  };

  // 更新限价线（支持多个限价单）
  const updateLimitLines = () => {
    if (!chart) return;

    // 获取所有限价单价格 - 只使用传入的limitOrders数组，不使用position.limitPrice避免重复
    const allLimitPrices: number[] = [];

    if (limitOrders && limitOrders.length > 0) {
      allLimitPrices.push(...limitOrders);
    }

    const entryKey =
      position?.entryPrice !== undefined
        ? position.entryPrice.toFixed(8)
        : null;

    const uniqueLimitPrices = Array.from(
      new Map(
        allLimitPrices
          .map(price => Number(price))
          .filter(price => Number.isFinite(price) && price > 0)
          .filter(price => !entryKey || price.toFixed(8) !== entryKey)
          .map(price => [price.toFixed(8), price] as const)
      ).values()
    );

    // 清除旧的限价线
    if (
      overlayIdsRef.current.limits &&
      overlayIdsRef.current.limits.length > 0
    ) {
      const allDeleted = safelyClearOverlays(
        overlayIdsRef.current.limits,
        "限价线"
      );
      overlayIdsRef.current.limits = [];

      if (allDeleted) {
        resetAllReferences();
        return;
      }
    }

    if (!showLimitLine || uniqueLimitPrices.length === 0) {
      lastPricesRef.current.limits = [];
      return;
    }

    // 创建新的限价线
    const newLimitIds: string[] = [];

    uniqueLimitPrices.forEach((limitPrice, index) => {
      try {
        const id = chart.createOverlay({
          name: "tpslLine",
          points: [{ value: limitPrice, timestamp: Date.now() }],
          extendData: {
            type: "limit",
            price: limitPrice,
            editable: false,
            label: `${t("kline.tradingLines.limitPrice")} ${limitPrice.toFixed(2)}`,
          },
          lock: true,
          ignoreEvent: true,
        });

        if (id) {
          newLimitIds.push(id);
        }
      } catch (error) {
        // Handle error silently
      }
    });

    overlayIdsRef.current.limits = newLimitIds;
    lastPricesRef.current.limits = [...uniqueLimitPrices];
  };

  // 当图表实例变化时，清除旧的 overlay ID 引用
  useEffect(() => {
    if (chart) {
      // 图表实例变化时，重置 ID 引用（因为旧的 ID 在新图表实例中无效）
      overlayIdsRef.current = {};
      lastPricesRef.current = {};
    }
  }, [chart]);

  // 当仓位或配置变化时更新所有线（不依赖 currentPrice，避免价格更新时打断拖拽）
  useEffect(() => {
    if (!chart) return;

    if (refreshKey !== undefined && refreshKey !== lastRefreshKeyRef.current) {
      lastRefreshKeyRef.current = refreshKey;
      clearAllLines();
      lastPricesRef.current = {};
    }

    updatePositionLine();

    updateTakeProfitLine();

    // 检查是否在止盈线更新过程中触发了全面重建
    if (needsFullRebuildRef.current) {
      needsFullRebuildRef.current = false;
      // 递归调用自己重新开始整个更新过程
      setTimeout(() => {
        updatePositionLine();
        updateTakeProfitLine();
        updateStopLossLine();
        updateLiquidationLine();
        updateLimitLines();
      }, 0);
      return;
    }

    updateStopLossLine();

    // 检查是否在止损线更新过程中触发了全面重建
    if (needsFullRebuildRef.current) {
      needsFullRebuildRef.current = false;
      // 递归调用自己重新开始整个更新过程
      setTimeout(() => {
        updatePositionLine();
        updateTakeProfitLine();
        updateStopLossLine();
        updateLiquidationLine();
        updateLimitLines();
      }, 0);
      return;
    }

    updateLiquidationLine();

    // 检查是否在预估强评价线更新过程中触发了全面重建
    if (needsFullRebuildRef.current) {
      needsFullRebuildRef.current = false;
      // 递归调用自己重新开始整个更新过程
      setTimeout(() => {
        updatePositionLine();
        updateTakeProfitLine();
        updateStopLossLine();
        updateLiquidationLine();
        updateLimitLines();
      }, 0);
      return;
    }

    updateLimitLines();

    // 检查是否在限价线更新过程中触发了全面重建
    if (needsFullRebuildRef.current) {
      needsFullRebuildRef.current = false;
      // 递归调用自己重新开始整个更新过程
      setTimeout(() => {
        updatePositionLine();
        updateTakeProfitLine();
        updateStopLossLine();
        updateLiquidationLine();
        updateLimitLines();
      }, 0);
      return;
    }
  }, [
    chart,
    position, // 直接依赖整个 position 对象
    refreshKey,
    JSON.stringify(limitOrders), // 使用 JSON.stringify 避免数组引用变化导致频繁更新
    showPositionLine,
    showLimitLine,
    showTPSLLines,
    showLiquidationLine,
  ]);

  return {
    clearAllLines,
    updatePositionLine,
    updateTakeProfitLine,
    updateStopLossLine,
    updateLiquidationLine,
    updateLimitLines, // 更新函数名
  };
};
