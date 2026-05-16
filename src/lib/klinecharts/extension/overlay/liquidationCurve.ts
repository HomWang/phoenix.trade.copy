import type { OverlayTemplate } from "../../component/Overlay";
import { COLORS } from "@/constants/colors";

type CurvePoint = {
  price: number;
  depth: number;
};

interface LiquidationCurveData {
  centerPrice: number;
  upper: CurvePoint[];
  lower: CurvePoint[];
}

const hexToRgba = (hex: string, alpha: number) => {
  const value = hex.replace("#", "");
  if (value.length !== 6) return hex;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const lightenHexColor = (hex: string, amount: number) => {
  const value = hex.replace("#", "");
  if (value.length !== 6) return hex;
  const mix = (channel: number) =>
    Math.round(channel + (255 - channel) * Math.min(Math.max(amount, 0), 1));
  const r = mix(parseInt(value.slice(0, 2), 16));
  const g = mix(parseInt(value.slice(2, 4), 16));
  const b = mix(parseInt(value.slice(4, 6), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

const liquidationCurve: OverlayTemplate = {
  name: "liquidationCurve",
  needDefaultPointFigure: false,
  needDefaultXAxisFigure: false,
  needDefaultYAxisFigure: false,
  totalStep: 1,
  createPointFigures: () => [],
  createYAxisFigures: ({ bounding, yAxis, overlay }) => {
    const data = overlay.extendData as LiquidationCurveData | undefined;
    if (!data || !yAxis) return [];

    const toAxisY = (price: number) =>
      yAxis.convertToPixel(price) - bounding.top;
    const axisRight = bounding.width;
    const axisLeft = 0;
    const buildArea = (points: CurvePoint[], color: string) => {
      if (!points || points.length < 1) return null;

      const usableWidth = (axisRight - axisLeft) * 0.8;
      const mergedPoints: CurvePoint[] = [
        { price: data.centerPrice, depth: 0 },
        ...points,
      ];

      const maxDepthSide = Math.max(
        ...mergedPoints.map(item => Math.max(item.depth, 0)),
        0
      );
      if (maxDepthSide <= 0) return null;

      const denom = Math.log1p(maxDepthSide);

      const pathPoints = mergedPoints.map(item => ({
        // 贴住右侧Y轴，向左扩展；使用对数缩放避免极值导致曲线压扁
        x:
          axisRight -
          (Math.log1p(Math.max(item.depth, 0)) / (denom || 1)) * usableWidth,
        y: toAxisY(item.price),
      }));

      const polygon = [
        // 底边靠右侧
        { x: axisRight, y: pathPoints[0].y },
        ...pathPoints,
        { x: axisRight, y: pathPoints[pathPoints.length - 1].y },
      ];

      const lightLineColor = lightenHexColor(color, 0.22);
      const lightFillColor = hexToRgba(color, 0.16);

      return [
        {
          type: "polygon",
          attrs: {
            coordinates: polygon,
          },
          styles: {
            style: "fill",
            color: lightFillColor,
          },
        },
        {
          type: "line",
          attrs: {
            coordinates: pathPoints,
          },
          styles: {
            style: "solid",
            color: lightLineColor,
            size: 1,
          },
        },
      ];
    };

    const figures = [] as any[];
    const upperArea = buildArea(data.upper, COLORS.SELL);
    if (upperArea) figures.push(...upperArea);
    const lowerArea = buildArea(data.lower, COLORS.BUY);
    if (lowerArea) figures.push(...lowerArea);

    return figures;
  },
};

export default liquidationCurve;
