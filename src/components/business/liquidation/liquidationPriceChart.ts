import { COLORS } from "@/constants/colors";

type LiquidationPoint = { price: number; depth: number };

type LiquidationSide = {
  upper: LiquidationPoint[];
  lower: LiquidationPoint[];
};

type KeyRef = { current: string };

export const LIQUIDATION_PRICE_INDICATOR_ID = "liquidation_stack_background";
const LIQUIDATION_CURVE_POINTS = 40;
export const LIQUIDATION_STACK_MAX_WIDTH_RATIO = 0.85;
export const LIQUIDATION_STACK_MAX_WIDTH_PX = 160;
export const LIQUIDATION_BAR_MIN_WIDTH_PX = 2;
const LIQUIDATION_BAR_MIN_HEIGHT_PX = 1;
export const LIQUIDATION_BAR_WIDTH_GAMMA = 1.35;

export const sampleLiquidationPoints = (points: LiquidationPoint[]) => {
  if (points.length <= LIQUIDATION_CURVE_POINTS) return points;
  const step = Math.max(
    1,
    Math.floor(points.length / LIQUIDATION_CURVE_POINTS)
  );
  const result: LiquidationPoint[] = [];
  for (let i = 0; i < points.length; i += step) {
    result.push(points[i]);
  }
  const last = points[points.length - 1];
  if (result[result.length - 1] !== last) {
    result.push(last);
  }
  return result;
};

export const syncLiquidationPriceChart = ({
  chart,
  show,
  currentPrice,
  levels,
  latestTimestamp,
  renderKeyRef,
}: {
  chart: any;
  show: boolean;
  currentPrice: number;
  levels: LiquidationSide;
  latestTimestamp: number;
  renderKeyRef: KeyRef;
}) => {
  if (!show) {
    chart.overrideIndicator({
      id: LIQUIDATION_PRICE_INDICATOR_ID,
      paneId: "candle_pane",
      visible: false,
    } as any);
    renderKeyRef.current = "hidden";
    return;
  }

  if (levels.upper.length === 0 && levels.lower.length === 0) {
    chart.overrideIndicator({
      id: LIQUIDATION_PRICE_INDICATOR_ID,
      paneId: "candle_pane",
      visible: false,
    } as any);
    renderKeyRef.current = "empty";
    return;
  }

  const sampledUpper = sampleLiquidationPoints(levels.upper);
  const sampledLower = sampleLiquidationPoints(levels.lower);

  const renderKey = `${Math.round(currentPrice * 1000) / 1000}|${sampledUpper
    .map(item => `${item.price}:${item.depth}`)
    .join(",")}|${sampledLower
    .map(item => `${item.price}:${item.depth}`)
    .join(",")}|${latestTimestamp}|1`;

  const existed =
    chart.getIndicators({
      id: LIQUIDATION_PRICE_INDICATOR_ID,
      paneId: "candle_pane",
    }).length > 0;

  if (renderKeyRef.current === renderKey && existed) {
    return;
  }

  const payload = {
    name: "MA",
    id: LIQUIDATION_PRICE_INDICATOR_ID,
    shortName: "Liquidation",
    series: "price",
    zLevel: -999,
    visible: true,
    shouldOhlc: false,
    figures: [],
    calc: () => [],
    extendData: {
      centerPrice: currentPrice,
      upper: sampledUpper,
      lower: sampledLower,
    },
    draw: ({ ctx, bounding, yAxis, indicator }: any) => {
      const data = indicator?.extendData as
        | {
            centerPrice: number;
            upper: Array<{ price: number; depth: number }>;
            lower: Array<{ price: number; depth: number }>;
          }
        | undefined;
      if (!data || !yAxis) return true;

      const hexToRgba = (hex: string, alpha: number) => {
        const value = hex.replace("#", "");
        if (value.length !== 6) return hex;
        const r = parseInt(value.slice(0, 2), 16);
        const g = parseInt(value.slice(2, 4), 16);
        const b = parseInt(value.slice(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      };

      const applyAlpha = (color: string, alpha: number) => {
        const normalizedAlpha = Math.min(Math.max(alpha, 0), 1);

        if (color.startsWith("#")) {
          return hexToRgba(color, normalizedAlpha);
        }

        const rgbMatch = color.match(
          /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i
        );
        if (rgbMatch) {
          const r = Number(rgbMatch[1]);
          const g = Number(rgbMatch[2]);
          const b = Number(rgbMatch[3]);
          return `rgba(${r}, ${g}, ${b}, ${normalizedAlpha})`;
        }

        return color;
      };

      const lightenHexColor = (hex: string, amount: number) => {
        const value = hex.replace("#", "");
        if (value.length !== 6) return hex;
        const ratio = Math.min(Math.max(amount, 0), 1);
        const mix = (channel: number) =>
          Math.round(channel + (255 - channel) * ratio);
        const r = mix(parseInt(value.slice(0, 2), 16));
        const g = mix(parseInt(value.slice(2, 4), 16));
        const b = mix(parseInt(value.slice(4, 6), 16));
        return `rgb(${r}, ${g}, ${b})`;
      };

      const darkenHexColor = (hex: string, amount: number) => {
        const value = hex.replace("#", "");
        if (value.length !== 6) return hex;
        const ratio = Math.min(Math.max(amount, 0), 1);
        const mix = (channel: number) => Math.round(channel * (1 - ratio));
        const r = mix(parseInt(value.slice(0, 2), 16));
        const g = mix(parseInt(value.slice(2, 4), 16));
        const b = mix(parseInt(value.slice(4, 6), 16));
        return `rgb(${r}, ${g}, ${b})`;
      };

      const paneWidth = Number(
        bounding?.width ??
          Number(bounding?.right ?? 0) - Number(bounding?.left ?? 0)
      );
      const axisRight = Number.isFinite(paneWidth) ? Math.max(paneWidth, 0) : 0;
      const usableWidth = Math.min(
        Math.max(axisRight * LIQUIDATION_STACK_MAX_WIDTH_RATIO, 24),
        LIQUIDATION_STACK_MAX_WIDTH_PX
      );
      const toAxisY = (price: number) => yAxis.convertToPixel(price);

      const drawSide = (
        points: Array<{ price: number; depth: number }>,
        color: string,
        globalMaxDepth: number
      ) => {
        if (!points || points.length === 0) return;
        const sorted = [...points].sort((a, b) => a.price - b.price);
        if (globalMaxDepth <= 0) return;

        ctx.save();

        for (let i = 0; i < sorted.length; i += 1) {
          const item = sorted[i];
          const depth = Math.max(item.depth, 0);
          if (depth <= 0) continue;

          const prevY = i > 0 ? toAxisY(sorted[i - 1].price) : undefined;
          const curY = toAxisY(item.price);
          const nextY =
            i < sorted.length - 1 ? toAxisY(sorted[i + 1].price) : undefined;

          let top =
            prevY !== undefined
              ? (prevY + curY) / 2
              : curY - Math.abs((nextY ?? curY) - curY) / 2;
          let bottom =
            nextY !== undefined
              ? (curY + nextY) / 2
              : curY + Math.abs(curY - (prevY ?? curY)) / 2;

          if (bottom < top) {
            const t = top;
            top = bottom;
            bottom = t;
          }

          let barHeight = bottom - top;
          if (barHeight < LIQUIDATION_BAR_MIN_HEIGHT_PX) {
            const mid = (top + bottom) / 2;
            top = mid - LIQUIDATION_BAR_MIN_HEIGHT_PX / 2;
            barHeight = LIQUIDATION_BAR_MIN_HEIGHT_PX;
          }

          const ratio = Math.min(depth / globalMaxDepth, 1);
          const widthRatio = Math.pow(ratio, LIQUIDATION_BAR_WIDTH_GAMMA);
          const barWidth = Math.max(
            LIQUIDATION_BAR_MIN_WIDTH_PX,
            widthRatio * usableWidth
          );

          const x = axisRight - barWidth;
          const gradient = ctx.createLinearGradient(x, 0, axisRight, 0);
          const lightColor = lightenHexColor(color, 0.85);
          const darkColor = darkenHexColor(color, 0.1 + ratio * 0.2);

          // 左侧更浅更透明，右侧更深但仍保留透底
          const leftAlpha = 0.12 + ratio * 0.06;
          const rightAlpha = 0.4 + ratio * 0.18;

          gradient.addColorStop(0, applyAlpha(lightColor, leftAlpha));
          gradient.addColorStop(1, applyAlpha(darkColor, rightAlpha));

          ctx.fillStyle = gradient;
          ctx.fillRect(x, top, barWidth, barHeight);
        }

        ctx.restore();
      };

      const globalMaxDepth = Math.max(
        ...data.upper.map(item => Math.max(item.depth, 0)),
        ...data.lower.map(item => Math.max(item.depth, 0)),
        0
      );

      drawSide(data.upper, COLORS.SELL, globalMaxDepth);
      drawSide(data.lower, COLORS.BUY, globalMaxDepth);
      return true;
    },
  };

  if (existed) {
    chart.overrideIndicator(payload as any);
  } else {
    chart.createIndicator(payload as any, true, { id: "candle_pane" });
  }

  renderKeyRef.current = renderKey;
};
