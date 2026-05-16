/**
 * 强平线和限价线覆盖物
 */

import { PRICE_COLORS } from "@/utils/colors";
import type { OverlayTemplate } from "../../component/Overlay";

export interface TradingLineData {
  type: "liquidation" | "limit"; // 强平线或限价线
  price: number;
  label?: string;
}

const tradingLine: OverlayTemplate<TradingLineData> = {
  name: "tradingLine",
  totalStep: 1,
  lock: true, // 不可拖动
  needDefaultPointFigure: false,
  needDefaultXAxisFigure: false,
  needDefaultYAxisFigure: true,
  modeSensitivity: 1,

  // 完全禁用事件处理
  performEventMoveForDrawing: () => false,
  performEventPressedMove: () => false,

  // 禁用点击选中
  onClick: () => false,

  // 禁用右键菜单
  onRightClick: () => false,

  // 禁用双击
  onDoubleClick: () => false,

  createPointFigures: ({ coordinates, bounding, overlay }) => {
    if (coordinates.length === 0) return [];

    const data = overlay.extendData as TradingLineData;
    const { type, label } = data;

    const y = coordinates[0].y;
    const isLiquidation = type === "liquidation";

    // 使用主题色
    const lineColor = PRICE_COLORS.primary;
    // 使用传入的标签文本，如果没有则使用默认值
    const labelText = label || (isLiquidation ? "Est. Liq. Price" : "Limit");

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
        color: PRICE_COLORS.primary,
        size: 1,
        dashedValue: [6, 3],
      },
    });

    // 2. 左侧标签背景（使用矩形实现边框和背景色）
    const labelX = 10;
    const fontSize = 10;
    const textWidth = labelText.length * fontSize * 0.6;
    const labelWidth = Math.max(textWidth + 16, 70);
    const labelHeight = 20;

    // 背景矩形
    figures.push({
      type: "rect",
      ignoreEvent: true,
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
      ignoreEvent: true,
      attrs: {
        x: labelX,
        y: y - labelHeight / 2,
        width: labelWidth,
        height: labelHeight,
      },
      styles: {
        style: "stroke",
        color: PRICE_COLORS.primary,
        borderSize: 1,
        borderColor: PRICE_COLORS.primary,
        size: 1,
        borderRadius: 2,
      },
    });

    // 文字
    figures.push({
      type: "text",
      ignoreEvent: true,
      attrs: {
        x: labelX + labelWidth / 2,
        y: y,
        text: labelText,
        align: "center",
        baseline: "middle",
      },
      styles: {
        color: PRICE_COLORS.primary,
        size: 10,
        weight: "bold",
        backgroundColor: PRICE_COLORS.primaryBg,
      },
    });

    return figures;
  },

  // 创建 Y 轴价格标签
  createYAxisFigures: ({ overlay, coordinates, bounding, yAxis }) => {
    if (coordinates.length === 0) return [];

    const data = overlay.extendData as TradingLineData;
    const { price } = data;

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
        color: PRICE_COLORS.primary,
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
        backgroundColor: PRICE_COLORS.primary,
      },
      ignoreEvent: true,
    });

    return figures;
  },
};

export default tradingLine;
