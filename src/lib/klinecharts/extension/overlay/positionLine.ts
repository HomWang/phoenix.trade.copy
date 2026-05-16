/**
 * 仓位线覆盖物
 * 显示当前持仓价格、盈亏、数量等信息
 * 支持止盈止损的拖拽调整
 */

import { PRICE_COLORS } from "@/utils/colors";
import type { OverlayTemplate } from "../../component/Overlay";

// 仓位线扩展数据类型
export interface PositionLineData {
  side: "long" | "short"; // 多头或空头
  entryPrice: number; // 开仓价格
  quantity: number; // 持仓数量
  pnl: number; // 盈亏
  pnlPercent: number; // 盈亏百分比
  leverage: number; // 杠杆倍数
  liquidationPrice?: number; // 强平价格
  takeProfitPrice?: number; // 止盈价格
  stopLossPrice?: number; // 止损价格
  symbol: string; // 交易对
  // 国际化文本（从外部传入）
  labels?: {
    closePosition?: string;
    reversePosition?: string;
    tpslSetting?: string;
    takeProfit?: string;
    stopLoss?: string;
  };
}

// 全局状态：存储正在拖拽止盈止损的 overlay 信息
const draggingState = new Map<
  string,
  {
    isDragging: boolean;
    startPrice: number;
    startTimestamp: number;
    tempLineId?: string;
    currentPrice?: number;
  }
>();

const positionLine: OverlayTemplate<PositionLineData> = {
  name: "positionLine",
  totalStep: 1,
  lock: true, // 锁定仓位线，仓位线本身不可拖拽
  needDefaultPointFigure: false,
  needDefaultXAxisFigure: false,
  needDefaultYAxisFigure: true,
  modeSensitivity: 5,

  // 禁用绘制时的移动
  performEventMoveForDrawing: () => false,

  // 禁用右键菜单
  onRightClick: () => false,

  // 禁用双击
  onDoubleClick: () => false,

  // 禁止拖拽仓位线本身
  performEventPressedMove: () => false,

  createPointFigures: ({ coordinates, bounding, overlay, chart }) => {
    if (coordinates.length === 0) return [];

    const data = overlay.extendData as PositionLineData & {
      __dragTargetPrice?: number;
    };
    const { side, quantity, pnl, entryPrice } = data;

    const y = coordinates[0].y;
    const isProfit = pnl >= 0;

    const figures: any[] = [];

    // 1. 主仓位线 - 1px 虚线
    figures.push({
      type: "line",
      attrs: {
        coordinates: [
          { x: 0, y },
          { x: bounding.width, y },
        ],
      },
      styles: {
        style: "dashed",
        color: PRICE_COLORS.up,
        size: 1,
        dashedValue: [6, 3],
      },
    });

    // 2. 左侧信息面板
    const panelX = 10;
    const labelHeight = 20;
    const fontSize = 10;

    // 仓位信息标签（收益额 + 数量）
    const pnlText = `${isProfit ? "+" : ""}${pnl.toFixed(2)}`;
    const qtyText = `${quantity.toFixed(4)}`;

    // 分别计算两个文本的宽度
    const pnlTextWidth = pnlText.length * fontSize * 0.6;
    const qtyTextWidth = qtyText.length * fontSize * 0.6;
    const pnlLabelWidth = Math.max(pnlTextWidth + 16, 50);
    const qtyLabelWidth = Math.max(qtyTextWidth + 16, 50);
    const infoLabelWidth = pnlLabelWidth + qtyLabelWidth + 8; // 两个标签加间距

    // 盈亏标签背景
    figures.push({
      type: "rect",
      ignoreEvent: true,
      attrs: {
        x: panelX,
        y: y - labelHeight / 2,
        width: pnlLabelWidth,
        height: labelHeight,
      },
      styles: {
        style: "fill",
        color: PRICE_COLORS.primaryBg,
        borderLeftRadius: 2,
      },
    });

    // 盈亏标签边框
    const pnlColor = isProfit ? PRICE_COLORS.up : PRICE_COLORS.down;
    figures.push({
      type: "rect",
      ignoreEvent: true,
      attrs: {
        x: panelX,
        y: y - labelHeight / 2,
        width: pnlLabelWidth,
        height: labelHeight,
      },
      styles: {
        style: "stroke",
        color: pnlColor,
        borderSize: 1,
        borderColor: pnlColor,
        size: 1,
        borderLeftRadius: 2,
      },
    });

    // 盈亏文字
    figures.push({
      type: "text",
      ignoreEvent: true,
      attrs: {
        x: panelX + pnlLabelWidth / 2,
        y: y,
        text: pnlText,
        align: "center",
        baseline: "middle",
      },
      styles: {
        color: pnlColor,
        size: fontSize,
        weight: "bold",
        backgroundColor: PRICE_COLORS.primaryBg,
      },
    });

    // 数量标签背景
    const qtyLabelX = panelX + pnlLabelWidth - 1;
    figures.push({
      type: "rect",
      ignoreEvent: true,
      attrs: {
        x: qtyLabelX,
        y: y - labelHeight / 2,
        width: qtyLabelWidth,
        height: labelHeight,
      },
      styles: {
        style: "fill",
        color: PRICE_COLORS.primaryBg,
      },
    });

    // 数量标签边框
    figures.push({
      type: "rect",
      ignoreEvent: true,
      attrs: {
        x: qtyLabelX,
        y: y - labelHeight / 2,
        width: qtyLabelWidth,
        height: labelHeight,
      },
      styles: {
        style: "stroke",
        color: PRICE_COLORS.up,
        borderSize: 1,
        borderColor: PRICE_COLORS.up,
        size: 1,
      },
    });

    // 数量文字
    figures.push({
      type: "text",
      ignoreEvent: true,
      attrs: {
        x: qtyLabelX + qtyLabelWidth / 2,
        y: y,
        text: qtyText,
        align: "center",
        baseline: "middle",
      },
      styles: {
        color: PRICE_COLORS.up,
        size: fontSize,
        weight: "bold",
        backgroundColor: PRICE_COLORS.primaryBg,
      },
    });

    // 3. 按钮区域
    const buttonHeight = 20;
    const buttonGap = 4;
    let currentX = panelX + infoLabelWidth - 10;

    // 反手按钮 - 使用图标
    const reverseButtonWidth = 20;
    figures.push({
      type: "rect",
      attrs: {
        id: "reverseButton",
        x: currentX,
        y: y - buttonHeight / 2,
        width: reverseButtonWidth,
        height: buttonHeight,
      },
      styles: {
        style: "fill",
        color: PRICE_COLORS.primaryBg,
      },
      ignoreEvent: false,
    });

    figures.push({
      type: "rect",
      attrs: {
        id: "reverseButton",
        x: currentX,
        y: y - buttonHeight / 2,
        width: reverseButtonWidth,
        height: buttonHeight,
      },
      styles: {
        style: "stroke",
        color: "#3b82f6",
        borderSize: 1,
        borderColor: PRICE_COLORS.up,
        size: 1,
      },
      ignoreEvent: false,
    });

    figures.push({
      type: "text",
      attrs: {
        id: "reverseButton",
        x: currentX + reverseButtonWidth / 2,
        y: y,
        text: "⇅",
        align: "center",
        baseline: "middle",
      },
      styles: {
        color: PRICE_COLORS.up,
        size: 10,
        weight: "bold",
        backgroundColor: PRICE_COLORS.primaryBg,
      },
      ignoreEvent: false,
    });

    currentX += reverseButtonWidth + buttonGap - 5;

    // 平仓按钮 - 使用图标
    const closeButtonWidth = 20;
    figures.push({
      type: "rect",
      attrs: {
        id: "closeButton",
        x: currentX,
        y: y - buttonHeight / 2,
        width: closeButtonWidth,
        height: buttonHeight,
      },
      styles: {
        style: "fill",
        color: PRICE_COLORS.primaryBg,
        borderRightRadius: 2,
      },
      ignoreEvent: false,
    });

    figures.push({
      type: "rect",
      attrs: {
        id: "closeButton",
        x: currentX,
        y: y - buttonHeight / 2,
        width: closeButtonWidth,
        height: buttonHeight,
      },
      styles: {
        style: "stroke",
        color: PRICE_COLORS.up,
        borderSize: 1,
        borderColor: PRICE_COLORS.up,
        size: 1,
        borderRightRadius: 2,
      },
      ignoreEvent: false,
    });

    figures.push({
      type: "text",
      attrs: {
        id: "closeButton",
        x: currentX + closeButtonWidth / 2,
        y: y,
        text: "✕",
        align: "center",
        baseline: "middle",
      },
      styles: {
        color: PRICE_COLORS.up,
        size: 10,
        weight: "bold",
        backgroundColor: PRICE_COLORS.primaryBg,
      },
      ignoreEvent: false,
    });

    currentX += closeButtonWidth + buttonGap + 20;

    // 止盈止损按钮 - 动态宽度，包含拖拽图标
    const tpslButtonText = data.labels?.tpslSetting || "TP/SL";
    const tpslButtonTextWidth = tpslButtonText.length * 10 * 0.6;
    const tpslDragIconWidth = 16; // 拖拽图标宽度
    const tpslButtonWidth = Math.max(
      tpslButtonTextWidth + 16 + tpslDragIconWidth,
      70
    );
    const tpslTextAreaWidth = tpslButtonWidth - tpslDragIconWidth;

    // 背景矩形
    figures.push({
      type: "rect",
      attrs: {
        id: "tpslButton",
        x: currentX,
        y: y - buttonHeight / 2,
        width: tpslButtonWidth,
        height: buttonHeight,
      },
      styles: {
        style: "fill",
        color: PRICE_COLORS.primaryBg,
        borderRadius: 2,
      },
      ignoreEvent: false,
    });

    // 边框矩形
    figures.push({
      type: "rect",
      attrs: {
        id: "tpslButton",
        x: currentX,
        y: y - buttonHeight / 2,
        width: tpslButtonWidth,
        height: buttonHeight,
      },
      styles: {
        style: "stroke",
        color: PRICE_COLORS.up,
        borderSize: 1,
        borderColor: PRICE_COLORS.up,
        size: 1,
        borderRadius: 2,
      },
      ignoreEvent: false,
    });

    // 拖拽图标区域背景 - 左侧
    figures.push({
      type: "rect",
      attrs: {
        id: "tpslButton",
        x: currentX,
        y: y - buttonHeight / 2,
        width: tpslDragIconWidth,
        height: buttonHeight,
      },
      styles: {
        style: "fill",
        color: PRICE_COLORS.up + "30", // 使用线条颜色的30%透明度
        borderRadius: 0,
      },
      ignoreEvent: false,
    });

    // 拖拽图标（六个小点，排成两列）- 左侧
    const tpslIconSize = 2;
    const tpslIconSpacing = 3;
    const tpslIconStartX =
      currentX + tpslDragIconWidth / 2 - tpslIconSpacing / 2;
    const tpslIconStartY = y - tpslIconSpacing;

    // 绘制六个点（2列3行）
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        figures.push({
          type: "circle",
          attrs: {
            id: "tpslButton",
            x: tpslIconStartX + col * tpslIconSpacing - tpslIconSize / 2,
            y: tpslIconStartY + row * tpslIconSpacing,
            r: tpslIconSize / 2,
          },
          styles: {
            style: "fill",
            color: PRICE_COLORS.up,
          },
          ignoreEvent: false,
        });
      }
    }

    // 文字 - 右侧
    figures.push({
      type: "text",
      attrs: {
        id: "tpslButton",
        x: currentX + tpslDragIconWidth + tpslTextAreaWidth / 2,
        y: y,
        text: tpslButtonText,
        align: "center",
        baseline: "middle",
      },
      styles: {
        color: PRICE_COLORS.up,
        size: 10,
        weight: "bold",
        backgroundColor: PRICE_COLORS.primaryBg,
      },
      ignoreEvent: false,
    });

    return figures;
  },

  // 点击事件处理 - 使用 figure 的 id 来检测点击
  onClick: ({ overlay, figure }) => {
    if (!overlay || !figure) return false;

    const data = overlay.extendData as PositionLineData;
    if (!data) return false;

    // 检查哪个 figure 被点击了
    const figureId = (figure.attrs as any)?.id;

    if (figureId === "closeButton") {
      if ((overlay as any)._onClosePosition) {
        (overlay as any)._onClosePosition();
      }
      return true;
    }

    if (figureId === "reverseButton") {
      if ((overlay as any)._onReversePosition) {
        (overlay as any)._onReversePosition();
      }
      return true;
    }

    return false;
  },

  // 鼠标按下开始拖拽事件
  onPressedMoveStart: (event: any) => {
    const { overlay, figure, chart, crosshair } = event;
    if (!overlay || !figure) return false;

    const data = overlay.extendData as PositionLineData;
    if (!data) return false;

    const figureId = (figure.attrs as any)?.id;

    if (figureId === "tpslButton") {
      // 获取当前鼠标位置
      const currentTimestamp =
        crosshair?.dataIndex !== undefined
          ? chart.getDataList()[crosshair.dataIndex]?.timestamp
          : Date.now();
      const currentPrice = crosshair?.kLineData?.close || data.entryPrice;

      // 立即创建临时线
      if ((overlay as any)._onTPSLDragStart) {
        const tempLineId = (overlay as any)._onTPSLDragStart(
          currentPrice,
          currentTimestamp,
          null
        );

        // 记录临时线ID到全局状态
        draggingState.set(overlay.id, {
          isDragging: true,
          startPrice: currentPrice,
          startTimestamp: currentTimestamp,
          tempLineId: tempLineId,
        });

        // 立即开始监听鼠标移动来更新临时线
        const updateTempLine = (event: MouseEvent | TouchEvent) => {
          const state = draggingState.get(overlay.id);
          if (!state || !state.isDragging || !state.tempLineId) return;

          // 兼容触摸事件
          let offsetX = 0;
          let offsetY = 0;
          if ("touches" in event) {
            if (event.touches.length === 0) return;
            const touch = event.touches[0];
            const rect = chart.getDom()?.getBoundingClientRect();
            if (!rect) return;
            offsetX = touch.clientX - rect.left;
            offsetY = touch.clientY - rect.top;
            // 防止页面滚动
            event.preventDefault();
          } else {
            offsetX = event.offsetX;
            offsetY = event.offsetY;
          }

          // 使用 convertFromPixel 获取鼠标位置对应的价格
          const coordinate = chart.convertFromPixel(
            { x: offsetX, y: offsetY },
            { paneId: "candle_pane" }
          );
          // convertFromPixel 可能返回单个 Partial<Point> 或 Partial<Point>[]，统一取第一个点
          const point = Array.isArray(coordinate) ? coordinate[0] : coordinate;
          if (point && typeof (point as any).value === "number") {
            const dataList = chart.getDataList();
            const timestamp =
              (point as any).dataIndex !== undefined &&
              dataList[(point as any).dataIndex]
                ? dataList[(point as any).dataIndex].timestamp
                : Date.now();

            // 使用仓位线价格（entryPrice）来判断止盈/止损类型，而非图表的最新价格
            const entryPrice = data.entryPrice;
            const targetPrice = (point as any).value;

            // 根据持仓方向和相对于仓位价格的位置判断是止盈还是止损
            // 开多：target > entryPrice = 止盈，target < entryPrice = 止损
            // 开空：target < entryPrice = 止盈，target > entryPrice = 止损
            const isAboveEntry = targetPrice > entryPrice;
            const isTakeProfit =
              data.side === "long" ? isAboveEntry : !isAboveEntry;
            const lineType = isTakeProfit ? "takeProfit" : "stopLoss";
            const lineLabel = isTakeProfit
              ? data.labels?.takeProfit || "TP"
              : data.labels?.stopLoss || "SL";

            chart.overrideOverlay({
              id: state.tempLineId,
              points: [
                {
                  value: (point as any).value,
                  timestamp: timestamp,
                },
              ],
              extendData: {
                type: lineType,
                price: targetPrice,
                editable: false,
                label: lineLabel,
                isTemporary: true,
                basePrice: entryPrice,
              },
            });

            // 保存当前拖拽价格供仓位线绘制竖线和差价
            const latestState = draggingState.get(overlay.id);
            if (latestState) {
              latestState.currentPrice = targetPrice;
            }

            // 触发仓位线重绘，用于显示竖线/差价/百分比
            chart.overrideOverlay({
              id: overlay.id,
              points: overlay.points,
              extendData: {
                ...(overlay.extendData as any),
                __dragTick: Date.now(),
                __dragTargetPrice: targetPrice,
              },
            });
          }
        };

        // 获取图表DOM元素并添加事件监听
        const chartDom = chart.getDom();
        if (chartDom) {
          chartDom.addEventListener("mousemove", updateTempLine);
          chartDom.addEventListener("touchmove", updateTempLine, {
            passive: false,
          });
          (overlay as any)._tempLineMouseMoveHandler = updateTempLine;
          (overlay as any)._tempLineChartDom = chartDom;
        }
      }

      // 不拖拽仓位线本身
      return false;
    }

    return false;
  },

  // 创建 Y 轴价格标签
  createYAxisFigures: ({ overlay, coordinates, bounding, yAxis }) => {
    if (coordinates.length === 0) return [];

    const data = overlay.extendData as PositionLineData;
    const { entryPrice, pnl } = data;

    const isFromZero = yAxis?.isFromZero() ?? false;
    const y = coordinates[0].y;
    const isProfit = pnl >= 0;
    const priceColor = isProfit ? PRICE_COLORS.up : PRICE_COLORS.down;

    const figures: any[] = [];
    const labelHeight = 20;
    const labelWidth = 60;

    // 背景矩形
    figures.push({
      type: "rect",
      attrs: {
        x: 0,
        y: y - labelHeight / 2,
        width: labelWidth,
        height: labelHeight,
      },
      styles: {
        style: "fill",
        color: priceColor,
        borderRadius: 2,
      },
      ignoreEvent: true,
    });

    // 价格文字
    const textAlign: CanvasTextAlign = isFromZero ? "left" : "right";
    const textX = isFromZero ? 2 : labelWidth - 4;

    figures.push({
      type: "text",
      attrs: {
        x: textX,
        y: y,
        text: entryPrice.toFixed(2),
        align: textAlign,
        baseline: "middle",
      },
      styles: {
        color: "#ffffff",
        size: 10,
        family: "monospace",
        weight: "bold",
        backgroundColor: priceColor,
      },
      ignoreEvent: true,
    });

    return figures;
  },

  // 鼠标释放结束拖拽事件
  onPressedMoveEnd: ({ overlay, chart }) => {
    if (!overlay || !overlay.id) return;

    // 从全局 Map 获取拖拽状态
    const state = draggingState.get(overlay.id);
    if (!state || !state.isDragging) return;

    const tempLineId = state.tempLineId;
    if (!tempLineId) {
      // 如果没有创建临时线（没有移动鼠标），清理状态
      draggingState.delete(overlay.id);
      return;
    }

    // 获取临时线当前的价格
    const overlays = chart.getOverlays();
    const tempOverlay = overlays.find((o: any) => o.id === tempLineId);

    if (tempOverlay) {
      // 获取临时线的最终价格
      const finalPrice = tempOverlay.points[0]?.value;

      // 调用临时线的拖拽结束回调
      if ((overlay as any)._onTPSLDragEnd) {
        (overlay as any)._onTPSLDragEnd(tempLineId, finalPrice);
      }
    }

    // 移除鼠标移动监听
    if (
      (overlay as any)._tempLineMouseMoveHandler &&
      (overlay as any)._tempLineChartDom
    ) {
      (overlay as any)._tempLineChartDom.removeEventListener(
        "mousemove",
        (overlay as any)._tempLineMouseMoveHandler
      );
      (overlay as any)._tempLineChartDom.removeEventListener(
        "touchmove",
        (overlay as any)._tempLineMouseMoveHandler
      );
      delete (overlay as any)._tempLineMouseMoveHandler;
      delete (overlay as any)._tempLineChartDom;
    }

    // 清除全局状态
    draggingState.delete(overlay.id);

    // 清理拖拽目标价格并触发重绘
    chart.overrideOverlay({
      id: overlay.id,
      points: overlay.points,
      extendData: {
        ...(overlay.extendData as any),
        __dragTick: Date.now(),
        __dragTargetPrice: undefined,
      },
    });
  },
};

export default positionLine;
