import { useEffect, useRef, useState, useMemo } from "react";
import type { ReactNode } from "react";
import {
  Checkbox,
  Popover,
  Modal,
  InputNumber,
  Select,
  ColorPicker,
} from "antd";
import {
  SettingOutlined,
  BarChartOutlined,
  DoubleRightOutlined,
  LeftOutlined,
  RightOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useAtom } from "jotai";
import createLeverageAtom from "@/stores/leverageAtom";
import type { ExchangeType } from "@/stores/settings";
import type { KLineData } from "@/lib/klinecharts/common/Data";
import type { CandleType } from "@/lib/klinecharts";
import { init, dispose } from "@/lib/klinecharts";
import { getTradingData } from "@/services/futures";
import { MAX_DECIMALS } from "@/config/hyperliquid";
import { PRICE_COLORS, getCompareColor } from "@/utils/colors";
import { formatAmount, formatPrice } from "@/utils/format";
import type { Trade } from "@/types/hyperliquid";
import type { OrderBookLevel } from "@/types/hyperliquid";
import { COLORS } from "@/constants/colors";
import { useTradingLines, type Position } from "./hooks/useTradingLines";
import KLineDrawingToolbar from "./KLineDrawingToolbar";
import IndicatorSettingsModal from "./IndicatorSettingsModal";
import TextAnnotationToolbar from "./TextAnnotationToolbar";
import OverlayEditToolbar from "./OverlayEditToolbar";
import {
  LIQUIDATION_BAR_MIN_WIDTH_PX,
  LIQUIDATION_BAR_WIDTH_GAMMA,
  LIQUIDATION_STACK_MAX_WIDTH_PX,
  LIQUIDATION_STACK_MAX_WIDTH_RATIO,
  sampleLiquidationPoints,
  syncLiquidationPriceChart,
} from "./liquidation/liquidationPriceChart";
import {
  cleanupLegacyLiquidationOverlay,
  syncLiquidationDepthChart,
} from "./liquidation/liquidationDepthChart";

type KLineChartProps = {
  symbol: string;
  szDecimals: number;
  wsRef?: React.MutableRefObject<WebSocket | null>;
  exchange?: ExchangeType;
  leverage?: number;
  onSubscribeBarCallback?: (
    callback: ((data: KLineData) => void) | null,
    interval?: string
  ) => void;
  position?: Position | null;
  currentPrice?: number;
  onTPSLChange?: (
    type: "takeProfit" | "stopLoss",
    newPrice: number
  ) => Promise<boolean>;
  onLimitPriceChange?: (newPrice: number) => void;
  onClosePosition?: () => void;
  onReversePosition?: () => void;
  trades?: Trade[];
  orderBook?: {
    bids: OrderBookLevel[];
    asks: OrderBookLevel[];
  };
  limitOrders?: number[];
  liquidationData?: Record<string, number>;
};

const timeIntervals = [
  { label: "1m", value: "1m", minutes: 1 },
  { label: "3m", value: "3m", minutes: 3 },
  { label: "5m", value: "5m", minutes: 5 },
  { label: "15m", value: "15m", minutes: 15 },
  { label: "30m", value: "30m", minutes: 30 },
  { label: "1H", value: "1h", minutes: 60 },
  { label: "2H", value: "2h", minutes: 120 },
  { label: "4H", value: "4h", minutes: 240 },
  { label: "8H", value: "8h", minutes: 480 },
  { label: "12H", value: "12h", minutes: 720 },
  { label: "1D", value: "1d", minutes: 1440 },
  { label: "3D", value: "3d", minutes: 4320 },
  { label: "1W", value: "1w", minutes: 10080 },
  { label: "1M", value: "1M", minutes: 43200 },
];

type IndicatorOption = {
  key: string;
  label: string;
  indicator: string;
  calcParams?: number[];
};

const INDICATOR_COLOR_POOL = [
  "#F6465D",
  "#0ECB81",
  "#F0B90B",
  "#3B82F6",
  "#9C27B0",
  "#FF6D00",
  "#22C55E",
  "#E11D48",
];

const MAX_INDICATORS = 6;
const MAX_INDICATOR_PARAMS = 6;

const buildDefaultParams = (base?: number[]) => {
  if (!base || base.length === 0) return [];
  if (base.length >= MAX_INDICATOR_PARAMS) {
    return base.slice(0, MAX_INDICATOR_PARAMS);
  }
  const isMaLike =
    base.length === 3 && base[0] === 5 && base[1] === 10 && base[2] === 20;
  const result = [...base];
  if (isMaLike) {
    const more = [30, 60, 120];
    more.forEach(v => {
      if (result.length < MAX_INDICATOR_PARAMS) result.push(v);
    });
    return result;
  }
  while (result.length < MAX_INDICATOR_PARAMS) {
    const last = result[result.length - 1] || 1;
    result.push(last * 2);
  }
  return result;
};

const getDefaultEnabled = (indicatorKey: string, paramsLen: number) => {
  if (paramsLen <= 0) return [true];
  if (indicatorKey === "VOLUME") {
    if (paramsLen < 3) {
      return Array.from({ length: paramsLen }, (_, i) => i === 0);
    }
    return Array.from({ length: paramsLen }, (_, i) => i === 2);
  }
  return Array.from({ length: paramsLen }, (_, i) => i < 3);
};

const resolveEnabled = (
  indicatorKey: string,
  paramsLen: number,
  enabled?: boolean[]
) => {
  const fallback = getDefaultEnabled(indicatorKey, paramsLen);
  if (!enabled || enabled.length === 0) return fallback;
  return Array.from({ length: paramsLen }, (_, i) => enabled[i] ?? fallback[i]);
};

type CandleStyleOption = {
  key: string;
  labelKey: string;
  candleType: CandleType;
  icon: ReactNode;
};

const klineIconClass = "h-4 w-4";
const CANDLE_ICON = (
  <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
    <path d="M4 2v12M12 2v12" stroke="currentColor" strokeWidth="1" />
    <rect x="3" y="5" width="2" height="5" fill="currentColor" rx="0.5" />
    <rect x="11" y="4" width="2" height="7" fill="currentColor" rx="0.5" />
  </svg>
);

const BAR_ICON = (
  <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
    <path d="M4 2v12M12 2v12" stroke="currentColor" strokeWidth="1" />
    <path
      d="M2.5 6h1.5M10.5 9H12"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path
      d="M4 6h2.2M12 9h1.5"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

const LINE_ICON = (
  <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
    <path d="M2 11L6 7l3 2 5-5" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

const AREA_ICON = (
  <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
    <path d="M2 11L6 7l3 2 5-5" stroke="currentColor" strokeWidth="1.1" />
    <path d="M2 11L6 7l3 2 5-5V13H2V11Z" fill="currentColor" opacity="0.25" />
  </svg>
);

const KLINE_STYLE_ICONS: Record<string, ReactNode> = {
  Candles: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M5 2v12" stroke="currentColor" strokeWidth="1.2" />
      <rect x="3.5" y="5" width="3" height="6" stroke="currentColor" />
      <path d="M11 3v10" stroke="currentColor" strokeWidth="1.2" />
      <rect x="9.5" y="6" width="3" height="4" stroke="currentColor" />
    </svg>
  ),
  Bars: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M4 3v10" stroke="currentColor" strokeWidth="1.2" />
      <path d="M4 6h3" stroke="currentColor" strokeWidth="1.2" />
      <path d="M4 9H1" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10 2v12" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10 5h3" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10 10H7" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ),
  Line: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path
        d="M2 11L6 7l3 2 5-5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Area: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M2 11L6 7l3 2 5-5v6H2Z" fill="currentColor" fillOpacity="0.25" />
      <path
        d="M2 11L6 7l3 2 5-5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  ),
  HeikinAshi: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M5 3v10" stroke="currentColor" strokeWidth="1.2" />
      <rect x="3.5" y="4" width="3" height="8" fill="currentColor" />
      <path d="M11 4v8" stroke="currentColor" strokeWidth="1.2" />
      <rect x="9.5" y="5" width="3" height="6" fill="currentColor" />
    </svg>
  ),
  HollowCandles: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M5 3v10" stroke="currentColor" strokeWidth="1.2" />
      <rect x="3.5" y="4" width="3" height="8" stroke="currentColor" />
      <path d="M11 4v8" stroke="currentColor" strokeWidth="1.2" />
      <rect x="9.5" y="5" width="3" height="6" stroke="currentColor" />
    </svg>
  ),
  Baseline: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M2 11h12" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2 9l4-3 3 2 5-5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ),
  HighLow: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M4 3v10" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 2v12" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  ),
  Columns: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <rect x="2" y="9" width="3" height="5" fill="currentColor" />
      <rect x="7" y="6" width="3" height="8" fill="currentColor" />
      <rect x="12" y="3" width="2" height="11" fill="currentColor" />
    </svg>
  ),
  LineWithMarkers: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M2 11L6 7l3 2 5-5" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="2" cy="11" r="1" fill="currentColor" />
      <circle cx="6" cy="7" r="1" fill="currentColor" />
      <circle cx="9" cy="9" r="1" fill="currentColor" />
      <circle cx="14" cy="4" r="1" fill="currentColor" />
    </svg>
  ),
  StepLine: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path
        d="M2 11h4v-3h4v-4h4"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  ),
  HLCArea: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M2 11L6 8l3 2 5-6v7H2Z" fill="currentColor" fillOpacity="0.2" />
      <path d="M2 11L6 8l3 2 5-6" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ),
  Renko: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <rect x="2" y="9" width="5" height="5" stroke="currentColor" />
      <rect x="7" y="4" width="5" height="5" stroke="currentColor" />
    </svg>
  ),
  Kagi: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path
        d="M4 12V4h6v6h-4v-3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  ),
  PointFigure: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M3 4l3 3m0-3l-3 3" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="11" cy="10" r="2" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ),
  LineBreak: (
    <svg viewBox="0 0 16 16" className={klineIconClass} fill="none">
      <path d="M2 11h4V7h4V3h4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ),
};

const CANDLE_STYLE_OPTIONS: CandleStyleOption[] = [
  {
    key: "Candles",
    labelKey: "kline.chart.candleStyles.candles",
    candleType: "candle_solid",
    icon: KLINE_STYLE_ICONS.Candles,
  },
  {
    key: "Bars",
    labelKey: "kline.chart.candleStyles.bars",
    candleType: "ohlc",
    icon: KLINE_STYLE_ICONS.Bars,
  },
  {
    key: "Line",
    labelKey: "kline.chart.candleStyles.line",
    candleType: "area",
    icon: KLINE_STYLE_ICONS.Line,
  },
  {
    key: "Area",
    labelKey: "kline.chart.candleStyles.area",
    candleType: "area",
    icon: KLINE_STYLE_ICONS.Area,
  },
  {
    key: "HeikinAshi",
    labelKey: "kline.chart.candleStyles.heikinAshi",
    candleType: "candle_solid",
    icon: KLINE_STYLE_ICONS.HeikinAshi,
  },
  {
    key: "HollowCandles",
    labelKey: "kline.chart.candleStyles.hollowCandles",
    candleType: "candle_stroke",
    icon: KLINE_STYLE_ICONS.HollowCandles,
  },
  {
    key: "Baseline",
    labelKey: "kline.chart.candleStyles.baseline",
    candleType: "area",
    icon: KLINE_STYLE_ICONS.Baseline,
  },
  {
    key: "HighLow",
    labelKey: "kline.chart.candleStyles.highLow",
    candleType: "ohlc",
    icon: KLINE_STYLE_ICONS.HighLow,
  },
  {
    key: "Columns",
    labelKey: "kline.chart.candleStyles.columns",
    candleType: "candle_solid",
    icon: KLINE_STYLE_ICONS.Columns,
  },
  {
    key: "LineWithMarkers",
    labelKey: "kline.chart.candleStyles.lineWithMarkers",
    candleType: "area",
    icon: KLINE_STYLE_ICONS.LineWithMarkers,
  },
  {
    key: "StepLine",
    labelKey: "kline.chart.candleStyles.stepLine",
    candleType: "area",
    icon: KLINE_STYLE_ICONS.StepLine,
  },
  {
    key: "HLCArea",
    labelKey: "kline.chart.candleStyles.hlcArea",
    candleType: "area",
    icon: KLINE_STYLE_ICONS.HLCArea,
  },
  {
    key: "Renko",
    labelKey: "kline.chart.candleStyles.renko",
    candleType: "candle_solid",
    icon: KLINE_STYLE_ICONS.Renko,
  },
  {
    key: "Kagi",
    labelKey: "kline.chart.candleStyles.kagi",
    candleType: "candle_solid",
    icon: KLINE_STYLE_ICONS.Kagi,
  },
  {
    key: "PointFigure",
    labelKey: "kline.chart.candleStyles.pointFigure",
    candleType: "candle_solid",
    icon: KLINE_STYLE_ICONS.PointFigure,
  },
  {
    key: "LineBreak",
    labelKey: "kline.chart.candleStyles.lineBreak",
    candleType: "candle_solid",
    icon: KLINE_STYLE_ICONS.LineBreak,
  },
];

const MAIN_INDICATOR_OPTIONS: IndicatorOption[] = [
  { key: "VOLUME", label: "VOLUME", indicator: "VOL", calcParams: [5, 10, 20] },
  { key: "MA", label: "MA", indicator: "MA", calcParams: [5, 10, 20] },
  { key: "EMA", label: "EMA", indicator: "EMA", calcParams: [5, 10, 20] },
  { key: "WMA", label: "WMA", indicator: "SMA", calcParams: [5, 10, 20] },
  { key: "AVL", label: "AVL", indicator: "AVP" },
  { key: "BOLL", label: "BOLL", indicator: "BOLL" },
  { key: "SAR", label: "SAR", indicator: "SAR" },
  { key: "Supertrend", label: "Supertrend", indicator: "SAR" },
  { key: "VWAP", label: "VWAP", indicator: "AVP" },
];

const SUB_INDICATOR_OPTIONS: IndicatorOption[] = [
  { key: "VOLUME", label: "VOLUME", indicator: "VOL", calcParams: [5, 10, 20] },
  { key: "MACD", label: "MACD", indicator: "MACD" },
  { key: "KDJ", label: "KDJ", indicator: "KDJ" },
  { key: "SKDJ", label: "SKDJ", indicator: "KDJ" },
  { key: "StochRSI", label: "StochRSI", indicator: "RSI" },
  { key: "RSI", label: "RSI", indicator: "RSI" },
  { key: "DMI", label: "DMI", indicator: "DMI" },
  { key: "OBV", label: "OBV", indicator: "OBV" },
  { key: "BOLL", label: "BOLL", indicator: "BOLL" },
  { key: "SAR", label: "SAR", indicator: "SAR" },
  { key: "DMA", label: "DMA", indicator: "DMA" },
  { key: "TRIX", label: "TRIX", indicator: "TRIX" },
  { key: "BRAR", label: "BRAR", indicator: "BRAR" },
  { key: "VR", label: "VR", indicator: "VR" },
  { key: "EMV", label: "EMV", indicator: "EMV" },
  { key: "WR", label: "WR", indicator: "WR" },
  { key: "ROC", label: "ROC", indicator: "ROC" },
  { key: "MTM", label: "MTM", indicator: "MTM" },
  { key: "PSY", label: "PSY", indicator: "PSY" },
  { key: "CCI", label: "CCI", indicator: "CCI" },
];

const applyLineLike = (
  data: KLineData[],
  getValue: (d: KLineData) => number
) => {
  return data.map(d => {
    const v = getValue(d);
    return {
      ...d,
      open: v,
      high: v,
      low: v,
      close: v,
    };
  });
};

const calcATR = (data: KLineData[], period = 14) => {
  if (data.length < 2) return 0;
  let trs: number[] = [];
  for (let i = 1; i < data.length; i++) {
    const prev = data[i - 1].close;
    const cur = data[i];
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev),
      Math.abs(cur.low - prev)
    );
    trs.push(tr);
  }
  const slice = trs.slice(-period);
  const sum = slice.reduce((a, b) => a + b, 0);
  return slice.length ? sum / slice.length : 0;
};

const toHeikinAshi = (data: KLineData[]) => {
  if (data.length === 0) return [];
  const result: KLineData[] = [];
  let prevOpen = (data[0].open + data[0].close) / 2;
  let prevClose =
    (data[0].open + data[0].high + data[0].low + data[0].close) / 4;

  data.forEach((d, i) => {
    const haClose = (d.open + d.high + d.low + d.close) / 4;
    const haOpen = i === 0 ? prevOpen : (prevOpen + prevClose) / 2;
    const haHigh = Math.max(d.high, haOpen, haClose);
    const haLow = Math.min(d.low, haOpen, haClose);
    result.push({
      ...d,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
    });
    prevOpen = haOpen;
    prevClose = haClose;
  });

  return result;
};

const toRenko = (data: KLineData[]) => {
  if (data.length === 0) return [];
  const boxSize = Math.max(calcATR(data), data[data.length - 1].close * 0.002);
  if (!boxSize) return data;
  const result: KLineData[] = [];
  let lastClose = data[0].close;

  data.forEach(d => {
    let diff = d.close - lastClose;
    while (diff >= boxSize) {
      const open = lastClose;
      const close = lastClose + boxSize;
      result.push({
        ...d,
        open,
        close,
        high: Math.max(open, close),
        low: Math.min(open, close),
      });
      lastClose = close;
      diff = d.close - lastClose;
    }
    while (diff <= -boxSize) {
      const open = lastClose;
      const close = lastClose - boxSize;
      result.push({
        ...d,
        open,
        close,
        high: Math.max(open, close),
        low: Math.min(open, close),
      });
      lastClose = close;
      diff = d.close - lastClose;
    }
  });

  return result.length ? result : data;
};

const toLineBreak = (data: KLineData[], breakCount = 3) => {
  if (data.length === 0) return [];
  const result: KLineData[] = [];
  const closes: number[] = [];

  data.forEach(d => {
    if (closes.length === 0) {
      closes.push(d.close);
      result.push({ ...d, open: d.open, close: d.close });
      return;
    }
    const recent = closes.slice(-breakCount);
    const max = Math.max(...recent);
    const min = Math.min(...recent);
    if (d.close > max || d.close < min) {
      const open = closes[closes.length - 1];
      const close = d.close;
      result.push({
        ...d,
        open,
        close,
        high: Math.max(open, close),
        low: Math.min(open, close),
      });
      closes.push(close);
    }
  });

  return result.length ? result : data;
};

const toKagi = (data: KLineData[]) => {
  if (data.length === 0) return [];
  const reversal = Math.max(calcATR(data), data[data.length - 1].close * 0.01);
  if (!reversal) return data;
  const result: KLineData[] = [];
  let direction: "up" | "down" | null = null;
  let last = data[0].close;

  data.forEach(d => {
    const price = d.close;
    if (!direction) {
      direction = price >= last ? "up" : "down";
    }

    if (direction === "up") {
      if (price >= last) {
        result.push({ ...d, open: last, close: price, high: price, low: last });
        last = price;
      } else if (price <= last - reversal) {
        direction = "down";
        result.push({ ...d, open: last, close: price, high: last, low: price });
        last = price;
      }
    } else {
      if (price <= last) {
        result.push({ ...d, open: last, close: price, high: last, low: price });
        last = price;
      } else if (price >= last + reversal) {
        direction = "up";
        result.push({ ...d, open: last, close: price, high: price, low: last });
        last = price;
      }
    }
  });

  return result.length ? result : data;
};

const toPointFigure = (data: KLineData[]) => {
  if (data.length === 0) return [];
  const boxSize = Math.max(calcATR(data), data[data.length - 1].close * 0.002);
  const reversal = 3;
  if (!boxSize) return data;
  const result: KLineData[] = [];
  let direction: "up" | "down" | null = null;
  let last = data[0].close;

  data.forEach(d => {
    const price = d.close;
    if (!direction) {
      direction = price >= last ? "up" : "down";
    }
    if (direction === "up") {
      while (price >= last + boxSize) {
        const open = last;
        const close = last + boxSize;
        result.push({ ...d, open, close, high: close, low: open });
        last = close;
      }
      if (price <= last - boxSize * reversal) {
        direction = "down";
      }
    } else {
      while (price <= last - boxSize) {
        const open = last;
        const close = last - boxSize;
        result.push({ ...d, open, close, high: open, low: close });
        last = close;
      }
      if (price >= last + boxSize * reversal) {
        direction = "up";
      }
    }
  });

  return result.length ? result : data;
};

const transformKlineData = (data: KLineData[], styleKey: string) => {
  switch (styleKey) {
    case "HeikinAshi":
      return toHeikinAshi(data);
    case "Renko":
      return toRenko(data);
    case "Kagi":
      return toKagi(data);
    case "LineBreak":
      return toLineBreak(data);
    case "PointFigure":
      return toPointFigure(data);
    case "Line":
    case "LineWithMarkers":
    case "Baseline":
      return applyLineLike(data, d => d.close);
    case "HLCArea":
      return applyLineLike(data, d => (d.high + d.low + d.close) / 3);
    case "StepLine": {
      let prev = data[0]?.close ?? 0;
      return applyLineLike(data, d => {
        const val = prev;
        if (d.close !== prev) prev = d.close;
        return val;
      });
    }
    case "HighLow":
      return data.map(d => ({
        ...d,
        open: d.high,
        close: d.low,
        high: d.high,
        low: d.low,
      }));
    case "Columns":
      return data.map(d => ({
        ...d,
        open: d.low,
        close: d.high,
        high: d.high,
        low: d.low,
      }));
    default:
      return data;
  }
};

export default function KLineChart({
  symbol,
  szDecimals,
  wsRef,
  exchange = "hyperliquid",
  leverage: externalLeverage = 1,
  onSubscribeBarCallback,
  position = null,
  currentPrice = 0,
  onTPSLChange,
  onLimitPriceChange,
  onClosePosition,
  onReversePosition,
  trades = [],
  orderBook = { bids: [], asks: [] },
  limitOrders = [], // 接收限价单数组
  liquidationData,
}: KLineChartProps) {
  const { t, i18n } = useTranslation();
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const klineDataRef = useRef<KLineData[]>([]);
  const rawKlineDataRef = useRef<KLineData[]>([]);
  const volumePaneIdRef = useRef("vol_pane");
  const subscribeBarCallbackRef = useRef<((data: KLineData) => void) | null>(
    null
  );
  const currentSubscriptionRef = useRef<string | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null); // 用于 Hyperliquid wsManager 订阅管理
  const tradeTagsRenderKeyRef = useRef("");
  const liquidationPriceRenderKeyRef = useRef("");
  const liquidationDepthRenderKeyRef = useRef("");

  // 从 localStorage 读取配置，如果不存在则使用默认值
  const getStorageKey = (key: string) => `kline_${symbol}_${key}`;
  const getIntervalStorageKey = () => "kline_interval";

  const [currentInterval, setCurrentInterval] = useState(() => {
    return localStorage.getItem(getIntervalStorageKey()) || "15m";
  });

  const [candleStyleKey, setCandleStyleKey] = useState(() => {
    return localStorage.getItem(getStorageKey("candleType")) || "Candles";
  });

  const selectedCandleStyle = useMemo(() => {
    return CANDLE_STYLE_OPTIONS.find(item => item.key === candleStyleKey);
  }, [candleStyleKey]);

  const candleStyleKeyRef = useRef(candleStyleKey);
  useEffect(() => {
    candleStyleKeyRef.current = candleStyleKey;
  }, [candleStyleKey]);

  const candleType = useMemo<CandleType>(() => {
    return selectedCandleStyle?.candleType || "candle_solid";
  }, [selectedCandleStyle]);

  const readIndicatorKeys = (key: string, fallback: string[]) => {
    const stored = localStorage.getItem(getStorageKey(key));
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [stored];
      }
    }
    const legacyKey = key.replace("Indicators", "Indicator");
    const legacy = localStorage.getItem(getStorageKey(legacyKey));
    return legacy ? [legacy] : fallback;
  };

  const [mainIndicatorKeys, setMainIndicatorKeys] = useState<string[]>(() => {
    return readIndicatorKeys("mainIndicators", ["MA"]);
  });

  const [subIndicatorKeys, setSubIndicatorKeys] = useState<string[]>(() => {
    return readIndicatorKeys("subIndicators", ["VOLUME"]);
  });

  const [indicatorColors, setIndicatorColors] = useState<
    Record<string, string>
  >(() => {
    const stored = localStorage.getItem(getStorageKey("indicatorColors"));
    if (!stored) return {};
    try {
      const parsed = JSON.parse(stored);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });

  const [indicatorConfigs, setIndicatorConfigs] = useState<
    Record<
      string,
      {
        calcParams?: number[];
        enabled?: boolean[];
        colors?: string[];
        widths?: number[];
      }
    >
  >(() => {
    const stored = localStorage.getItem(getStorageKey("indicatorConfigs"));
    if (!stored) return {};
    try {
      const parsed = JSON.parse(stored);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });

  const [indicatorModalOpen, setIndicatorModalOpen] = useState(false);
  const [candleStylePopoverOpen, setCandleStylePopoverOpen] = useState(false);
  const [indicatorTabKey, setIndicatorTabKey] = useState("main");
  const [isMobile, setIsMobile] = useState(false);
  const [activeMainIndicatorKey, setActiveMainIndicatorKey] = useState(() => {
    return MAIN_INDICATOR_OPTIONS[0]?.key || "";
  });
  const [activeSubIndicatorKey, setActiveSubIndicatorKey] = useState(() => {
    return SUB_INDICATOR_OPTIONS[0]?.key || "";
  });

  const getIndicatorColor = (
    key: string,
    lineIndex: number,
    seedIndex: number
  ) => {
    const cfg = indicatorConfigs[key];
    if (cfg?.colors?.[lineIndex]) return cfg.colors[lineIndex];
    const baseColor =
      indicatorColors[key] ||
      INDICATOR_COLOR_POOL[seedIndex % INDICATOR_COLOR_POOL.length];
    return baseColor;
  };

  const getIndicatorLineWidth = (key: string, lineIndex: number) => {
    const cfg = indicatorConfigs[key];
    if (cfg?.widths?.[lineIndex]) return cfg.widths[lineIndex];
    return 1;
  };

  useEffect(() => {
    if (
      activeMainIndicatorKey &&
      MAIN_INDICATOR_OPTIONS.some(item => item.key === activeMainIndicatorKey)
    )
      return;
    setActiveMainIndicatorKey(MAIN_INDICATOR_OPTIONS[0]?.key || "");
  }, [activeMainIndicatorKey]);

  useEffect(() => {
    if (
      activeSubIndicatorKey &&
      SUB_INDICATOR_OPTIONS.some(item => item.key === activeSubIndicatorKey)
    )
      return;
    setActiveSubIndicatorKey(SUB_INDICATOR_OPTIONS[0]?.key || "");
  }, [activeSubIndicatorKey]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const handleChange = () => setIsMobile(media.matches);
    handleChange();
    if (media.addEventListener) {
      media.addEventListener("change", handleChange);
    } else {
      media.addListener(handleChange);
    }
    return () => {
      if (media.removeEventListener) {
        media.removeEventListener("change", handleChange);
      } else {
        media.removeListener(handleChange);
      }
    };
  }, []);

  const buildIndicatorPayload = (
    key: string,
    option: IndicatorOption,
    index: number
  ) => {
    const cfg = indicatorConfigs[key];
    const params = cfg?.calcParams ?? buildDefaultParams(option.calcParams);
    if (params.length > 0) {
      const enabled = resolveEnabled(key, params.length, cfg?.enabled);
      const activeIndices = params
        .map((_, lineIndex) => lineIndex)
        .filter(lineIndex => enabled[lineIndex] !== false);
      if (activeIndices.length === 0) return null;
      const activeParams = activeIndices.map(lineIndex => params[lineIndex]);
      return {
        name: option.indicator,
        calcParams: activeParams,
        styles: {
          lines: activeIndices.map(lineIndex => ({
            color: getIndicatorColor(key, lineIndex, index),
            show: true,
            size: getIndicatorLineWidth(key, lineIndex),
          })),
        },
      };
    }

    return {
      name: option.indicator,
      styles: {
        lines: [
          {
            color: getIndicatorColor(key, 0, index),
            show: true,
            size: getIndicatorLineWidth(key, 0),
          },
        ],
      },
    };
  };

  const renderIndicatorTab = (
    options: IndicatorOption[],
    selectedKeys: string[],
    setSelectedKeys: React.Dispatch<React.SetStateAction<string[]>>,
    activeKey: string,
    setActiveKey: React.Dispatch<React.SetStateAction<string>>,
    counterLabel: string
  ) => {
    const activeOption =
      options.find(item => item.key === activeKey) || options[0];
    if (!activeOption) return null;
    const activeIndex = Math.max(
      0,
      options.findIndex(item => item.key === activeOption.key)
    );
    const cfg = indicatorConfigs[activeOption.key];
    const defaultParams = buildDefaultParams(activeOption.calcParams);
    const params = cfg?.calcParams ?? defaultParams;
    const hasParams = params.length > 0;
    const enabled = resolveEnabled(
      activeOption.key,
      params.length,
      cfg?.enabled
    );
    const colors = hasParams
      ? params.map((_, lineIndex) =>
          getIndicatorColor(activeOption.key, lineIndex, activeIndex)
        )
      : [getIndicatorColor(activeOption.key, 0, activeIndex)];
    const widths = hasParams
      ? params.map((_, lineIndex) =>
          getIndicatorLineWidth(activeOption.key, lineIndex)
        )
      : [getIndicatorLineWidth(activeOption.key, 0)];
    const rows = hasParams
      ? params.map((param, lineIndex) => ({
          name: `${activeOption.label}${lineIndex + 1}`,
          param,
          lineIndex,
        }))
      : [
          {
            name: activeOption.label,
            param: null,
            lineIndex: 0,
          },
        ];
    const isSelected = selectedKeys.includes(activeOption.key);

    return (
      <div
        className={`mt-4 flex ${isMobile ? "flex-col gap-3 overflow-x-hidden" : "gap-4"}`}
      >
        <div
          className={`border-border-primary bg-bg-secondary/30 overflow-x-hidden overflow-y-auto rounded border p-2 ${
            isMobile ? "max-h-60 min-h-40 w-full" : "h-[420px] w-48"
          }`}
        >
          <div className="mb-2 text-xs text-gray-400">{counterLabel}</div>
          <div className="flex flex-col gap-1">
            {options.map((item, idx) => {
              const checked = selectedKeys.includes(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`flex items-center justify-between rounded px-2 py-2 text-left text-xs transition ${
                    activeOption.key === item.key
                      ? "bg-bg-secondary text-white"
                      : "hover:bg-bg-secondary/60 text-gray-300"
                  }`}
                  onClick={() => setActiveKey(item.key)}
                >
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={checked}
                      onClick={e => e.stopPropagation()}
                      onChange={e => {
                        if (e.target.checked) {
                          setSelectedKeys(prev =>
                            prev.includes(item.key)
                              ? prev
                              : prev.length >= MAX_INDICATORS
                                ? [...prev.slice(1), item.key]
                                : [...prev, item.key]
                          );
                          const defaultParams = buildDefaultParams(
                            item.calcParams
                          );
                          const baseParams =
                            indicatorConfigs[item.key]?.calcParams ??
                            defaultParams;
                          const baseEnabled = getDefaultEnabled(
                            item.key,
                            baseParams.length
                          );
                          const baseColors = baseParams.length
                            ? baseParams.map((_, lineIndex) =>
                                getIndicatorColor(item.key, lineIndex, idx)
                              )
                            : [getIndicatorColor(item.key, 0, idx)];
                          const baseWidths = baseParams.length
                            ? baseParams.map(() => 1)
                            : [1];
                          setIndicatorConfigs(prev => ({
                            ...prev,
                            [item.key]: {
                              ...prev[item.key],
                              calcParams:
                                baseParams.length > 0
                                  ? baseParams
                                  : prev[item.key]?.calcParams,
                              enabled: baseEnabled,
                              widths: baseWidths,
                              colors: baseColors,
                            },
                          }));
                          if (!indicatorColors[item.key]) {
                            setIndicatorColors(prev => ({
                              ...prev,
                              [item.key]: baseColors[0],
                            }));
                          }
                        } else {
                          setSelectedKeys(prev =>
                            prev.filter(k => k !== item.key)
                          );
                        }
                      }}
                    />
                    <span>{item.label}</span>
                  </div>
                  <RightOutlined className="text-fs12 text-gray-500" />
                </button>
              );
            })}
          </div>
        </div>
        <div
          className={`border-border-primary min-w-0 flex-1 overflow-x-hidden rounded border ${
            isMobile ? "h-60 overflow-y-auto p-2" : "p-3"
          }`}
        >
          <div className="mb-3 text-sm text-gray-200">{activeOption.label}</div>
          {!isMobile && (
            <div className="grid grid-cols-[1fr_80px_64px_70px] items-center gap-2 text-xs text-gray-500">
              <span>{t("kline.chart.formulaName")}</span>
              <span>{t("kline.chart.formulaValue")}</span>
              <span>{t("kline.chart.lineWidth")}</span>
              <span>{t("kline.chart.color")}</span>
            </div>
          )}
          <div
            className={`mt-2 space-y-2 overflow-y-auto pr-1 ${
              isMobile ? "max-h-44" : "max-h-80"
            } ${isSelected ? "" : "opacity-50"}`}
          >
            {rows.map(row => (
              <div
                key={`${activeOption.key}_${row.lineIndex}`}
                className={
                  isMobile
                    ? "flex w-full flex-col gap-2"
                    : "grid grid-cols-[1fr_80px_64px_70px] items-center gap-2"
                }
              >
                <Checkbox
                  checked={enabled[row.lineIndex] !== false}
                  disabled={!isSelected}
                  onChange={e => {
                    const nextEnabled = [...enabled];
                    nextEnabled[row.lineIndex] = e.target.checked;
                    setIndicatorConfigs(prev => ({
                      ...prev,
                      [activeOption.key]: {
                        ...prev[activeOption.key],
                        enabled: nextEnabled,
                      },
                    }));
                  }}
                >
                  <span className="text-xs text-gray-400">{row.name}</span>
                </Checkbox>
                {row.param !== null ? (
                  <div
                    className={
                      isMobile ? "flex items-center justify-between gap-2" : ""
                    }
                  >
                    {isMobile && (
                      <span className="text-xs text-gray-500">
                        {t("kline.chart.formulaValue")}
                      </span>
                    )}
                    <InputNumber
                      className={isMobile ? "w-24!" : "w-20!"}
                      size="small"
                      min={1}
                      max={1000}
                      value={row.param}
                      disabled={!isSelected}
                      controls
                      onChange={value => {
                        const num = Number(value);
                        const nextParams = [...params];
                        nextParams[row.lineIndex] =
                          Number.isFinite(num) && num > 0 ? num : row.param;
                        setIndicatorConfigs(prev => ({
                          ...prev,
                          [activeOption.key]: {
                            ...prev[activeOption.key],
                            calcParams: nextParams,
                          },
                        }));
                      }}
                    />
                  </div>
                ) : (
                  <span className="text-xs text-gray-500">-</span>
                )}
                <div
                  className={
                    isMobile ? "flex items-center justify-between gap-2" : ""
                  }
                >
                  {isMobile && (
                    <span className="text-xs text-gray-500">
                      {t("kline.chart.lineWidth")}
                    </span>
                  )}
                  <Select
                    size="small"
                    className={isMobile ? "w-24" : "w-16"}
                    value={widths[row.lineIndex] ?? 1}
                    disabled={!isSelected}
                    options={[1, 2, 3, 4].map(size => ({
                      value: size,
                      label: `${size}px`,
                    }))}
                    onChange={value => {
                      const num = Number(value);
                      const nextWidths = [...widths];
                      nextWidths[row.lineIndex] =
                        Number.isFinite(num) && num > 0 ? num : 1;
                      setIndicatorConfigs(prev => ({
                        ...prev,
                        [activeOption.key]: {
                          ...prev[activeOption.key],
                          widths: nextWidths,
                        },
                      }));
                    }}
                  />
                </div>
                <div
                  className={
                    isMobile ? "flex items-center justify-between gap-2" : ""
                  }
                >
                  {isMobile && (
                    <span className="text-xs text-gray-500">
                      {t("kline.chart.color")}
                    </span>
                  )}
                  <ColorPicker
                    disabled={!isSelected}
                    value={colors[row.lineIndex]}
                    onChange={value => {
                      const nextColor = value.toHexString();
                      const nextColors = [...colors];
                      nextColors[row.lineIndex] = nextColor;
                      setIndicatorConfigs(prev => ({
                        ...prev,
                        [activeOption.key]: {
                          ...prev[activeOption.key],
                          colors: nextColors,
                        },
                      }));
                      if (row.lineIndex === 0) {
                        setIndicatorColors(prev => ({
                          ...prev,
                          [activeOption.key]: nextColor,
                        }));
                      }
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // 使用ref存储currentInterval，以便在闭包中访问最新值
  const currentIntervalRef = useRef(currentInterval);
  useEffect(() => {
    currentIntervalRef.current = currentInterval;
  }, [currentInterval]);

  // 当symbol改变时，不重置周期，保持当前选择
  const prevSymbolRef = useRef(symbol);
  useEffect(() => {
    if (prevSymbolRef.current !== symbol) {
      prevSymbolRef.current = symbol;
    }
  }, [symbol]);

  // 差价和百分比配置状态
  const [showDiff, setShowDiff] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("showDiff"));
    return stored !== null ? stored === "true" : true;
  });

  const [showPercentage, setShowPercentage] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("showPercentage"));
    return stored !== null ? stored === "true" : true;
  });

  const [useLeverage, setUseLeverage] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("useLeverage"));
    return stored !== null ? stored === "true" : false;
  });

  const [showCountdown, setShowCountdown] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("showCountdown"));
    return stored !== null ? stored === "true" : true;
  });

  const [showLiquidationPriceChart, setShowLiquidationPriceChart] = useState(
    () => {
      const stored = localStorage.getItem(
        getStorageKey("showLiquidationPriceChart")
      );
      if (stored !== null) return stored === "true";
      const legacy = localStorage.getItem(
        getStorageKey("showLiquidationStackChart")
      );
      return legacy !== null ? legacy === "true" : true;
    }
  );

  const [showLiquidationDepthChart, setShowLiquidationDepthChart] = useState(
    () => {
      const stored = localStorage.getItem(
        getStorageKey("showLiquidationDepthChart")
      );
      if (stored !== null) return stored === "true";
      const legacy = localStorage.getItem(
        getStorageKey("showLiquidationStackChart")
      );
      return legacy !== null ? legacy === "true" : true;
    }
  );

  // 交易线显示配置
  const [showPositionLine, setShowPositionLine] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("showPositionLine"));
    return stored !== null ? stored === "true" : true;
  });

  const [showLimitLine, setShowLimitLine] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("showLimitLine"));
    return stored !== null ? stored === "true" : true;
  });

  const [showTPSLLines, setShowTPSLLines] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("showTPSLLines"));
    return stored !== null ? stored === "true" : true;
  });

  const [showLiquidationLine, setShowLiquidationLine] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("showLiquidationLine"));
    return stored !== null ? stored === "true" : true;
  });

  const [popoverVisible, setPopoverVisible] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [toolbarCollapsed, setToolbarCollapsed] = useState(() => {
    const stored = localStorage.getItem(getStorageKey("toolbarCollapsed"));
    return stored !== null ? stored === "true" : true;
  });
  const [chartInitialized, setChartInitialized] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [klineVersion, setKlineVersion] = useState(0);

  // 价格轴缩放状态
  const [isYAxisScaled, setIsYAxisScaled] = useState(false);
  const defaultYAxisConfig = useRef<any>(null);

  // 从 jotai 读取持久化的杠杆值（优先使用 jotai 存储）
  const leverageAtom = useMemo(() => createLeverageAtom(symbol), [symbol]);
  const [jotaiLeverage] = useAtom(leverageAtom);

  // 编辑工具栏状态
  const [editToolbarVisible, setEditToolbarVisible] = useState(false);
  const [editToolbarPosition, setEditToolbarPosition] = useState({
    x: 0,
    y: 0,
  });
  const [selectedOverlayId, setSelectedOverlayId] = useState<string>("");
  const [selectedOverlayName, setSelectedOverlayName] = useState<string>("");

  const normalizeTradeTimeMs = (time: number | string) => {
    const numericTime = Number(time);
    if (!Number.isFinite(numericTime)) {
      const parsed = Date.parse(String(time));
      return Number.isFinite(parsed) ? parsed : 0;
    }
    if (numericTime >= 1e17) return Math.floor(numericTime / 1e6); // 纳秒 -> 毫秒
    if (numericTime >= 1e14) return Math.floor(numericTime / 1000); // 微秒 -> 毫秒
    if (numericTime < 1e11) return numericTime * 1000; // 秒 -> 毫秒
    return numericTime; // 已是毫秒
  };

  // 买卖点弹窗状态
  const [tradeDetailModal, setTradeDetailModal] = useState<{
    visible: boolean;
    trades: Trade[];
    klineData: KLineData | null;
  }>({
    visible: false,
    trades: [],
    klineData: null,
  });

  const [liquidationHover, setLiquidationHover] = useState<{
    x: number;
    y: number;
    price: number;
    depth: number;
  } | null>(null);
  const [chartResizeVersion, setChartResizeVersion] = useState(0);

  // limitOrders数据接收（已简化）

  // 监听全局限价单设置（保留TradingPanel交互）
  useEffect(() => {
    const originalSetTradingLimitPrice = (window as any).setTradingLimitPrice;

    (window as any).setTradingLimitPrice = (price: number) => {
      // 现在不需要设置独立状态了，限价单数据来自props
      if (originalSetTradingLimitPrice) {
        originalSetTradingLimitPrice(price);
      }
      if ((window as any).originalTradingPanelHandler) {
        (window as any).originalTradingPanelHandler(price);
      }
    };

    // 清理函数
    return () => {
      if (originalSetTradingLimitPrice) {
        (window as any).setTradingLimitPrice = originalSetTradingLimitPrice;
      } else {
        delete (window as any).setTradingLimitPrice;
      }
    };
  }, []);

  // 使用交易线管理 Hook
  useTradingLines({
    chart: chartRef.current,
    position,
    currentPrice,
    onTPSLChange,
    onLimitPriceChange,
    onClosePosition,
    onReversePosition,
    showPositionLine,
    showLimitLine,
    showTPSLLines,
    showLiquidationLine,
    limitOrders, // 传递限价单数组
    refreshKey: klineVersion,
  });

  // 计算时间范围
  const calculateTimeRange = (interval: string, barCount: number = 200) => {
    const intervalConfig = timeIntervals.find(item => item.value === interval);
    const minutes = intervalConfig?.minutes || 15;
    const timeSpan = minutes * 60 * barCount;
    const endTime = Math.floor(Date.now() / 1000);
    const startTime = endTime - timeSpan;
    return { startTime, endTime };
  };

  // 返回最新K线
  const scrollToLatest = () => {
    if (chartRef.current) {
      chartRef.current.scrollToRealTime(300);
      setShowScrollButton(false);
    }
  };

  // 处理覆盖物选中（显示编辑工具栏）
  const handleOverlaySelected = (overlayId: string, event: any) => {
    const chartContainer = chartContainerRef.current;
    if (!chartContainer || !overlayId) return;

    // 获取覆盖物信息
    const overlays = chartRef.current?.getOverlays();
    const overlay = overlays?.find((o: any) => o.id === overlayId);

    const rect = chartContainer.getBoundingClientRect();
    const x = event?.x || 100;
    const y = event?.y || 100;

    setEditToolbarPosition({
      x: rect.left + x,
      y: rect.top + y,
    });
    setSelectedOverlayId(overlayId);
    setSelectedOverlayName(overlay?.name || "");
    setEditToolbarVisible(true);
  };

  // 处理覆盖物取消选中（隐藏编辑工具栏）
  const handleOverlayDeselected = () => {
    setEditToolbarVisible(false);
  };

  // 初始化图表
  useEffect(() => {
    if (!chartContainerRef.current || !currentInterval || !exchange) return;

    const chart = init(chartContainerRef.current, {
      thousandsSeparator: { sign: "," },
    });
    chartRef.current = chart;

    // 标记图表已初始化
    setChartInitialized(true);

    // 禁用图表容器的右键菜单，防止右键删除覆盖物
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    // 拦截右键点击事件（在 klinecharts 处理之前）
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        // 右键
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return false;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        // 右键
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return false;
      }
    };

    // 使用捕获阶段（true）确保在 klinecharts 之前处理
    chartContainerRef.current.addEventListener(
      "contextmenu",
      handleContextMenu,
      true
    );
    chartContainerRef.current.addEventListener(
      "mousedown",
      handleMouseDown,
      true
    );
    chartContainerRef.current.addEventListener("mouseup", handleMouseUp, true);

    // 设置图表样式
    chart?.setStyles({
      grid: {
        horizontal: { color: "#1e2329" },
        vertical: { color: "#1e2329" },
      },
      candle: {
        type: candleType,
        bar: {
          upColor: PRICE_COLORS.up,
          downColor: PRICE_COLORS.down,
          upBorderColor: PRICE_COLORS.up,
          downBorderColor: PRICE_COLORS.down,
          upWickColor: PRICE_COLORS.up,
          downWickColor: PRICE_COLORS.down,
        },
        tooltip: {
          showRule: "always",
          showType: "standard",
          legend: {
            size: 12,
            family: "Arial",
            weight: "normal",
            marginLeft: 4,
            marginTop: 4,
            marginRight: 4,
            marginBottom: 4,
            defaultValue: "n/a",
            template: (data: any) => {
              const kLineData = data.current;
              if (!kLineData) return [];

              const { open, high, low, close, volume, timestamp } = kLineData;
              const change = close - open;
              const changePercent = open !== 0 ? (change / open) * 100 : 0;
              const amplitude =
                high !== low && low !== 0 ? ((high - low) / low) * 100 : 0;
              const isUp = change >= 0;
              const color = getCompareColor(isUp);

              const date = new Date(timestamp);
              const timeStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

              return [
                { title: t("futures.kline.time"), value: timeStr },
                {
                  title: t("futures.kline.open"),
                  value: { text: formatPrice(open), color },
                },
                {
                  title: t("futures.kline.high"),
                  value: { text: formatPrice(high), color },
                },
                {
                  title: t("futures.kline.low"),
                  value: { text: formatPrice(low), color },
                },
                {
                  title: t("futures.kline.close"),
                  value: { text: formatPrice(close), color },
                },
                {
                  title: t("futures.kline.volume"),
                  value: volume ? formatAmount(volume) : "0",
                },
                {
                  title: t("futures.kline.change"),
                  value: {
                    text: `${changePercent >= 0 ? "+" : ""}${changePercent.toFixed(2)}%`,
                    color,
                  },
                },
                {
                  title: t("futures.kline.amplitude"),
                  value: { text: `${amplitude.toFixed(2)}%`, color },
                },
              ];
            },
          },
        },
        priceMark: {
          last: {
            // 倒计时功能(修改源码自定义)
            countdown: {
              show: showCountdown, // 从状态读取
              updateInterval: 1000, // 每秒更新
            },
          },
        },
      },
      indicator: {
        ohlc: {
          upColor: PRICE_COLORS.up,
          downColor: PRICE_COLORS.down,
        },
        bars: [
          { upColor: PRICE_COLORS.up, downColor: PRICE_COLORS.down },
          { upColor: "#2196F3", downColor: "#2196F3" },
          { upColor: "#FF6D00", downColor: "#FF6D00" },
        ],
        lines: [
          { color: "#FF6D00" },
          { color: "#9C27B0" },
          { color: "#2196F3" },
        ],
      },
      crosshair: {
        horizontal: {
          line: { color: "#888888", size: 1, style: "dashed" },
          text: {
            color: "#D9D9D9",
            size: 12,
            family: "Arial",
            weight: "normal",
            backgroundColor: "#505050",
          },
          // Y 轴标签功能(修改源码自定义)
          priceDiff: {
            showDiff, // 从状态读取
            showPercentage, // 从状态读取
            leverage: useLeverage ? jotaiLeverage : 1, // 从状态读取（使用 jotai 持久化值）
          },
        },
        vertical: {
          line: { color: "#888888", size: 1, style: "dashed" },
          text: {
            color: "#D9D9D9",
            size: 12,
            family: "Arial",
            weight: "normal",
            backgroundColor: "#505050",
          },
        },
      },
      xAxis: {
        axisLine: { color: "#2b3139" },
        tickLine: { color: "#2b3139" },
        tickText: { color: "#9CA3AF", size: 10 },
      },
      yAxis: {
        axisLine: { color: "#2b3139" },
        tickLine: { color: "#2b3139" },
        tickText: {
          // Y 轴文本左右间距
          marginStart: 4,
          marginEnd: 14,
        },
      },
      separator: { color: "#2b3139" },
      overlay: {
        point: {
          color: "#1677FF",
          borderColor: "#1677FF",
          borderSize: 1,
          radius: 4,
          activeColor: "#1677FF",
          activeBorderColor: "#1677FF",
          activeBorderSize: 2,
          activeRadius: 5,
        },
        line: {
          style: "solid",
          smooth: false,
          color: "#1677FF",
          size: 1,
          dashedValue: [2, 2],
        },
        rect: {
          style: "fill",
          color: "rgba(22, 119, 255, 0.25)",
          borderColor: "#1677FF",
          borderSize: 1,
          borderRadius: 0,
          borderDashedValue: [2, 2],
        },
        polygon: {
          style: "fill",
          color: "rgba(22, 119, 255, 0.25)",
          borderColor: "#1677FF",
          borderSize: 1,
          borderDashedValue: [2, 2],
        },
        circle: {
          style: "fill",
          color: "rgba(22, 119, 255, 0.25)",
          borderColor: "#1677FF",
          borderSize: 1,
          borderDashedValue: [2, 2],
        },
        arc: {
          color: "#1677FF",
          size: 1,
        },
        text: {
          color: "#D9D9D9",
          size: 12,
          family: "Arial",
          weight: "normal",
        },
      },
    });

    // 创建指标
    mainIndicatorKeys.forEach((key, index) => {
      const mainOption = MAIN_INDICATOR_OPTIONS.find(item => item.key === key);
      if (!mainOption) return;
      const payload = buildIndicatorPayload(key, mainOption, index);
      if (!payload) return;
      chart?.createIndicator(payload, true, { id: "candle_pane" });
    });

    subIndicatorKeys.forEach((key, index) => {
      const subOption = SUB_INDICATOR_OPTIONS.find(item => item.key === key);
      if (!subOption) return;
      const payload = buildIndicatorPayload(key, subOption, index);
      if (!payload) return;
      chart?.createIndicator(payload, true, {
        id: volumePaneIdRef.current,
        height: 100,
        minHeight: 80,
      });
    });

    const safePricePrecision = MAX_DECIMALS - szDecimals;
    chart?.setSymbol({
      ticker: symbol,
      name: `${symbol}/USDT`,
      pricePrecision: safePricePrecision,
      volumePrecision: 2,
    });

    // 加载保存的覆盖物（在图表初始化完成后）
    setTimeout(() => {
      try {
        const savedOverlays = localStorage.getItem(getStorageKey("overlays"));
        if (savedOverlays) {
          const overlays = JSON.parse(savedOverlays);
          overlays
            .filter(
              (overlayData: any) =>
                overlayData?.name !== "tradeTag" &&
                overlayData?.name !== "simpleTag" &&
                overlayData?.name !== "liquidationCurve"
            )
            .forEach((overlayData: any) => {
              chart?.createOverlay(overlayData);
            });
        }
      } catch (error) {
        console.error("Failed to load overlays:", error);
      }
    }, 500);

    // 设置周期
    const intervalConfig = timeIntervals.find(
      item => item.value === currentInterval
    );
    if (intervalConfig) {
      const minutes = intervalConfig.minutes;
      if (minutes < 60) {
        chart?.setPeriod({ type: "minute", span: minutes });
      } else if (minutes < 1440) {
        chart?.setPeriod({ type: "hour", span: minutes / 60 });
      } else if (minutes < 10080) {
        chart?.setPeriod({ type: "day", span: minutes / 1440 });
      } else if (minutes < 43200) {
        chart?.setPeriod({ type: "week", span: minutes / 10080 });
      } else {
        chart?.setPeriod({ type: "month", span: minutes / 43200 });
      }
    }

    // 监听图表滚动事件，控制返回最新按钮的显示
    const handleScroll = () => {
      if (chartRef.current) {
        const dataList = chartRef.current.getDataList();
        const visibleRange = chartRef.current.getVisibleRange();
        // 如果当前不在最右侧（最新数据位置），显示返回按钮
        if (
          dataList.length > 0 &&
          visibleRange &&
          visibleRange.to < dataList.length - 1
        ) {
          setShowScrollButton(true);
        } else {
          setShowScrollButton(false);
        }
      }
    };
    chart?.subscribeAction("onScroll", handleScroll);

    // 监听鼠标在Y轴区域的拖拽事件来检测缩放
    const handleYAxisMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // 检测是否在Y轴区域（通常在图表右侧）
      if (chartContainerRef.current) {
        const rect = chartContainerRef.current.getBoundingClientRect();
        const relativeX = e.clientX - rect.left;
        // 如果点击位置在图表右侧80px内（Y轴区域）
        if (relativeX > rect.width - 80) {
          // 监听鼠标移动
          const handleMouseMove = () => {
            setIsYAxisScaled(true);
            document.removeEventListener("mousemove", handleMouseMove);
            document.removeEventListener("mouseup", handleMouseUp);
          };
          const handleMouseUp = () => {
            document.removeEventListener("mousemove", handleMouseMove);
            document.removeEventListener("mouseup", handleMouseUp);
          };
          document.addEventListener("mousemove", handleMouseMove);
          document.addEventListener("mouseup", handleMouseUp);
        }
      }
    };

    // 监听鼠标滚轮事件检测价格轴缩放
    const handleWheel = (e: WheelEvent) => {
      if (chartContainerRef.current) {
        const rect = chartContainerRef.current.getBoundingClientRect();
        const relativeX = e.clientX - rect.left;
        // 如果滚轮在Y轴区域（右侧80px内）
        if (relativeX > rect.width - 80) {
          setIsYAxisScaled(true);
        }
      }
    };

    // 监听触摸事件检测价格轴缩放（移动端）
    const handleYAxisTouch = (e: TouchEvent) => {
      if (!chartContainerRef.current || e.touches.length === 0) return;
      const rect = chartContainerRef.current.getBoundingClientRect();
      const touch = e.touches[0];
      const relativeX = touch.clientX - rect.left;
      if (relativeX > rect.width - 80) {
        setIsYAxisScaled(true);
      }
    };

    // 添加事件监听
    if (chartContainerRef.current) {
      chartContainerRef.current.addEventListener(
        "mousedown",
        handleYAxisMouseDown
      );
      chartContainerRef.current.addEventListener("wheel", handleWheel, {
        passive: true,
      });
      chartContainerRef.current.addEventListener(
        "touchstart",
        handleYAxisTouch,
        {
          passive: true,
        }
      );
      chartContainerRef.current.addEventListener(
        "touchmove",
        handleYAxisTouch,
        {
          passive: true,
        }
      );
    }

    // 监听 Y 轴缩放事件（备用方案）
    const handleZoom = () => {
      setIsYAxisScaled(true);
    };
    chart?.subscribeAction("onZoom", handleZoom);

    // 数据加载器
    chart?.setDataLoader({
      getBars: async params => {
        const interval = currentIntervalRef.current;
        try {
          if (params.type === "backward") {
            params.callback([], false);
            return;
          }

          // 设置加载状态
          if (params.type === "init") {
            setIsLoadingData(true);
          }

          let startTime: number, endTime: number;
          if (params.timestamp) {
            const intervalConfig = timeIntervals.find(
              item => item.value === interval
            );
            const minutes = intervalConfig?.minutes || 15;
            const timeSpan = minutes * 60 * 200;
            endTime = Math.floor(params.timestamp / 1000);
            startTime = endTime - timeSpan;
          } else {
            const range = calculateTimeRange(interval, 200);
            startTime = range.startTime;
            endTime = range.endTime;
          }

          const data = await getTradingData(
            symbol,
            interval,
            {
              from: startTime,
              to: endTime,
            },
            exchange
          );

          if (!data || data.length === 0) {
            params.callback([], false);
            return;
          }

          const klineData: KLineData[] = data.map((bar: any) => ({
            timestamp: bar.time,
            open: bar.open,
            high: bar.high,
            low: bar.low,
            close: bar.close,
            volume: bar.volume || 0,
          }));

          if (!params.timestamp) {
            rawKlineDataRef.current = klineData;
            const transformed = transformKlineData(
              klineData,
              candleStyleKeyRef.current
            );
            klineDataRef.current = transformed;
            setKlineVersion(v => v + 1);
            params.callback(transformed, data.length >= 200);
          } else {
            const existingTimestamps = new Set(
              rawKlineDataRef.current.map(d => d.timestamp)
            );
            const newData = klineData.filter(
              d => !existingTimestamps.has(d.timestamp)
            );
            const mergedRaw = [...newData, ...rawKlineDataRef.current].sort(
              (a, b) => a.timestamp - b.timestamp
            );
            rawKlineDataRef.current = mergedRaw;
            const transformedAll = transformKlineData(
              mergedRaw,
              candleStyleKeyRef.current
            );
            klineDataRef.current = transformedAll;
            setKlineVersion(v => v + 1);
            const newTimestampSet = new Set(newData.map(d => d.timestamp));
            const transformedNew = transformedAll.filter(d =>
              newTimestampSet.has(d.timestamp)
            );
            params.callback(
              transformedNew.length ? transformedNew : transformedAll,
              data.length >= 200
            );
          }
        } catch (error) {
          params.callback([], false);
        } finally {
          // 清除加载状态
          if (params.type === "init") {
            setIsLoadingData(false);
          }
        }
      },
      subscribeBar: params => {
        const interval = currentIntervalRef.current;
        // 设置数据格式化回调函数 - 不再重复订阅，依赖 useFuturesWebSocket Hook 提供数据
        subscribeBarCallbackRef.current = (data: any) => {
          try {
            const formatKlineData = {
              timestamp: new Date(data.t || data.timestamp).getTime(),
              open: parseFloat(data.o || data.open),
              high: parseFloat(data.h || data.high),
              low: parseFloat(data.l || data.low),
              close: parseFloat(data.c || data.close),
              volume: parseFloat(data.v || data.volume || 0),
            };
            rawKlineDataRef.current = [
              ...rawKlineDataRef.current.filter(
                d => d.timestamp !== formatKlineData.timestamp
              ),
              formatKlineData,
            ].sort((a, b) => a.timestamp - b.timestamp);
            const transformed = transformKlineData(
              rawKlineDataRef.current,
              candleStyleKeyRef.current
            );
            klineDataRef.current = transformed;
            setKlineVersion(v => v + 1);
            const latest = transformed[transformed.length - 1];
            if (latest) {
              params.callback(latest);
            }
          } catch (error) {
            console.error("Error calling params.callback:", error);
          }
        };

        // 通知父组件回调已设置，同时传递周期
        if (onSubscribeBarCallback) {
          onSubscribeBarCallback(subscribeBarCallbackRef.current, interval);
        }
        currentSubscriptionRef.current = interval;
      },
      unsubscribeBar: params => {
        // 清理订阅状态 - 实际取消订阅由 useFuturesWebSocket Hook 处理
        currentSubscriptionRef.current = null;
        subscribeBarCallbackRef.current = null;
        // 注意：不通知父组件，避免触发不必要的处理
      },
    });

    return () => {
      // 组件卸载时清理订阅状态 - 实际取消订阅由 useFuturesWebSocket Hook 处理
      currentSubscriptionRef.current = null;

      if (chartContainerRef.current) {
        chartContainerRef.current.removeEventListener(
          "contextmenu",
          handleContextMenu,
          true
        );
        chartContainerRef.current.removeEventListener(
          "mousedown",
          handleMouseDown,
          true
        );
        chartContainerRef.current.removeEventListener(
          "mouseup",
          handleMouseUp,
          true
        );
        chartContainerRef.current.removeEventListener("wheel", handleWheel);
        chartContainerRef.current.removeEventListener(
          "mousedown",
          handleYAxisMouseDown
        );
        chartContainerRef.current.removeEventListener(
          "touchstart",
          handleYAxisTouch
        );
        chartContainerRef.current.removeEventListener(
          "touchmove",
          handleYAxisTouch
        );
      }
      if (chartRef.current) {
        chartRef.current.unsubscribeAction("onScroll", handleScroll);
        chartRef.current.unsubscribeAction("onZoom", handleZoom);
        dispose(chartContainerRef.current!);
        chartRef.current = null;
      }

      // 重置图表初始化状态
      setChartInitialized(false);
    };
  }, [symbol, exchange]); // 移除 currentInterval 依赖，避免切换周期时重新初始化图表

  // 当时间周期改变时，重新加载数据（不重新初始化图表）
  useEffect(() => {
    if (!chartRef.current || !chartInitialized) return;

    // 清空现有数据并重新加载（resetData会自动触发数据加载）
    klineDataRef.current = [];
    rawKlineDataRef.current = [];
    chartRef.current.resetData();
  }, [currentInterval, chartInitialized]);

  // Y轴重置函数
  const resetYAxis = () => {
    if (chartRef.current) {
      try {
        // 获取所有绘图面板并重置其Y轴的自动计算标志
        const panes = (chartRef.current as any)._drawPanes;
        if (panes) {
          panes.forEach((pane: any) => {
            const yAxis = pane.getAxisComponent?.();
            if (yAxis && typeof yAxis.setAutoCalcTickFlag === "function") {
              yAxis.setAutoCalcTickFlag(true);
            }
          });
        }
        // 强制重新布局和渲染
        chartRef.current.resize();
      } catch (error) {
        console.error("重置Y轴失败:", error);
      }
      // 隐藏重置按钮
      setIsYAxisScaled(false);
    }
  };

  // 监听窗口大小变化和工具栏展开/收起状态，调整图表大小
  useEffect(() => {
    if (!chartInitialized || !chartRef.current) return;

    const handleResize = () => {
      if (chartRef.current) {
        // 延迟调用 resize 确保 DOM 已更新
        setTimeout(() => {
          chartRef.current?.resize();
          chartRef.current?.setPaneOptions({
            id: volumePaneIdRef.current,
            height: 100,
            minHeight: 80,
          });
          setChartResizeVersion(v => v + 1);
        }, 0);
      }
    };

    // 工具栏状态变化时调整一次
    setTimeout(handleResize, 100);

    // 监听窗口大小变化
    window.addEventListener("resize", handleResize);

    // 使用 ResizeObserver 监听容器大小变化（当 GridLayout 改变时）
    let resizeObserver: ResizeObserver | null = null;
    if (chartContainerRef.current && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      resizeObserver.observe(chartContainerRef.current);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [chartInitialized, toolbarCollapsed]);

  // 保存配置到 localStorage
  useEffect(() => {
    localStorage.setItem(getIntervalStorageKey(), currentInterval);
  }, [currentInterval]);

  useEffect(() => {
    localStorage.setItem(getStorageKey("candleType"), candleStyleKey);
  }, [candleStyleKey, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("mainIndicators"),
      JSON.stringify(mainIndicatorKeys)
    );
  }, [mainIndicatorKeys, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("subIndicators"),
      JSON.stringify(subIndicatorKeys)
    );
  }, [subIndicatorKeys, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("indicatorColors"),
      JSON.stringify(indicatorColors)
    );
  }, [indicatorColors, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("indicatorConfigs"),
      JSON.stringify(indicatorConfigs)
    );
  }, [indicatorConfigs, symbol]);

  useEffect(() => {
    localStorage.setItem(getStorageKey("showDiff"), String(showDiff));
  }, [showDiff, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("showPercentage"),
      String(showPercentage)
    );
  }, [showPercentage, symbol]);

  useEffect(() => {
    localStorage.setItem(getStorageKey("useLeverage"), String(useLeverage));
  }, [useLeverage, symbol]);

  useEffect(() => {
    localStorage.setItem(getStorageKey("showCountdown"), String(showCountdown));
  }, [showCountdown, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("showLiquidationPriceChart"),
      String(showLiquidationPriceChart)
    );
  }, [showLiquidationPriceChart, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("showLiquidationDepthChart"),
      String(showLiquidationDepthChart)
    );
  }, [showLiquidationDepthChart, symbol]);

  // 保存交易线配置到 localStorage
  useEffect(() => {
    localStorage.setItem(
      getStorageKey("showPositionLine"),
      String(showPositionLine)
    );
  }, [showPositionLine, symbol]);

  useEffect(() => {
    localStorage.setItem(getStorageKey("showLimitLine"), String(showLimitLine));
  }, [showLimitLine, symbol]);

  useEffect(() => {
    localStorage.setItem(getStorageKey("showTPSLLines"), String(showTPSLLines));
  }, [showTPSLLines, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("showLiquidationLine"),
      String(showLiquidationLine)
    );
  }, [showLiquidationLine, symbol]);

  useEffect(() => {
    localStorage.setItem(
      getStorageKey("toolbarCollapsed"),
      String(toolbarCollapsed)
    );
  }, [toolbarCollapsed, symbol]);

  // 定期保存覆盖物
  useEffect(() => {
    if (!chartInitialized || !chartRef.current) return;

    const saveInterval = setInterval(() => {
      if (!chartRef.current) return;
      try {
        const overlays = chartRef.current.getOverlays();
        if (overlays && overlays.length > 0) {
          // 过滤掉正在绘制的覆盖物和交易线（仓位线、止盈止损线、强平线、限价线、清算曲线）
          const tradingLineTypes = [
            "positionLine",
            "tpslLine",
            "tradingLine",
            "tradeTag",
            "liquidationCurve",
          ];
          const validOverlays = overlays
            .filter((o: any) => !(o.isDrawing && o.isDrawing()))
            .filter((o: any) => !tradingLineTypes.includes(o.name))
            .map((overlay: any) => ({
              name: overlay.name,
              points: overlay.points,
              styles: overlay.styles,
              lock: overlay.lock,
              visible: overlay.visible,
              extendData: overlay.extendData,
            }));
          localStorage.setItem(
            getStorageKey("overlays"),
            JSON.stringify(validOverlays)
          );
        }
      } catch (error) {
        console.error("Failed to save overlays:", error);
      }
    }, 2000);

    return () => clearInterval(saveInterval);
  }, [chartInitialized, symbol]);

  // 为所有覆盖物添加选中事件处理器
  useEffect(() => {
    if (!chartInitialized || !chartRef.current) return;

    // 记录已处理过的覆盖物ID
    const processedOverlays = new Set<string>();

    // 为单个覆盖物添加事件处理器
    const addHandlersToOverlay = (overlay: any) => {
      if (!chartRef.current) return;

      // 跳过已处理的覆盖物（已经添加过事件处理器）
      if (processedOverlays.has(overlay.id)) return;

      const isDrawing = overlay.isDrawing && overlay.isDrawing();

      // 正在绘制中，跳过（但不标记为已处理）
      if (isDrawing) {
        return;
      }

      try {
        // 过滤掉交易线覆盖物，不为它们添加事件处理器
        const tradingLineTypes = [
          "positionLine",
          "tpslLine",
          "tradingLine",
          "tradeTag",
          "liquidationCurve",
        ];
        if (tradingLineTypes.includes(overlay.name)) {
          processedOverlays.add(overlay.id);
          return;
        }

        // 为新完成的覆盖物添加事件处理器
        // 如果是文本标注，同时设置默认文本和事件处理器
        const overlayConfig: any = {
          id: overlay.id,
          lock: false,
          mode: "weak_magnet", // 设置为弱磁铁模式，使覆盖物可以被选中
          onDrawEnd: (event: any) => {
            // 绘制完成时重置工具
            const toolInfo = chartRef.current?._currentToolInfo;
            if (chartRef.current?._resetDrawingTool && toolInfo) {
              chartRef.current._resetDrawingTool(toolInfo.overlayType);
            }
          },
          onClick: (event: any) => {
            handleOverlaySelected(overlay.id, event);
            return true;
          },
          onSelected: (event: any) => {
            handleOverlaySelected(overlay.id, event);
          },
          onDeselected: () => {
            handleOverlayDeselected();
          },
          onRightClick: () => false,
          onRemoved: () => false,
        };

        // 如果是文本标注，添加默认文本和样式
        if (overlay.name === "simpleAnnotation") {
          overlayConfig.extendData = t("kline.toolbar.defaultText");
          overlayConfig.styles = {
            text: {
              size: 12,
              color: "#FFFFFF",
              backgroundColor: "#1677ff",
            },
          };
        }

        chartRef.current.overrideOverlay(overlayConfig);
        processedOverlays.add(overlay.id);

        // 验证覆盖物状态
        const overlays = chartRef.current.getOverlays();
        const updatedOverlay = overlays.find((o: any) => o.id === overlay.id);
      } catch (error) {
        console.error(
          `Failed to add handlers to overlay ${overlay.id}:`,
          error
        );
      }
    };

    // 批量处理所有覆盖物
    const processAllOverlays = () => {
      if (!chartRef.current) return;
      const overlays = chartRef.current.getOverlays();
      overlays.forEach(addHandlersToOverlay);
    };

    // 立即执行一次
    processAllOverlays();

    // 每500ms检查一次新的覆盖物
    const interval = setInterval(processAllOverlays, 500);

    return () => clearInterval(interval);
  }, [chartInitialized]);

  // 监听语言变化

  // 监听差价配置变化，动态更新图表样式
  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setStyles({
        crosshair: {
          horizontal: {
            priceDiff: {
              showDiff,
              showPercentage,
              leverage: useLeverage ? jotaiLeverage : 1,
            },
          },
        },
        candle: {
          priceMark: {
            last: {
              countdown: {
                show: showCountdown,
                updateInterval: 1000,
              },
            },
          },
          tooltip: {
            legend: {
              template: (data: any) => {
                const kLineData = data.current;
                if (!kLineData) return [];

                const { open, high, low, close, volume, timestamp } = kLineData;
                const change = close - open;
                const changePercent = open !== 0 ? (change / open) * 100 : 0;
                const amplitude =
                  high !== low && low !== 0 ? ((high - low) / low) * 100 : 0;
                const isUp = change >= 0;
                const color = getCompareColor(isUp);

                const date = new Date(timestamp);
                const timeStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

                return [
                  { title: t("futures.kline.time"), value: timeStr },
                  {
                    title: t("futures.kline.open"),
                    value: { text: formatPrice(open), color },
                  },
                  {
                    title: t("futures.kline.high"),
                    value: { text: formatPrice(high), color },
                  },
                  {
                    title: t("futures.kline.low"),
                    value: { text: formatPrice(low), color },
                  },
                  {
                    title: t("futures.kline.close"),
                    value: { text: formatPrice(close), color },
                  },
                  {
                    title: t("futures.kline.volume"),
                    value: volume ? formatAmount(volume) : "0",
                  },
                  {
                    title: t("futures.kline.change"),
                    value: {
                      text: `${changePercent >= 0 ? "+" : ""}${changePercent.toFixed(2)}%`,
                      color,
                    },
                  },
                  {
                    title: t("futures.kline.amplitude"),
                    value: { text: `${amplitude.toFixed(2)}%`, color },
                  },
                ];
              },
            },
          },
        },
      });
    }
  }, [
    showDiff,
    showPercentage,
    useLeverage,
    jotaiLeverage,
    showCountdown,
    i18n.language,
  ]);

  useEffect(() => {
    if (chartRef.current) {
      const areaStyle = (() => {
        if (candleStyleKey === "Line" || candleStyleKey === "StepLine") {
          return {
            backgroundColor: [
              { offset: 0, color: "rgba(0,0,0,0)" },
              { offset: 1, color: "rgba(0,0,0,0)" },
            ],
            lineColor: candleStyleKey === "StepLine" ? "#9C27B0" : "#3B82F6",
            point: { show: false },
          };
        }
        if (candleStyleKey === "LineWithMarkers") {
          return {
            backgroundColor: [
              { offset: 0, color: "rgba(0,0,0,0)" },
              { offset: 1, color: "rgba(0,0,0,0)" },
            ],
            lineColor: "#F0B90B",
            point: { show: true },
          };
        }
        if (
          candleStyleKey === "Area" ||
          candleStyleKey === "HLCArea" ||
          candleStyleKey === "Baseline"
        ) {
          const lineColor =
            candleStyleKey === "Baseline"
              ? "#0ECB81"
              : candleStyleKey === "HLCArea"
                ? "#3B82F6"
                : "#1890FF";
          return {
            backgroundColor: [
              {
                offset: 0,
                color: "rgba(24, 144, 255, 0.02)",
              },
              {
                offset: 1,
                color: "rgba(24, 144, 255, 0.25)",
              },
            ],
            lineColor,
            point: { show: false },
          };
        }
        return null;
      })();

      chartRef.current.setStyles({
        candle: {
          type: candleType,
          ...(candleType === "area" && areaStyle ? { area: areaStyle } : {}),
        },
      });
    }
  }, [candleType, candleStyleKey]);

  useEffect(() => {
    if (!chartRef.current || !chartInitialized) return;
    rawKlineDataRef.current = [];
    klineDataRef.current = [];
    chartRef.current.resetData();
  }, [candleStyleKey, chartInitialized, symbol]);

  useEffect(() => {
    if (!chartRef.current || !chartInitialized) return;

    const chart = chartRef.current;
    chart.removeIndicator({ paneId: "candle_pane" });
    chart.removeIndicator({ paneId: volumePaneIdRef.current });

    mainIndicatorKeys.forEach((key, index) => {
      const mainOption = MAIN_INDICATOR_OPTIONS.find(item => item.key === key);
      if (!mainOption) return;
      const payload = buildIndicatorPayload(key, mainOption, index);
      if (!payload) return;
      chart.createIndicator(payload, true, { id: "candle_pane" });
    });

    subIndicatorKeys.forEach((key, index) => {
      const subOption = SUB_INDICATOR_OPTIONS.find(item => item.key === key);
      if (!subOption) return;
      const payload = buildIndicatorPayload(key, subOption, index);
      if (!payload) return;
      chart.createIndicator(payload, true, {
        id: volumePaneIdRef.current,
        height: 100,
        minHeight: 80,
      });
    });
  }, [
    chartInitialized,
    mainIndicatorKeys,
    subIndicatorKeys,
    indicatorColors,
    indicatorConfigs,
  ]);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setLocale(i18n.language);
    }
  }, [i18n.language]);

  // 处理买卖点标记
  useEffect(() => {
    if (!chartRef.current || !chartInitialized) return;

    if (!trades || trades.length === 0) {
      if (tradeTagsRenderKeyRef.current !== "empty") {
        const existingOverlays = chartRef.current.getOverlays() || [];
        const tradePointOverlays = existingOverlays.filter(
          (overlay: any) =>
            overlay.name === "tradeTag" || overlay.name === "simpleTag"
        );
        tradePointOverlays.forEach((overlay: any) => {
          chartRef.current.removeOverlay(overlay.id);
        });
        tradeTagsRenderKeyRef.current = "empty";
      }
      return;
    }

    // 获取当前K线数据（优先使用原始K线，避免形态转换影响时间）
    const klineSource =
      rawKlineDataRef.current.length > 0
        ? rawKlineDataRef.current
        : klineDataRef.current;
    if (!klineSource || klineSource.length === 0) return;

    const sampleTimestamp = klineSource[0]?.timestamp ?? 0;
    const isKlineMs = sampleTimestamp >= 1e12;

    const intervalConfig = timeIntervals.find(
      item => item.value === currentInterval
    );
    const intervalSpan = (intervalConfig?.minutes || 15) * 60;
    const intervalSize = isKlineMs ? intervalSpan * 1000 : intervalSpan;

    const findKlineIndex = (timestamp: number) => {
      for (let i = 0; i < klineSource.length; i += 1) {
        const startTime = klineSource[i].timestamp;
        if (timestamp >= startTime && timestamp < startTime + intervalSize) {
          return i;
        }
      }
      return -1;
    };

    const normalizedTrades = trades.filter(trade => {
      if (!trade.coin) return true;
      const coin = trade.coin.toLowerCase();
      const target = symbol.toLowerCase();
      return (
        coin === target ||
        coin === `${target}usd` ||
        coin === `${target}usdt` ||
        coin.includes(target)
      );
    });

    if (normalizedTrades.length === 0) {
      if (tradeTagsRenderKeyRef.current !== "empty") {
        const existingOverlays = chartRef.current.getOverlays() || [];
        const tradePointOverlays = existingOverlays.filter(
          (overlay: any) =>
            overlay.name === "tradeTag" || overlay.name === "simpleTag"
        );
        tradePointOverlays.forEach((overlay: any) => {
          chartRef.current.removeOverlay(overlay.id);
        });
        tradeTagsRenderKeyRef.current = "empty";
      }
      return;
    }

    const firstTimestamp = klineSource[0]?.timestamp ?? 0;
    const lastTimestamp = klineSource[klineSource.length - 1]?.timestamp ?? 0;

    const tradeRenderKey = `${symbol}|${currentInterval}|${normalizedTrades
      .map(
        trade =>
          `${trade.tid}_${normalizeTradeTimeMs(trade.time)}_${trade.side}_${trade.px}_${trade.sz}`
      )
      .sort()
      .join("|")}|${klineSource.length}|${firstTimestamp}|${lastTimestamp}`;
    if (tradeTagsRenderKeyRef.current === tradeRenderKey) {
      return;
    }

    // 清除旧的买卖点标记
    const existingOverlays = chartRef.current.getOverlays() || [];
    const tradePointOverlays = existingOverlays.filter(
      (overlay: any) =>
        overlay.name === "tradeTag" || overlay.name === "simpleTag"
    );
    tradePointOverlays.forEach((overlay: any) => {
      chartRef.current.removeOverlay(overlay.id);
    });

    // 为每笔交易创建标记
    normalizedTrades.forEach((trade, idx) => {
      const tradeTimeMs = normalizeTradeTimeMs(trade.time);
      const tradeTime = isKlineMs
        ? tradeTimeMs
        : Math.floor(tradeTimeMs / 1000);

      const klineIndex = findKlineIndex(tradeTime);
      if (klineIndex === -1) return;

      const kline = klineSource[klineIndex];
      const volume = (kline as any).volume ?? 0;
      const isEmptyCandle =
        volume <= 0 &&
        kline.open === kline.close &&
        kline.open === kline.high &&
        kline.open === kline.low;
      if (isEmptyCandle) return;
      const isBuy = trade.side === "B";
      const tagColor = isBuy ? COLORS.BUY : COLORS.SELL;

      // 创建标记 - 买点在K线底部，卖点在K线顶部
      const markerPrice = isBuy ? kline.low : kline.high;

      const tradeOverlayId =
        trade.tid !== undefined && trade.tid !== null
          ? `trade_${trade.tid}`
          : `trade_${normalizeTradeTimeMs(trade.time)}_${trade.side}_${trade.px}_${trade.sz}_${idx}`;

      chartRef.current.createOverlay({
        name: "tradeTag",
        id: tradeOverlayId,
        lock: false,
        zLevel: 999,
        points: [
          {
            timestamp: kline.timestamp,
            value: markerPrice,
          },
        ],
        styles: {
          circle: {
            style: "fill",
            color: tagColor,
            borderColor: tagColor,
            borderSize: 0,
          },
          text: {
            color: "#FFFFFF",
            size: 12,
            family: "Arial",
            weight: "bold",
          },
        },
        extendData: {
          label: isBuy ? "B" : "S",
          offsetY: isBuy ? 8 : -8,
          color: tagColor,
        },
        onRightClick: () => false, // 禁止右键删除
        onClick: (data: any) => {
          const windowStartMs = isKlineMs
            ? kline.timestamp
            : kline.timestamp * 1000;
          const windowEndMs =
            windowStartMs + (isKlineMs ? intervalSize : intervalSize * 1000);
          const selectedTrades = normalizedTrades.filter(item => {
            if (item.side !== trade.side) return false;
            const itemTimeMs = normalizeTradeTimeMs(item.time);
            return itemTimeMs >= windowStartMs && itemTimeMs < windowEndMs;
          });

          const seen = new Set<string>();
          const uniqueTrades = selectedTrades.filter(item => {
            const key = `${item.tid}_${item.time}_${item.px}_${item.sz}_${item.side}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

          // 点击标记时显示详情弹窗（展示该K线时间范围内的同方向订单）
          setTradeDetailModal({
            visible: true,
            trades: uniqueTrades,
            klineData: kline,
          });
          return true;
        },
      });
    });
    tradeTagsRenderKeyRef.current = tradeRenderKey;
  }, [trades, currentInterval, chartInitialized, symbol, klineVersion]);

  const liquidationLevels = useMemo(() => {
    if (
      !liquidationData ||
      !currentPrice ||
      Object.keys(liquidationData).length === 0
    ) {
      return { upper: [], lower: [] } as {
        upper: Array<{ price: number; depth: number }>;
        lower: Array<{ price: number; depth: number }>;
      };
    }

    const sorted = Object.entries(liquidationData)
      .map(([price, depth]) => ({ price: Number(price), depth: Number(depth) }))
      .filter(
        item => Number.isFinite(item.price) && Number.isFinite(item.depth)
      )
      .sort((a, b) => b.price - a.price);

    const upper = sorted
      .filter(item => item.price > currentPrice)
      .sort((a, b) => a.price - b.price);
    const lower = sorted
      .filter(item => item.price < currentPrice)
      .sort((a, b) => b.price - a.price);

    return {
      upper: upper,
      lower: lower,
    };
  }, [liquidationData, currentPrice]);

  const depthLevels = useMemo(() => {
    const empty = { upper: [], lower: [] } as {
      upper: Array<{ price: number; depth: number }>;
      lower: Array<{ price: number; depth: number }>;
    };

    if (!orderBook) return empty;

    const asks = (orderBook.asks || [])
      .map(item => ({ price: Number(item.px), size: Number(item.sz) }))
      .filter(
        item =>
          Number.isFinite(item.price) &&
          Number.isFinite(item.size) &&
          item.size > 0
      )
      .sort((a, b) => a.price - b.price);

    const bids = (orderBook.bids || [])
      .map(item => ({ price: Number(item.px), size: Number(item.sz) }))
      .filter(
        item =>
          Number.isFinite(item.price) &&
          Number.isFinite(item.size) &&
          item.size > 0
      )
      .sort((a, b) => b.price - a.price);

    const bestAsk = asks[0]?.price;
    const bestBid = bids[0]?.price;
    const centerPrice =
      Number.isFinite(bestAsk) && Number.isFinite(bestBid)
        ? (bestAsk + bestBid) / 2
        : Number.isFinite(currentPrice) && currentPrice > 0
          ? currentPrice
          : Number.isFinite(bestAsk)
            ? bestAsk
            : Number.isFinite(bestBid)
              ? bestBid
              : 0;

    const filteredAsks =
      centerPrice > 0 ? asks.filter(item => item.price >= centerPrice) : asks;
    const filteredBids =
      centerPrice > 0 ? bids.filter(item => item.price <= centerPrice) : bids;

    let askCum = 0;
    const askCumLevels = filteredAsks.map(item => {
      askCum += item.size;
      return { price: item.price, depth: askCum };
    });

    let bidCum = 0;
    const bidCumLevels = filteredBids.map(item => {
      bidCum += item.size;
      return { price: item.price, depth: bidCum };
    });

    const askTotal = askCumLevels[askCumLevels.length - 1]?.depth || 1;
    const bidTotal = bidCumLevels[bidCumLevels.length - 1]?.depth || 1;

    const upper = askCumLevels.map(item => ({
      price: item.price,
      depth: item.depth / askTotal,
    }));
    const lower = bidCumLevels.map(item => ({
      price: item.price,
      depth: item.depth / bidTotal,
    }));

    return { upper, lower };
  }, [orderBook, currentPrice]);

  const depthCenterPrice = useMemo(() => {
    const asks = (orderBook?.asks || [])
      .map(item => Number(item.px))
      .filter(v => Number.isFinite(v))
      .sort((a, b) => a - b);
    const bids = (orderBook?.bids || [])
      .map(item => Number(item.px))
      .filter(v => Number.isFinite(v))
      .sort((a, b) => b - a);

    const bestAsk = asks[0];
    const bestBid = bids[0];
    if (Number.isFinite(bestAsk) && Number.isFinite(bestBid)) {
      return (bestAsk + bestBid) / 2;
    }
    if (Number.isFinite(currentPrice) && currentPrice > 0) return currentPrice;
    if (Number.isFinite(bestAsk)) return bestAsk;
    if (Number.isFinite(bestBid)) return bestBid;
    return 0;
  }, [orderBook, currentPrice]);

  useEffect(() => {
    if (!chartRef.current || !chartInitialized) return;
    cleanupLegacyLiquidationOverlay(chartRef.current);
  }, [chartInitialized, symbol]);

  useEffect(() => {
    if (!chartRef.current || !chartInitialized) return;
    const source =
      rawKlineDataRef.current.length > 0
        ? rawKlineDataRef.current
        : klineDataRef.current;
    const latestTimestamp =
      source.length > 0
        ? source[source.length - 1].timestamp
        : Math.floor(Date.now() / 1000);

    syncLiquidationPriceChart({
      chart: chartRef.current,
      show: showLiquidationPriceChart,
      currentPrice,
      levels: liquidationLevels,
      latestTimestamp,
      renderKeyRef: liquidationPriceRenderKeyRef,
    });
  }, [
    chartInitialized,
    liquidationLevels,
    currentPrice,
    showLiquidationPriceChart,
    mainIndicatorKeys,
    subIndicatorKeys,
    candleStyleKey,
    currentInterval,
    klineVersion,
    symbol,
    chartResizeVersion,
  ]);

  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container || !chartRef.current || !chartInitialized) return;

    const hideHover = () => setLiquidationHover(null);

    const handleMove = (event: MouseEvent) => {
      if (!showLiquidationPriceChart) {
        hideHover();
        return;
      }

      const upper = sampleLiquidationPoints(liquidationLevels.upper || []);
      const lower = sampleLiquidationPoints(liquidationLevels.lower || []);
      if (upper.length === 0 && lower.length === 0) {
        hideHover();
        return;
      }

      const rect = container.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;

      const candlePane = chartRef.current
        ?.getDrawPaneById?.("candle_pane")
        ?.getBounding?.();
      const paneLeft = Number(candlePane?.left ?? 0);
      const paneTop = Number(candlePane?.top ?? 0);
      const paneWidth = Number(candlePane?.width ?? rect.width);
      const paneHeight = Number(candlePane?.height ?? rect.height);
      const axisRight = paneLeft + paneWidth;
      const usableWidth = Math.min(
        paneWidth * LIQUIDATION_STACK_MAX_WIDTH_RATIO,
        LIQUIDATION_STACK_MAX_WIDTH_PX
      );

      const LIQUIDATION_HOVER_MIN_WIDTH_PX = 64;
      const LIQUIDATION_HOVER_Y_PADDING_PX = 6;
      const LIQUIDATION_HOVER_RIGHT_PADDING_PX = 18;
      const LIQUIDATION_HOVER_LEFT_PADDING_PX = 8;
      const LIQUIDATION_HOVER_AXIS_EXTRA_HIT_PX = 40;

      if (
        mouseX < paneLeft ||
        mouseX >
          axisRight +
            LIQUIDATION_HOVER_RIGHT_PADDING_PX +
            LIQUIDATION_HOVER_AXIS_EXTRA_HIT_PX ||
        mouseY < paneTop ||
        mouseY > paneTop + paneHeight
      ) {
        hideHover();
        return;
      }

      const globalMaxDepth = Math.max(
        ...upper.map(item => Math.max(item.depth, 0)),
        ...lower.map(item => Math.max(item.depth, 0)),
        0
      );
      if (globalMaxDepth <= 0) {
        hideHover();
        return;
      }

      const getY = (price: number) => {
        const pixel = chartRef.current?.convertToPixel(
          { value: price },
          { paneId: "candle_pane", absolute: true }
        ) as { y?: number } | undefined;
        return Number(pixel?.y);
      };

      const hitTestSide = (points: Array<{ price: number; depth: number }>) => {
        const sorted = [...points].sort((a, b) => a.price - b.price);
        for (let i = 0; i < sorted.length; i += 1) {
          const item = sorted[i];
          const depth = Math.max(item.depth, 0);
          if (depth <= 0) continue;

          const prevY = i > 0 ? getY(sorted[i - 1].price) : undefined;
          const curY = getY(item.price);
          const nextY =
            i < sorted.length - 1 ? getY(sorted[i + 1].price) : undefined;

          if (!Number.isFinite(curY)) continue;

          let top = Number.isFinite(prevY)
            ? ((prevY as number) + curY) / 2
            : curY - Math.abs(((nextY as number) ?? curY) - curY) / 2;
          let bottom = Number.isFinite(nextY)
            ? (curY + (nextY as number)) / 2
            : curY + Math.abs(curY - ((prevY as number) ?? curY)) / 2;

          if (bottom < top) {
            const t = top;
            top = bottom;
            bottom = t;
          }

          const ratio = Math.min(depth / globalMaxDepth, 1);
          const widthRatio = Math.pow(ratio, LIQUIDATION_BAR_WIDTH_GAMMA);
          const barWidth = Math.max(
            LIQUIDATION_BAR_MIN_WIDTH_PX,
            widthRatio * usableWidth
          );
          const interactiveWidth = Math.max(
            barWidth,
            LIQUIDATION_HOVER_MIN_WIDTH_PX
          );
          const left =
            axisRight - interactiveWidth - LIQUIDATION_HOVER_LEFT_PADDING_PX;
          const right = axisRight + LIQUIDATION_HOVER_RIGHT_PADDING_PX;
          const hitTop = top - LIQUIDATION_HOVER_Y_PADDING_PX;
          const hitBottom = bottom + LIQUIDATION_HOVER_Y_PADDING_PX;

          if (
            mouseX >= left &&
            mouseX <= right &&
            mouseY >= hitTop &&
            mouseY <= hitBottom
          ) {
            return item;
          }
        }
        return null;
      };

      const hit = hitTestSide(upper) || hitTestSide(lower);
      if (!hit) {
        hideHover();
        return;
      }

      setLiquidationHover({
        x: Math.min(mouseX + 12, rect.width - 170),
        y: Math.max(mouseY - 12, 8),
        price: hit.price,
        depth: hit.depth,
      });
    };

    container.addEventListener("mousemove", handleMove);
    container.addEventListener("mouseleave", hideHover);

    return () => {
      container.removeEventListener("mousemove", handleMove);
      container.removeEventListener("mouseleave", hideHover);
    };
  }, [
    chartInitialized,
    liquidationLevels,
    showLiquidationPriceChart,
    chartResizeVersion,
  ]);

  useEffect(() => {
    if (!chartRef.current || !chartInitialized) return;
    const source =
      rawKlineDataRef.current.length > 0
        ? rawKlineDataRef.current
        : klineDataRef.current;
    const latestTimestamp =
      source.length > 0
        ? source[source.length - 1].timestamp
        : Math.floor(Date.now() / 1000);

    syncLiquidationDepthChart({
      chart: chartRef.current,
      show: showLiquidationDepthChart,
      currentPrice: depthCenterPrice,
      levels: depthLevels,
      latestTimestamp,
      renderKeyRef: liquidationDepthRenderKeyRef,
    });

    if (showLiquidationDepthChart) {
      console.debug("[DepthChart] sync render", {
        symbol,
        latestTimestamp,
        depthUpperCount: depthLevels.upper.length,
        depthLowerCount: depthLevels.lower.length,
        depthCenterPrice,
      });
    }
  }, [
    chartInitialized,
    depthLevels,
    depthCenterPrice,
    showLiquidationDepthChart,
    currentInterval,
    klineVersion,
    symbol,
    chartResizeVersion,
  ]);

  const handleIndicatorReset = () => {
    if (indicatorTabKey === "sub") {
      const defaults = SUB_INDICATOR_OPTIONS.reduce(
        (acc, item) => {
          const params = buildDefaultParams(item.calcParams);
          if (params.length) {
            acc[item.key] = {
              calcParams: params,
              enabled: getDefaultEnabled(item.key, params.length),
              widths: params.map(() => 1),
              colors: params.map((_, lineIndex) =>
                getIndicatorColor(item.key, lineIndex, 0)
              ),
            };
          }
          return acc;
        },
        {} as Record<
          string,
          {
            calcParams?: number[];
            enabled?: boolean[];
            colors?: string[];
            widths?: number[];
          }
        >
      );
      setIndicatorConfigs(prev => ({
        ...prev,
        ...defaults,
      }));
      return;
    }

    const defaults = MAIN_INDICATOR_OPTIONS.reduce(
      (acc, item) => {
        const params = buildDefaultParams(item.calcParams);
        if (params.length) {
          acc[item.key] = {
            calcParams: params,
            enabled: getDefaultEnabled(item.key, params.length),
            widths: params.map(() => 1),
            colors: params.map((_, lineIndex) =>
              getIndicatorColor(item.key, lineIndex, 0)
            ),
          };
        }
        return acc;
      },
      {} as Record<
        string,
        {
          calcParams?: number[];
          enabled?: boolean[];
          colors?: string[];
          widths?: number[];
        }
      >
    );
    setIndicatorConfigs(prev => ({
      ...prev,
      ...defaults,
    }));
  };

  return (
    <div className="flex h-[400px] w-full flex-col gap-1 md:h-full lg:min-w-[500px]">
      {/* 主图表区域 */}
      <div className="bg-bg-primary border-border-primary flex h-10 items-center justify-between gap-2 border-y px-3">
        {/* 时间周期切换 */}
        <div className="flex flex-1 gap-2 overflow-x-auto">
          {timeIntervals.map(interval => (
            <span
              key={interval.value}
              onClick={() => setCurrentInterval(interval.value)}
              className={`text-fs12 cursor-pointer font-medium ${
                currentInterval === interval.value
                  ? "text-primary"
                  : "text-gray-400 hover:text-gray-300"
              }`}
            >
              {interval.label}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <Popover
            trigger={["click"]}
            placement="bottomRight"
            open={candleStylePopoverOpen}
            onOpenChange={setCandleStylePopoverOpen}
            content={
              <div className="flex flex-col gap-1">
                {CANDLE_STYLE_OPTIONS.map(item => (
                  <div
                    key={item.key}
                    className={`cursor-pointer rounded px-2 py-1 text-xs ${
                      candleStyleKey === item.key
                        ? "bg-bg-secondary text-primary"
                        : "hover:bg-bg-secondary text-gray-300"
                    }`}
                    onClick={() => {
                      setCandleStyleKey(item.key);
                      setCandleStylePopoverOpen(false);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-fs12 text-white/80">
                        {item.icon}
                      </span>
                      <span>{t(item.labelKey)}</span>
                    </div>
                  </div>
                ))}
              </div>
            }
          >
            <div
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-white opacity-80 hover:bg-white/10 hover:opacity-100"
              title={t("kline.chart.candleShape")}
            >
              {selectedCandleStyle?.icon || KLINE_STYLE_ICONS.Candles}
            </div>
          </Popover>

          <div
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-white opacity-80 hover:bg-white/10 hover:opacity-100"
            title={t("kline.chart.indicators")}
            onClick={() => setIndicatorModalOpen(true)}
          >
            <BarChartOutlined className="text-fs12" />
          </div>
        </div>
      </div>

      {/* K线图表 */}
      <div
        className="bg-bg-primary relative flex w-full flex-1 overflow-hidden"
        ref={chartContainerRef}
      >
        {/* 加载动画 */}
        {isLoadingData && (
          <div className="bg-bg-primary/80 absolute inset-0 z-50 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="border-primary h-10 w-10 animate-spin rounded-full border-4 border-t-transparent"></div>
              <div className="text-text-secondary text-sm">
                {t("common.loading")}
              </div>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center">
          <div className="group me-15 mb-25 flex items-center gap-1 opacity-20">
            <img src="/Logo.svg" alt="Bestrader" className="h-10 w-10" />
            <h1 className="text-fs36 text-primary ms-2 font-bold tracking-tight">
              Bestrader
            </h1>
          </div>
        </div>

        {liquidationHover && (
          <div
            className="bg-bg-secondary/90 border-border-primary pointer-events-none absolute z-50 rounded border px-2 py-1 text-xs text-white shadow"
            style={{
              left: `${liquidationHover.x}px`,
              top: `${liquidationHover.y}px`,
            }}
          >
            <div>
              {t("kline.chart.liquidationPrice")}：
              {formatPrice(liquidationHover.price)}
            </div>
            <div>
              {t("kline.chart.liquidationValue")}：
              {formatAmount(liquidationHover.depth)}
            </div>
          </div>
        )}
        {/* 左侧绘图工具栏 */}
        <KLineDrawingToolbar
          chartRef={chartRef}
          collapsed={toolbarCollapsed}
          symbol={symbol}
        />

        {/* 展开/收起工具栏按钮 */}
        <div
          className="border-border-primary bg-bg-secondary absolute z-999 flex h-8 w-3 cursor-pointer items-center justify-center rounded border opacity-80 hover:opacity-100"
          onClick={() => setToolbarCollapsed(!toolbarCollapsed)}
          title={
            toolbarCollapsed
              ? t("kline.toolbar.expand")
              : t("kline.toolbar.collapse")
          }
          style={{
            left: toolbarCollapsed ? "0px" : "40px",
            bottom: "40px",
          }}
        >
          {toolbarCollapsed ? (
            <RightOutlined className="text-fs12 text-white" />
          ) : (
            <LeftOutlined className="text-fs12 text-white" />
          )}
        </div>

        {/* 返回最新K线按钮 */}
        {showScrollButton && (
          <div
            className="border-border-primary bg-bg-secondary absolute right-20 bottom-10 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded border opacity-80 hover:opacity-100"
            onClick={scrollToLatest}
            title={t("kline.chart.backToLatest")}
          >
            <DoubleRightOutlined className="text-fs12 text-white" />
          </div>
        )}

        {/* Y轴重置按钮 */}
        {isYAxisScaled && (
          <div
            className="border-border-primary bg-bg-secondary absolute right-2 bottom-10 z-99 flex h-6 w-6 cursor-pointer items-center justify-center rounded border opacity-80 hover:opacity-100"
            onClick={resetYAxis}
            title={t("kline.chart.resetZoom")}
          >
            <UndoOutlined className="text-fs12 text-white" />
          </div>
        )}

        {/* 设置按钮 */}
        <Popover
          content={
            <div className="flex flex-col gap-3">
              <div className="text-fs12 text-gray-400">
                {t("kline.chart.priceLabel")}
              </div>
              <Checkbox
                checked={showLiquidationPriceChart}
                onChange={e => setShowLiquidationPriceChart(e.target.checked)}
              >
                <span className="text-fs12">
                  {t("kline.chart.liquidationPriceChart", {
                    defaultValue: "清算图",
                  })}
                </span>
              </Checkbox>
              <Checkbox
                checked={showLiquidationDepthChart}
                onChange={e => setShowLiquidationDepthChart(e.target.checked)}
              >
                <span className="text-fs12">
                  {t("kline.chart.liquidationDepthChart", {
                    defaultValue: "深度图",
                  })}
                </span>
              </Checkbox>
              <Checkbox
                checked={showDiff}
                onChange={e => setShowDiff(e.target.checked)}
              >
                <span className="text-fs12">{t("kline.chart.priceDiff")}</span>
              </Checkbox>
              <Checkbox
                checked={showPercentage}
                onChange={e => setShowPercentage(e.target.checked)}
              >
                <span className="text-fs12">{t("kline.chart.percentage")}</span>
              </Checkbox>
              <Checkbox
                checked={showCountdown}
                onChange={e => setShowCountdown(e.target.checked)}
              >
                <span className="text-fs12">{t("kline.chart.countdown")}</span>
              </Checkbox>
              <Checkbox
                checked={useLeverage}
                onChange={e => setUseLeverage(e.target.checked)}
              >
                <span className="text-fs12">
                  {t("kline.chart.leverage")} ({jotaiLeverage}x)
                </span>
              </Checkbox>
              <div className="text-fs12 border-border-primary border-t pt-2 text-gray-400">
                {t("kline.chart.tradingLines")}
              </div>
              <Checkbox
                checked={showPositionLine}
                onChange={e => setShowPositionLine(e.target.checked)}
              >
                <span className="text-fs12">
                  {t("kline.chart.positionLine")}
                </span>
              </Checkbox>
              <Checkbox
                checked={showLimitLine}
                onChange={e => setShowLimitLine(e.target.checked)}
              >
                <span className="text-fs12">{t("kline.chart.limitLine")}</span>
              </Checkbox>
              <Checkbox
                checked={showTPSLLines}
                onChange={e => setShowTPSLLines(e.target.checked)}
              >
                <span className="text-fs12">{t("kline.chart.tpslLines")}</span>
              </Checkbox>
              <Checkbox
                checked={showLiquidationLine}
                onChange={e => setShowLiquidationLine(e.target.checked)}
              >
                <span className="text-fs12">
                  {t("kline.chart.liquidationLine")}
                </span>
              </Checkbox>
            </div>
          }
          trigger={["hover", "click"]}
          placement="topRight"
          open={popoverVisible}
          onOpenChange={setPopoverVisible}
        >
          <div
            className="border-border-primary bg-bg-secondary hover:text-primary absolute right-2 bottom-2 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded border text-white opacity-80 hover:opacity-100"
            title={t("kline.chart.settings")}
          >
            <SettingOutlined className="text-fs12" />
          </div>
        </Popover>
      </div>

      <IndicatorSettingsModal
        open={indicatorModalOpen}
        onClose={() => setIndicatorModalOpen(false)}
        isMobile={isMobile}
        indicatorTabKey={indicatorTabKey}
        setIndicatorTabKey={setIndicatorTabKey}
        mainIndicatorKeys={mainIndicatorKeys}
        setMainIndicatorKeys={setMainIndicatorKeys}
        subIndicatorKeys={subIndicatorKeys}
        setSubIndicatorKeys={setSubIndicatorKeys}
        maxIndicators={MAX_INDICATORS}
        renderIndicatorTab={renderIndicatorTab}
        mainIndicatorOptions={MAIN_INDICATOR_OPTIONS}
        subIndicatorOptions={SUB_INDICATOR_OPTIONS}
        activeMainIndicatorKey={activeMainIndicatorKey}
        setActiveMainIndicatorKey={setActiveMainIndicatorKey}
        activeSubIndicatorKey={activeSubIndicatorKey}
        setActiveSubIndicatorKey={setActiveSubIndicatorKey}
        onReset={handleIndicatorReset}
        t={t}
      />

      {/* 浮动编辑工具栏 */}
      {selectedOverlayName === "simpleAnnotation" ? (
        <TextAnnotationToolbar
          visible={editToolbarVisible}
          position={editToolbarPosition}
          overlayId={selectedOverlayId}
          chartRef={chartRef}
          onClose={() => setEditToolbarVisible(false)}
        />
      ) : (
        <OverlayEditToolbar
          visible={editToolbarVisible}
          position={editToolbarPosition}
          overlayId={selectedOverlayId}
          chartRef={chartRef}
          onClose={() => setEditToolbarVisible(false)}
        />
      )}

      {/* 买卖点详情弹窗 */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <span
              className={
                tradeDetailModal.trades[0]?.side === "B"
                  ? "text-green-500"
                  : "text-red-500"
              }
            >
              {tradeDetailModal.trades[0]?.side === "B"
                ? t("trading.buy")
                : t("trading.sell")}
            </span>
            <span>{t("futures.tradeDetail")}</span>
          </div>
        }
        open={tradeDetailModal.visible}
        onCancel={() =>
          setTradeDetailModal({ visible: false, trades: [], klineData: null })
        }
        footer={null}
        width={480}
      >
        {tradeDetailModal.trades.length > 0 && tradeDetailModal.klineData && (
          <div className="space-y-4">
            {/* 交易信息 */}
            <div className="bg-bg-secondary rounded-lg p-4">
              <div className="text-text-secondary mb-3 text-sm">
                {t("futures.tradeInfo")}
              </div>
              <div className="space-y-2">
                <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {tradeDetailModal.trades.map((item, index) => (
                    <div
                      key={`${item.tid}_${item.time}_${item.px}_${index}`}
                      className="border-border-primary flex flex-col gap-3 border-b pb-3 text-sm md:flex-row md:items-center md:justify-between"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="text-text-tertiary text-xs">
                          {t("futures.price")}
                        </span>
                        <span
                          className={`font-medium ${
                            item.side === "B"
                              ? "text-green-500"
                              : "text-red-500"
                          }`}
                        >
                          ${formatPrice(parseFloat(item.px))}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1 md:text-right">
                        <span className="text-text-tertiary text-xs">
                          {t("futures.amount")}
                        </span>
                        <span className="text-text-primary">
                          {String(item.sz)}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1 md:text-right">
                        <span className="text-text-tertiary text-xs">
                          {t("futures.time")}
                        </span>
                        <span className="text-text-primary text-xs">
                          {new Date(
                            normalizeTradeTimeMs(item.time)
                          ).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* K线信息 */}
            <div className="bg-bg-secondary rounded-lg p-4">
              <div className="text-text-secondary mb-3 text-sm">
                {t("futures.klineInfo")}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-text-tertiary text-sm">
                    {t("futures.open")}
                  </span>
                  <span className="text-text-primary">
                    ${formatPrice(tradeDetailModal.klineData.open)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-tertiary text-sm">
                    {t("futures.high")}
                  </span>
                  <span className="text-green-500">
                    ${formatPrice(tradeDetailModal.klineData.high)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-tertiary text-sm">
                    {t("futures.low")}
                  </span>
                  <span className="text-red-500">
                    ${formatPrice(tradeDetailModal.klineData.low)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-tertiary text-sm">
                    {t("futures.close")}
                  </span>
                  <span className="text-text-primary">
                    ${formatPrice(tradeDetailModal.klineData.close)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-tertiary text-sm">
                    {t("futures.volume")}
                  </span>
                  <span className="text-text-primary">
                    {formatAmount(tradeDetailModal.klineData.volume || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-tertiary text-sm">
                    {t("futures.time")}
                  </span>
                  <span className="text-text-primary">
                    {new Date(
                      tradeDetailModal.klineData.timestamp
                    ).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
