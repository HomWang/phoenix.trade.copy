/**
 * 止盈止损线覆盖物
 * 可拖拽调整的止盈止损价格线
 */

import { PRICE_COLORS } from "@/utils/colors";
import type { OverlayTemplate } from "../../component/Overlay";

export interface TPSLLineData {
  type: "takeProfit" | "stopLoss" | "limit"; // 止盈、止损或限价
  price: number; // 价格
  editable: boolean; // 是否可编辑
  label?: string; // 标签文本（从外部传入）
  isTemporary?: boolean; // 是否为临时线（拖拽中）
  basePrice?: number; // 仓位价，用于计算差价/百分比
}

const tpslLine: OverlayTemplate<TPSLLineData> = {
  name: "tpslLine",
  totalStep: 1,
  lock: false,
  needDefaultPointFigure: false,
  needDefaultXAxisFigure: false,
  needDefaultYAxisFigure: true,
  modeSensitivity: 1,

  // 完全禁用事件处理
  performEventMoveForDrawing: () => false,

  // 禁用点击选中
  onClick: () => false,

  // 禁用右键菜单
  onRightClick: () => false,

  // 禁用双击
  onDoubleClick: () => false,

  createPointFigures: ({ coordinates, bounding, overlay, chart }) => {
    if (coordinates.length === 0) return [];

    const data = overlay.extendData as TPSLLineData;
    const { type, editable, price, isTemporary, basePrice } = data;

    const y = coordinates[0].y;
    const isTakeProfit = type === "takeProfit";
    const isStopLoss = type === "stopLoss";
    const isLimit = type === "limit";

    // 获取当前最新价格
    const dataList = chart.getDataList();
    const currentPrice =
      dataList.length > 0 ? dataList[dataList.length - 1].close : 0;

    // TP 使用涨的颜色，SL 使用跌的颜色
    // 限价：价格 > 当前价格用跌的颜色（红），价格 < 当前价格用涨的颜色（绿）
    const lineColor = isTakeProfit
      ? PRICE_COLORS.up
      : isStopLoss
        ? PRICE_COLORS.down
        : isLimit
          ? price > currentPrice
            ? PRICE_COLORS.down
            : PRICE_COLORS.up
          : "#3b82f6";
    // 使用传入的标签文本，如果没有则使用默认值
    const labelText =
      data.label || (isTakeProfit ? "TP" : isStopLoss ? "SL" : "Limit");

    const figures: any[] = [];

    // 1. 主线 - 1px 虚线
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
        color: lineColor,
        size: 1,
        dashedValue: [6, 3],
      },
    });

    // 2. 左侧标签背景（使用矩形实现边框和背景色）
    const labelX = 10;
    const fontSize = 10;
    const textWidth = labelText.length * fontSize * 0.6;
    const textPadding = 12; // 文字左右内边距
    const showDragIcon = editable && !isLimit;
    const dragIconWidth = showDragIcon ? 16 : 0; // 拖拽图标宽度
    const labelWidth = Math.max(textWidth + textPadding + dragIconWidth, 50);
    const labelHeight = 20;
    const textAreaWidth = labelWidth - dragIconWidth;

    // 背景矩形
    figures.push({
      type: "rect",
      ignoreEvent: !editable,
      attrs: {
        x: labelX,
        y: y - labelHeight / 2,
        width: labelWidth,
        height: labelHeight,
      },
      styles: {
        style: "fill",
        color: PRICE_COLORS.primaryBg,
        borderRadius: 2,
      },
    });

    // 边框矩形
    figures.push({
      type: "rect",
      ignoreEvent: !editable,
      attrs: {
        x: labelX,
        y: y - labelHeight / 2,
        width: labelWidth,
        height: labelHeight,
      },
      styles: {
        style: "stroke",
        color: lineColor,
        borderSize: 1,
        borderColor: lineColor,
        size: 1,
        borderRadius: 2,
      },
    });

    if (showDragIcon) {
      // 拖拽图标区域背景（深色背景，更明显）- 放在左侧
      figures.push({
        type: "rect",
        ignoreEvent: !editable,
        attrs: {
          x: labelX,
          y: y - labelHeight / 2,
          width: dragIconWidth,
          height: labelHeight,
        },
        styles: {
          style: "fill",
          color: lineColor + "30", // 使用线条颜色的30%透明度
          borderRadius: 0,
        },
      });

      // 拖拽图标（六个小点，排成两列）- 放在左侧
      const iconSize = 2;
      const iconSpacing = 3;
      const iconStartX = labelX + dragIconWidth / 2 - iconSpacing / 2;
      const iconStartY = y - iconSpacing;

      // 绘制六个点（2列3行）
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          figures.push({
            type: "circle",
            ignoreEvent: !editable,
            attrs: {
              x: iconStartX + col * iconSpacing - iconSize / 2,
              y: iconStartY + row * iconSpacing,
              r: iconSize / 2,
            },
            styles: {
              style: "fill",
              color: lineColor,
            },
          });
        }
      }
    }

    // 文字 - 放在右侧
    figures.push({
      type: "text",
      ignoreEvent: true,
      attrs: {
        x: labelX + dragIconWidth + textAreaWidth / 2,
        y: y,
        text: labelText,
        align: "center",
        baseline: "middle",
      },
      styles: {
        color: lineColor,
        size: 10,
        weight: "bold",
        backgroundColor: PRICE_COLORS.primaryBg,
      },
    });

    // 拖拽中的临时线：绘制与仓位线之间的竖线、差价/百分比和透明背景
    if (isTemporary && typeof basePrice === "number") {
      const baseCoord = chart.convertToPixel(
        { value: basePrice },
        { paneId: "candle_pane" }
      ) as any;
      const baseY = Array.isArray(baseCoord) ? baseCoord[0]?.y : baseCoord?.y;

      if (typeof baseY === "number") {
        const bgTop = Math.min(y, baseY);
        const bgHeight = Math.abs(y - baseY);

        if (bgHeight > 1) {
          figures.push({
            type: "rect",
            ignoreEvent: true,
            attrs: {
              x: 0,
              y: bgTop,
              width: bounding.width,
              height: bgHeight,
            },
            styles: {
              style: "fill",
              color: lineColor + "14",
            },
          });
        }

        const guideX = 4;
        const guideTop = Math.min(y, baseY);
        const guideBottom = Math.max(y, baseY);
        const midY = (guideTop + guideBottom) / 2;

        // 竖线
        figures.push({
          type: "line",
          attrs: {
            coordinates: [
              { x: guideX, y: guideTop },
              { x: guideX, y: guideBottom },
            ],
          },
          styles: {
            style: "dashed",
            color: lineColor,
            size: 1,
            dashedValue: [4, 3],
          },
        });

        const pnlDiff =
          type === "takeProfit"
            ? Math.abs(price - basePrice)
            : -Math.abs(price - basePrice);
        const diffPercent = basePrice ? (pnlDiff / basePrice) * 100 : 0;
        const diffText = `${pnlDiff >= 0 ? "+" : ""}${pnlDiff.toFixed(2)} (${diffPercent.toFixed(2)}%)`;

        const font = 10;
        const textW = diffText.length * font * 0.6;
        const padX = 8;
        const boxW = Math.max(textW + padX * 2, 60);
        const boxH = 18;

        figures.push({
          type: "rect",
          ignoreEvent: true,
          attrs: {
            x: guideX + 8,
            y: midY - boxH / 2,
            width: boxW,
            height: boxH,
          },
          styles: {
            style: "fill",
            color: lineColor + "1A",
            borderRadius: 2,
          },
        });

        figures.push({
          type: "text",
          ignoreEvent: true,
          attrs: {
            x: guideX + 8 + boxW / 2,
            y: midY,
            text: diffText,
            align: "center",
            baseline: "middle",
          },
          styles: {
            color: lineColor,
            size: font,
            weight: "bold",
            backgroundColor: "transparent",
          },
        });
      }
    }

    return figures;
  },

  // 创建 Y 轴价格标签
  createYAxisFigures: ({ overlay, coordinates, bounding, yAxis, chart }) => {
    if (coordinates.length === 0) return [];

    const data = overlay.extendData as TPSLLineData;
    const { type } = data;
    // 使用 points[0].value 而不是 extendData.price，确保拖拽时实时更新
    const price = overlay.points[0]?.value ?? data.price;

    const isTakeProfit = type === "takeProfit";
    const isStopLoss = type === "stopLoss";
    const isLimit = type === "limit";

    // 获取当前最新价格
    const dataList = chart.getDataList();
    const currentPrice =
      dataList.length > 0 ? dataList[dataList.length - 1].close : 0;

    // TP 使用涨的颜色，SL 使用跌的颜色
    // 限价：价格 > 当前价格用跌的颜色（红），价格 < 当前价格用涨的颜色（绿）
    const lineColor = isTakeProfit
      ? PRICE_COLORS.up
      : isStopLoss
        ? PRICE_COLORS.down
        : isLimit
          ? price > currentPrice
            ? PRICE_COLORS.down
            : PRICE_COLORS.up
          : "#3b82f6";

    const isFromZero = yAxis?.isFromZero() ?? false;
    const y = coordinates[0].y;

    // 背景矩形
    const figures: any[] = [];
    const labelHeight = 20;
    const labelWidth = 60;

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
        color: lineColor,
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
        text: price.toFixed(2),
        align: textAlign,
        baseline: "middle",
      },
      styles: {
        color: "#ffffff",
        size: 10,
        family: "monospace",
        weight: "bold",
        backgroundColor: lineColor,
      },
      ignoreEvent: true,
    });

    return figures;
  },

  // 拖拽时更新价格（仅用于非临时线）
  performEventPressedMove: ({ points, performPoint, overlay }) => {
    points[0].value = performPoint.value;
    // 同时更新 extendData.price，确保标签显示正确
    if (overlay?.extendData) {
      (overlay.extendData as TPSLLineData).price = performPoint.value;
    }
    return true;
  },
};

export default tpslLine;
