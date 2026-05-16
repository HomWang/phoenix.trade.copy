import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { useParams, Navigate } from "react-router-dom";
import { App, Drawer, Tabs, Button, Select } from "antd";
import { DownOutlined, RightOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useAtom, useAtomValue } from "jotai";
import { ResponsiveGridLayout } from "react-grid-layout";
import {
  layoutSettingsOpenAtom,
  selectedExchangeAtom,
} from "@/stores/settings";
import { getAsterTickers } from "@/services/aster";
import { wsManager } from "@/services/websocket";
import { useFuturesWebSocket } from "@/hooks/useFuturesWebSocket";
import { useWebSocketSubscription } from "@/hooks/useWebSocketSubscription";
import { useMetaAndAssetCtxs, useUserFills } from "@/services/hyperliquid";
import { debounce } from "@/utils/memoryOptimization";
import CoinSelectDropdown from "../components/business/CoinSelectDropdown";
import FuturesDataTabs from "../components/business/FuturesDataTabs";
import ConnectionStatus from "../components/business/ConnectionStatus";
import TradingPanel from "../components/business/TradingPanel";
import OrderBook from "../components/business/OrderBook";
import RecentTrades from "../components/business/RecentTrades";
import TraderList from "../components/business/TraderList";
import TPSLModal from "../components/business/TPSLModal";
import AccountInfo from "../components/business/AccountInfo";
import { lazy, Suspense } from "react";

// 懒加载KLineChart组件（较大的图表库）
const KLineChart = lazy(() => import("../components/business/KLineChart"));
import type { Trade, OrderBookLevel } from "@/types/hyperliquid";
import { formatAmount, formatPrice } from "@/utils/format";
import { getCompareColorClass, getSignColorClass } from "@/utils/colors";
import { useAccount } from "wagmi";
import { usePositionBySymbol } from "@/hooks/usePositionBySymbol";
import { useExchangeBalance } from "@/hooks/useExchangeBalance";
import {
  useLimitClose,
  useMarketClose,
  useReversePosition,
  useCreateOrder,
} from "@/services/api";
import { getTradeStats } from "@/services/futures";
import { isLoggedInAtom } from "@/stores";

type GridLayoutItem = {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
};

type Layouts = Record<string, GridLayoutItem[]>;

type PresetKey = "default" | "custom";

// 默认布局配置 - 作为常量定义以优化 SSR 性能和 Lighthouse 评分
const DEFAULT_LAYOUTS: Layouts = {
  lg: [
    { i: "chart", x: 0, y: 0, w: 8, h: 19, minW: 6, minH: 8 },
    { i: "orderbook", x: 8, y: 0, w: 2, h: 19, minW: 2, minH: 8 },
    { i: "trade", x: 10, y: 0, w: 2, h: 19, minW: 2, minH: 8 },
    { i: "tabs", x: 0, y: 19, w: 10, h: 15, minW: 6, minH: 8 },
    { i: "account", x: 10, y: 19, w: 2, h: 15, minW: 2, minH: 6 },
  ],
  md: [
    { i: "chart", x: 0, y: 0, w: 6, h: 19, minW: 6, minH: 8 },
    { i: "orderbook", x: 6, y: 0, w: 3, h: 19, minW: 3, minH: 8 },
    { i: "trade", x: 9, y: 0, w: 3, h: 19, minW: 3, minH: 8 },
    { i: "tabs", x: 0, y: 19, w: 9, h: 15, minW: 6, minH: 8 },
    { i: "account", x: 9, y: 19, w: 3, h: 15, minW: 3, minH: 6 },
  ],
};

interface CoinData {
  name: string;
  maxLeverage: number;
  markPrice: string;
  markPriceRaw: number;
  volume24h: string;
  volume24hRaw: number;
  change24h: string;
  change24hRaw: number;
  fundingRate: string;
  fundingRateRaw: number;
  openInterest: string;
}

export default function Futures() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { symbol } = useParams<{ symbol: string }>() as { symbol: string };
  const selectedExchange = useAtomValue(selectedExchangeAtom);
  const [layoutDrawerOpen, setLayoutDrawerOpen] = useAtom(
    layoutSettingsOpenAtom
  );
  const { address } = useAccount();
  const { balance, loading: balanceLoading } = useExchangeBalance();
  // 检查登录状态
  const isLoggedIn = useAtomValue(isLoggedInAtom);

  // 如果没有 symbol 参数，重定向到 BTC
  if (!symbol) {
    return <Navigate to="/futures/BTC" replace />;
  }

  // 跳转前取消当前 symbol 的订阅，防止 ws 残留
  // WebSocket 现在由 Hook 统一管理，无需手动维护 wsRef

  // 组件卸载时的全局清理
  useEffect(() => {
    return () => {
      // 清理全局函数，防止内存泄漏
      delete window.onPositionTPSLSettings;
      delete window.onPositionLimitClose;
      delete window.onPositionMarketClose;
      delete window.onPositionReverse;
      delete window.setTradingLimitPrice;

      // WebSocket 连接现在由 Hook 统一管理，无需手动清理连接
    };
  }, []);

  // 状态更新现在由 useFuturesWebSocket Hook 统一管理

  // 取消订阅现在由 useFuturesWebSocket Hook 自动管理

  // 币种列表数据
  const [coinList, setCoinList] = useState<CoinData[]>([]);
  const prevDayPxMapRef = useRef<Record<string, number>>({});
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [traderDrawerVisible, setTraderDrawerVisible] = useState(false);

  // 使用 react-query 获取币种元数据（仅 Hyperliquid）
  const { data: metaAndAssetCtxsData } = useMetaAndAssetCtxs(
    selectedExchange === "hyperliquid"
  );

  // H5 K线折叠状态
  const [klineExpanded, setKlineExpanded] = useState(false);
  // H5 左侧tabs状态 (orderbook/trades)
  const [leftTabActive, setLeftTabActive] = useState<"orderbook" | "trades">(
    "orderbook"
  );
  const [liquidationData, setLiquidationData] = useState<
    Record<string, number> | undefined
  >(undefined);

  // 交易 mutation hooks
  const limitCloseMutation = useLimitClose();
  const marketCloseMutation = useMarketClose();
  const reversePositionMutation = useReversePosition();
  const createOrderMutation = useCreateOrder();

  const getPositionActionMessageKey = (action: string, symbol: string) =>
    `position-${action}-${symbol}`;

  const showPositionActionLoading = (action: string, symbol: string) => {
    const key = getPositionActionMessageKey(action, symbol);
    message.loading({ content: t("futures.submittingOrder"), key });
    return key;
  };

  const showPositionActionSuccess = (key: string, successKey: string) => {
    message.success({ content: t(successKey), key });
  };

  const showPositionActionError = (key: string, errorKey: string) => {
    message.error({ content: t(errorKey), key });
  };

  // 左侧tabs items
  const leftTabItems = [
    {
      key: "orderbook",
      label: (
        <div className="phone:text-sm! text-fs12">{t("futures.orderBook")}</div>
      ),
    },
    {
      key: "trades",
      label: (
        <div className="phone:text-sm! text-fs12">
          {t("futures.recentTrades")}
        </div>
      ),
    },
  ];

  const layoutStorageKey = "futures-grid-layouts";

  const normalizeLayouts = useCallback((layouts: Layouts): Layouts => {
    const normalizeList = (
      list: GridLayoutItem[] | undefined,
      fallback: GridLayoutItem[]
    ) => {
      if (!Array.isArray(list) || list.length === 0) {
        return fallback;
      }

      const fallbackMap = new Map(fallback.map(item => [item.i, item]));
      const normalized = list.map(item => {
        const fallbackItem = fallbackMap.get(item.i);
        const w =
          typeof item.w === "number" && item.w > 0 ? item.w : fallbackItem?.w;
        const h =
          typeof item.h === "number" && item.h > 0 ? item.h : fallbackItem?.h;
        const x = typeof item.x === "number" ? item.x : (fallbackItem?.x ?? 0);
        const y = typeof item.y === "number" ? item.y : (fallbackItem?.y ?? 0);

        if (typeof w !== "number" || typeof h !== "number") {
          return fallbackItem ?? item;
        }

        return {
          ...fallbackItem,
          ...item,
          w,
          h,
          x,
          y,
        } as GridLayoutItem;
      });

      const existing = new Set(normalized.map(item => item.i));
      fallback.forEach(item => {
        if (!existing.has(item.i)) {
          normalized.push(item);
        }
      });

      return normalized;
    };

    return {
      lg: normalizeList(layouts.lg, DEFAULT_LAYOUTS.lg),
      md: normalizeList(layouts.md, DEFAULT_LAYOUTS.md),
    };
  }, []);

  const [customLayouts, setCustomLayouts] = useState<Layouts>(() => {
    if (typeof window === "undefined") return DEFAULT_LAYOUTS;
    try {
      const stored = window.localStorage.getItem(layoutStorageKey);
      if (!stored) return DEFAULT_LAYOUTS;
      const parsed = JSON.parse(stored) as unknown;
      if (
        parsed &&
        typeof parsed === "object" &&
        "custom" in parsed &&
        typeof (parsed as { custom?: unknown }).custom === "object" &&
        (parsed as { custom?: Layouts }).custom
      ) {
        return normalizeLayouts((parsed as { custom: Layouts }).custom);
      }
    } catch (error) {
      console.warn("Failed to parse custom grid layout:", error);
    }
    return DEFAULT_LAYOUTS;
  });

  const layoutPresets = useMemo<Record<PresetKey, Layouts>>(
    () => ({
      default: DEFAULT_LAYOUTS,
      custom: customLayouts,
    }),
    [customLayouts]
  );

  const [activePreset, setActivePreset] = useState<PresetKey>(() => {
    if (typeof window === "undefined") return "default";
    try {
      const stored = window.localStorage.getItem(layoutStorageKey);
      if (!stored) return "default";
      const parsed = JSON.parse(stored) as unknown;
      if (
        parsed &&
        typeof parsed === "object" &&
        "preset" in parsed &&
        typeof (parsed as { preset?: unknown }).preset === "string"
      ) {
        const preset = (parsed as { preset?: string }).preset as PresetKey;
        if (preset in layoutPresets) {
          return preset;
        }
      }
    } catch (error) {
      console.warn("Failed to parse stored grid preset:", error);
    }
    return "default";
  });

  const [gridLayouts, setGridLayouts] = useState<Layouts>(() => {
    if (typeof window === "undefined") return DEFAULT_LAYOUTS;
    try {
      const stored = window.localStorage.getItem(layoutStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as
          | { preset?: string; layouts?: Layouts }
          | Layouts;
        if ("layouts" in parsed && parsed.layouts) {
          return normalizeLayouts({
            ...DEFAULT_LAYOUTS,
            ...parsed.layouts,
          } as Layouts);
        }
        return normalizeLayouts({ ...DEFAULT_LAYOUTS, ...parsed } as Layouts);
      }
    } catch (error) {
      console.warn("Failed to parse stored grid layouts:", error);
    }
    return DEFAULT_LAYOUTS;
  });

  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const [gridWidth, setGridWidth] = useState(1200);
  const [isGridLayoutReady, setIsGridLayoutReady] = useState(false);
  const triggerChartResize = useMemo(
    () =>
      debounce(() => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("resize"));
        }
      }, 50),
    []
  );

  useEffect(() => {
    const container = gridContainerRef.current;
    if (!container) return;

    const updateWidth = () => {
      const nextWidth = container.offsetWidth || 1200;
      setGridWidth(Math.max(1, nextWidth));
    };

    updateWidth();

    // 标记 GridLayout 已准备就绪
    if (!isGridLayoutReady) {
      setIsGridLayoutReady(true);
    }

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(entries => {
        for (const entry of entries) {
          const width = entry.contentRect?.width;
          if (typeof width === "number") {
            setGridWidth(Math.max(1, width));
          }
        }
      });

      observer.observe(container);
      return () => observer.disconnect();
    }

    const handleResize = () => updateWidth();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isGridLayoutReady]);

  useEffect(() => {
    triggerChartResize();
  }, [layoutDrawerOpen, triggerChartResize]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      layoutStorageKey,
      JSON.stringify({
        preset: activePreset,
        layouts: gridLayouts,
        custom: customLayouts,
      })
    );
  }, [gridLayouts, activePreset, customLayouts]);

  const handlePresetChange = useCallback(
    (value: PresetKey) => {
      if (!layoutPresets[value]) return;
      setActivePreset(value);
      setGridLayouts(normalizeLayouts(layoutPresets[value]));
      triggerChartResize();
      message.success(t("futures.layoutApplied"));
    },
    [layoutPresets, message, normalizeLayouts, triggerChartResize, t]
  );

  const handleSaveCustomLayout = useCallback(() => {
    setCustomLayouts(normalizeLayouts(gridLayouts));
    setActivePreset("custom");
    triggerChartResize();
    message.success(t("futures.layoutSaved"));
  }, [gridLayouts, message, normalizeLayouts, triggerChartResize, t]);

  const handleResetLayout = useCallback(() => {
    setActivePreset("default");
    setGridLayouts(DEFAULT_LAYOUTS);
    triggerChartResize();
    message.success(t("futures.layoutReset"));
  }, [message, triggerChartResize, t]);

  const renderPanelHeader = useCallback((title: string) => {
    return (
      <div className="drag-handle bg-bg-tertiary border-btn-default flex items-center justify-between border-b px-2 py-1 text-[11px] text-gray-400 select-none">
        <span>{title}</span>
        <span className="text-[10px] text-gray-500">⋮⋮</span>
      </div>
    );
  }, []);

  const preventDrag = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
  }, []);

  // 搜索和排序状态
  const [searchKeyword, setSearchKeyword] = useState("");
  const [sortField, setSortField] = useState<keyof CoinData | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // 加载 Hyperliquid 币种列表
  useEffect(() => {
    if (selectedExchange !== "hyperliquid" || !metaAndAssetCtxsData) return;

    try {
      const data = metaAndAssetCtxsData;

      if (!data || data.length < 2) return;
      const [meta, assetCtxs] = data;
      const universe: any[] = meta?.universe || [];

      const nextList: CoinData[] = universe
        .filter(item => !item.isDelisted)
        .map((item, idx) => {
          const ctx = assetCtxs?.[idx] || {};
          const markPriceRaw = ctx.markPx ? parseFloat(ctx.markPx) : 0;
          const openInterestValue =
            ctx.openInterest && ctx.markPx
              ? parseFloat(ctx.openInterest) * parseFloat(ctx.markPx)
              : null;
          const prevDayPxRaw = ctx.prevDayPx ? parseFloat(ctx.prevDayPx) : 0;
          const changeRaw = markPriceRaw - prevDayPxRaw;
          const changePercent =
            prevDayPxRaw > 0 ? (changeRaw / prevDayPxRaw) * 100 : 0;
          const fundingRateRaw = ctx.funding
            ? parseFloat(ctx.funding) * 100
            : 0;
          const volume24hRaw = ctx.dayNtlVlm ? parseFloat(ctx.dayNtlVlm) : 0;

          return {
            name: item.name,
            maxLeverage:
              typeof item.maxLeverage === "number" ? item.maxLeverage : 1,
            markPrice: ctx.markPx ? formatPrice(ctx.markPx) : "--",
            markPriceRaw,
            volume24h: volume24hRaw
              ? formatAmount(volume24hRaw, "en-US", 2)
              : "--",
            volume24hRaw,
            change24h: prevDayPxRaw
              ? `${changeRaw >= 0 ? "+" : ""}${formatPrice(changeRaw)} / ${changePercent.toFixed(2)}%`
              : "--",
            change24hRaw: changePercent,
            fundingRate: fundingRateRaw ? fundingRateRaw.toFixed(4) : "--",
            fundingRateRaw,
            openInterest:
              openInterestValue !== null
                ? formatPrice(openInterestValue, "en-US", 2)
                : "--",
          };
        });

      prevDayPxMapRef.current = universe.reduce(
        (acc: Record<string, number>, item, idx) => {
          const ctx = assetCtxs?.[idx] || {};
          const prevDayPxRaw = ctx.prevDayPx ? parseFloat(ctx.prevDayPx) : 0;
          acc[item.name] = prevDayPxRaw;
          return acc;
        },
        {}
      );

      setCoinList(nextList);
    } catch (error) {
      console.error("Failed to load Hyperliquid coin list:", error);
    }
  }, [selectedExchange, metaAndAssetCtxsData]);

  // 加载 Aster 币种列表
  useEffect(() => {
    if (selectedExchange !== "aster") return;

    let isCancelled = false;

    const loadAsterCoins = async () => {
      try {
        const result = await getAsterTickers();
        if (!result?.success) return;

        const nextList: CoinData[] = (result.data || []).map(item => {
          const markPriceRaw = item.lastPrice || 0;
          const openRaw = item.openInterest || 0;
          const changeRaw = markPriceRaw - openRaw;
          const changePercent = openRaw > 0 ? (changeRaw / openRaw) * 100 : 0;

          return {
            name: item.baseAsset,
            maxLeverage: 1,
            markPrice: formatPrice(markPriceRaw),
            markPriceRaw,
            volume24h: item.quoteVolume
              ? formatAmount(item.quoteVolume, "en-US", 2)
              : "--",
            volume24hRaw: item.quoteVolume || 0,
            change24h: `${changeRaw >= 0 ? "+" : ""}${formatPrice(changeRaw)} / ${changePercent.toFixed(2)}%`,
            change24hRaw: changePercent,
            fundingRate: "--",
            fundingRateRaw: 0,
            openInterest: item.openInterest
              ? formatPrice(item.openInterest, "en-US", 2)
              : "--",
          };
        });

        if (!isCancelled) {
          setCoinList(nextList);
        }
      } catch (error) {
        console.error("Failed to load Aster coin list:", error);
      }
    };

    loadAsterCoins();

    return () => {
      isCancelled = true;
    };
  }, [selectedExchange]);

  // 订阅全市场中间价，更新币种列表实时价格
  useEffect(() => {
    if (selectedExchange !== "hyperliquid") return;

    const unsubscribe = wsManager.subscribe(
      {
        type: "allMids",
      },
      message => {
        if (message.channel !== "allMids" || !message.data) return;
        const mids = (message.data.mids || message.data) as Record<
          string,
          string
        >;

        setCoinList(prev =>
          prev.map(coin => {
            const mid = mids[coin.name];
            if (!mid) return coin;
            const midValue = parseFloat(mid);
            if (Number.isNaN(midValue)) return coin;

            const prevDayPxRaw = prevDayPxMapRef.current[coin.name] || 0;
            const changeRaw = midValue - prevDayPxRaw;
            const changePercent =
              prevDayPxRaw > 0 ? (changeRaw / prevDayPxRaw) * 100 : 0;

            return {
              ...coin,
              markPrice: formatPrice(mid),
              markPriceRaw: midValue,
              change24h: prevDayPxRaw
                ? `${changeRaw >= 0 ? "+" : ""}${formatPrice(changeRaw)} / ${changePercent.toFixed(2)}%`
                : "--",
              change24hRaw: changePercent,
            };
          })
        );
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [selectedExchange]);

  // 键盘监听：自动打开币种选择并填入字母
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInputField =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      // ESC 键：清空搜索关键词
      if (e.key === "Escape") {
        setSearchKeyword("");
        return;
      }

      // 检查是否按下字母键（a-z 或 A-Z）
      // 排除以下情况：
      // 1. 正在输入框中输入（input, textarea）
      // 2. 按下了 Ctrl、Alt、Meta 等修饰键
      if (
        !isInputField &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        /^[a-zA-Z]$/.test(e.key)
      ) {
        e.preventDefault();
        // 打开下拉框并设置搜索关键词
        setDropdownOpen(true);
        setSearchKeyword(e.key.toLowerCase());
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("keydown", handleKeyDown);
      }
    };
  }, []);

  // 使用 WebSocket Hook 提供的数据，移除重复的状态定义
  // const [orderBook, setOrderBook] = ...  --> 现在由 useFuturesWebSocket 提供
  // const [recentTrades, setRecentTrades] = ...  --> 现在由 useFuturesWebSocket 提供
  // const [currentPrice, setCurrentPrice] = ...  --> 现在由 useFuturesWebSocket 提供
  // const [webData2, setWebData2] = ...  --> 现在由 useFuturesWebSocket 提供

  // 止盈止损弹窗状态
  const [tpslModalOpen, setTpslModalOpen] = useState(false);
  const [tpslPosition, setTpslPosition] = useState<any>(null);

  // 获取真实仓位数据
  const { position: realPosition, loading: positionLoading } =
    usePositionBySymbol(address || null, symbol);

  // K线图数据回调和周期管理
  const klineCallbackRef = useRef<((data: any) => void) | null>(null);
  // 从localStorage读取初始interval，与KLineChart保持一致
  const currentIntervalRef = useRef<string>(
    localStorage.getItem("kline_interval") || "15m"
  );
  const isLoadingInitialDataRef = useRef<boolean>(false);
  const klineDataQueue = useRef<any[]>([]); // 缓存早期到达的K线数据

  // 使用 Futures WebSocket Hook 获取市场数据
  const {
    orderBook,
    recentTrades,
    currentPrice,
    coinStats: futuresCoinStats,
    isConnected,
    webData2,
    updateOrderBook,
    updateInterval,
  } = useFuturesWebSocket({
    symbol,
    exchange: selectedExchange as "hyperliquid" | "aster",
    address,
    onKlineUpdate: (data: any) => {
      if (klineCallbackRef.current) {
        klineCallbackRef.current(data);
      } else {
        // 图表回调还没准备好，缓存数据
        klineDataQueue.current.push(data);
      }
    },
    interval: currentIntervalRef.current,
  });

  useEffect(() => {
    let active = true;
    const fetchLiquidationData = async () => {
      try {
        const result = await getTradeStats(symbol);
        if (!active) return;
        setLiquidationData(result?.data?.liquidation_price ?? undefined);
      } catch {
        if (!active) return;
        setLiquidationData(undefined);
      }
    };

    fetchLiquidationData();
    return () => {
      active = false;
    };
  }, [symbol]);

  const { data: userFills = [] } = useUserFills(address || "") as {
    data: any[];
  };
  const [userFillsWs, setUserFillsWs] = useState<any[]>([]);
  const userFillsAddress =
    selectedExchange === "hyperliquid" ? address || "" : "";

  useWebSocketSubscription(
    { type: "userFills", user: userFillsAddress },
    (message: any) => {
      const data =
        message?.data?.fills || message?.data || message?.fills || message;
      if (!Array.isArray(data)) return;
      setUserFillsWs(prev => {
        const merged = [...data, ...prev];
        const seen = new Set<string>();
        const unique = merged.filter(fill => {
          const tid = String(fill.tid ?? "");
          const time = String(fill.time ?? "");
          const px = String(fill.px ?? "");
          const key = `${tid}_${time}_${px}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        return unique.slice(0, 200);
      });
    },
    [userFillsAddress]
  );

  const chartTrades = useMemo(() => {
    const mapFills = (fills: any[]) =>
      Array.isArray(fills)
        ? fills.map((fill: any, index: number) => {
            const dir = String(fill.dir ?? fill.side ?? "").toLowerCase();
            let side = "B"; // 默认买入
            if (dir === "open long" || dir === "buy") {
              side = "B";
            } else if (dir === "close long" || dir === "sell") {
              side = "S";
            } else if (dir === "open short") {
              side = "S";
            } else if (dir === "close short") {
              side = "B";
            }
            const tidValue = Number(fill.tid);
            return {
              coin: fill.coin || symbol,
              side,
              px: String(fill.px ?? "0"),
              sz: String(fill.sz ?? "0"),
              time: Number(fill.time ?? 0),
              hash: String(fill.hash ?? ""),
              tid: Number.isFinite(tidValue) ? tidValue : index,
              users: [],
            } as Trade;
          })
        : [];

    const merged: Trade[] = [];
    const seen = new Set<string>();
    const pushUnique = (trade: Trade) => {
      const key = `${trade.tid}_${trade.time}_${trade.px}_${trade.side}`;
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(trade);
    };

    mapFills(userFills).forEach(pushUnique);
    mapFills(userFillsWs).forEach(pushUnique);

    return merged.sort((a, b) => b.time - a.time);
  }, [userFills, userFillsWs, symbol]);

  // 交易对统计信息 - 合并 Hook 提供的数据和本地状态
  const [localCoinStats, setLocalCoinStats] = useState({
    szDecimals: -1, // -1 表示未初始化，等待获取真实值
    maxLeverage: 1, // 默认最大杠杆为1
  });

  // 合并来自 Hook 的数据和本地状态
  const coinStats = {
    dayHigh: futuresCoinStats?.dayHigh || "--",
    dayLow: futuresCoinStats?.dayLow || "--",
    volume24h: futuresCoinStats?.volume24h || "--",
    markPrice: futuresCoinStats?.markPrice || "--",
    markPriceRaw: futuresCoinStats?.markPriceRaw || 0,
    openInterest: futuresCoinStats?.openInterest || "--",
    fundingRate: futuresCoinStats?.fundingRate || "--",
    nextFundingTime: futuresCoinStats?.nextFundingTime || 0,
    prevDayPx: futuresCoinStats?.prevDayPx || "--",
    prevDayPxRaw: futuresCoinStats?.prevDayPxRaw || 0,
    szDecimals: futuresCoinStats?.szDecimals ?? localCoinStats.szDecimals,
    maxLeverage: futuresCoinStats?.maxLeverage ?? localCoinStats.maxLeverage,
  };

  // 倒计时状态（强制组件重新渲染）
  const [, setCountdownTick] = useState(0);

  // 计算下次资金费率时间（每小时整点结算）
  const getNextFundingTime = () => {
    const now = Date.now();
    const oneHour = 3600000;
    const currentHour = Math.floor(now / oneHour);
    return (currentHour + 1) * oneHour;
  };

  // 处理排序
  const handleSort = (field: keyof CoinData) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  // 计算下次资金费率时间（每小时整点结算）
  const calculateNextFundingTime = (): number => {
    const now = Date.now();
    const nowUtc = new Date(now);
    const nextTime = new Date(nowUtc);
    nextTime.setUTCMinutes(0, 0, 0);

    if (nextTime.getTime() <= now) {
      nextTime.setUTCHours(nextTime.getUTCHours() + 1);
    }

    return nextTime.getTime();
  };

  // 使用统一的 WebSocket Hook 替代独立连接
  // WebSocket 连接现在由 useFuturesWebSocket Hook 统一管理

  // 订阅管理现在由 useFuturesWebSocket Hook 自动处理

  // 倒计时每秒更新
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownTick(tick => tick + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // 计算 24 小时变化
  const calculate24hChange = (): {
    text: string;
    color: string;
  } => {
    if (coinStats.markPriceRaw === 0 || coinStats.prevDayPxRaw === 0) {
      return { text: "--", color: "text-white" };
    }

    const mark = coinStats.markPriceRaw;
    const prev = coinStats.prevDayPxRaw;
    const change = mark - prev;
    const changePercent = (change / prev) * 100;

    return {
      text: `${change >= 0 ? "+" : ""}${formatPrice(change)} / ${change >= 0 ? "+" : ""}${changePercent.toFixed(2)}%`,
      color: getCompareColorClass(change >= 0),
    };
  };

  // 格式化倒计时
  const formatCountdown = (timestamp: number): string => {
    if (!timestamp || timestamp <= 0) return "--:--:--";

    const now = Date.now();
    const targetTime = timestamp;
    const diff = targetTime - now;

    if (diff <= 0) return "00:00:00";

    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    return `${hours.toString().padStart(2, "0")}:${minutes
      .toString()
      .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  // 挂载持仓操作回调到全局 window
  useEffect(() => {
    // 只在浏览器环境中执行
    if (typeof window === "undefined") return;

    // 添加防重复点击的标记
    let isProcessing = false;

    // 止盈止损设置
    window.onPositionTPSLSettings = async position => {
      if (!address) {
        message.error(t("trader.connectWalletToTrade"));
        return;
      }

      // 打开弹窗
      setTpslPosition(position);
      setTpslModalOpen(true);
    };

    // 限价平仓
    window.onPositionLimitClose = async position => {
      if (!address) {
        message.error(t("trader.connectWalletToTrade"));
        return;
      }

      if (isProcessing) {
        message.warning(t("common.processing"));
        return;
      }

      try {
        isProcessing = true;
        const messageKey = showPositionActionLoading(
          "limitClose",
          position.coin
        );
        // TODO: 打开弹窗让用户输入平仓价格
        // 这里使用当前标记价格作为示例
        await limitCloseMutation.mutateAsync({
          api_key: address,
          order_params: [
            {
              type: "limit",
              symbol: position.coin,
              is_buy: position.side === "long" ? false : true, // 平仓方向相反
              size: 0, // 0 为全平
              reduce_only: true,
              price: position.markPrice,
              tif: "Gtc",
            },
          ],
        });
        showPositionActionSuccess(messageKey, "futures.limitCloseSuccess");
      } catch (error: any) {
        console.error("限价平仓失败:", error);
        showPositionActionError(
          getPositionActionMessageKey("limitClose", position.coin),
          "futures.limitCloseFailed"
        );
      } finally {
        isProcessing = false;
      }
    };

    // 市价平仓
    window.onPositionMarketClose = async position => {
      if (!address) {
        message.error(t("trader.connectWalletToTrade"));
        return;
      }

      if (isProcessing) {
        message.warning(t("common.processing"));
        return;
      }

      try {
        isProcessing = true;
        const messageKey = showPositionActionLoading(
          "marketClose",
          position.coin
        );
        await marketCloseMutation.mutateAsync({
          api_key: address,
          order_params: [
            {
              type: "market",
              symbol: position.coin,
              is_buy: position.side === "long" ? false : true, // 平仓方向相反
              size: 0, // 0 为全平
              reduce_only: true,
            },
          ],
        });
        showPositionActionSuccess(messageKey, "futures.marketCloseSuccess");
      } catch (error: any) {
        console.error("市价平仓失败:", error);
        showPositionActionError(
          getPositionActionMessageKey("marketClose", position.coin),
          "futures.marketCloseFailed"
        );
      } finally {
        isProcessing = false;
      }
    };

    // 反手
    window.onPositionReverse = async position => {
      if (!address) {
        message.error(t("trader.connectWalletToTrade"));
        return;
      }

      if (isProcessing) {
        message.warning(t("common.processing"));
        return;
      }

      try {
        isProcessing = true;
        const messageKey = showPositionActionLoading("reverse", position.coin);
        // 反手需要先平仓，再开相反方向的仓位（数量翻倍）
        await reversePositionMutation.mutateAsync({
          api_key: address,
          order_params: [
            {
              type: "market",
              symbol: position.coin,
              is_buy: position.side === "long" ? false : true, // 先平仓
              size: position.size * 2, // 数量翻倍实现反手
              reduce_only: false,
            },
          ],
        });
        showPositionActionSuccess(messageKey, "futures.reverseSuccess");
      } catch (error: any) {
        console.error("反手失败:", error);
        showPositionActionError(
          getPositionActionMessageKey("reverse", position.coin),
          "futures.reverseFailed"
        );
      } finally {
        isProcessing = false;
      }
    };

    return () => {
      if (typeof window !== "undefined") {
        delete window.onPositionTPSLSettings;
        delete window.onPositionLimitClose;
        delete window.onPositionMarketClose;
        delete window.onPositionReverse;
      }
    };
  }, [t, address]);

  // 处理止盈止损确认
  // 从挂单中提取当前交易对的止盈止损信息
  const enhancedPosition = useMemo(() => {
    if (!realPosition || !webData2) {
      return realPosition;
    }

    const openOrders = webData2?.openOrders || [];

    // 先筛选当前交易对的所有订单 - 尝试多种匹配方式
    let currentSymbolOrders = openOrders.filter(
      (order: any) => order.coin === symbol
    );

    // 如果直接匹配失败，尝试其他可能的格式
    if (currentSymbolOrders.length === 0) {
      currentSymbolOrders = openOrders.filter(
        (order: any) =>
          order.coin === `${symbol}USD` ||
          order.coin === `${symbol}USDT` ||
          order.coin === `${symbol}-USD` ||
          order.coin === `${symbol}-USDT` ||
          order.coin?.toLowerCase() === symbol.toLowerCase() ||
          order.coin?.includes(symbol)
      );
    }

    // 再筛选触发订单（可能是止盈止损）
    const triggerOrders = currentSymbolOrders.filter(
      (order: any) => order.isTrigger || order.triggerPx
    );

    // 对于空头仓位：止盈是买入订单，止损也是买入订单
    // 区分止盈和止损主要看触发价格相对于入场价格的位置

    const takeProfitPrices: number[] = [];
    const stopLossPrices: number[] = [];

    triggerOrders.forEach((order: any) => {
      const triggerPrice = parseFloat(order.triggerPx);
      const entryPrice = realPosition.entryPrice;

      if (realPosition.side === "long") {
        // 多头：止盈触发价 > 入场价，止损触发价 < 入场价
        if (triggerPrice > entryPrice) {
          takeProfitPrices.push(triggerPrice);
        } else if (triggerPrice < entryPrice) {
          stopLossPrices.push(triggerPrice);
        }
      } else {
        // 空头：止盈触发价 < 入场价，止损触发价 > 入场价
        if (triggerPrice < entryPrice) {
          takeProfitPrices.push(triggerPrice);
        } else if (triggerPrice > entryPrice) {
          stopLossPrices.push(triggerPrice);
        }
      }
    });

    const result = {
      ...realPosition,
      takeProfitPrice: takeProfitPrices[0], // 向后兼容，保留第一个
      stopLossPrice: stopLossPrices[0], // 向后兼容，保留第一个
      takeProfitPrices,
      stopLossPrices,
    };

    return result;
  }, [realPosition, webData2, symbol]);

  // 计算当前交易对的限价单数据
  const limitOrders = useMemo(() => {
    if (!webData2) {
      return [];
    }

    const openOrders = webData2?.openOrders ?? [];

    // 先筛选当前交易对的所有订单
    let currentSymbolOrders = openOrders.filter(
      (order: any) => order.coin === symbol
    );

    // 如果直接匹配失败，尝试其他可能的格式
    if (currentSymbolOrders.length === 0) {
      currentSymbolOrders = openOrders.filter(
        (order: any) =>
          order.coin === `${symbol}USD` ||
          order.coin === `${symbol}USDT` ||
          order.coin === `${symbol}-USD` ||
          order.coin === `${symbol}-USDT` ||
          order.coin?.toLowerCase() === symbol.toLowerCase() ||
          order.coin?.includes(symbol)
      );
    }

    // 过滤出限价单（更宽松的条件）
    const nonTriggerOrders = currentSymbolOrders.filter((order: any) => {
      // 检查是否有限价价格
      const hasLimitPx = order.limitPx && parseFloat(order.limitPx) > 0;

      // 检查是否不是触发订单 - 修复字符串 '0.0' 的判断问题
      const isNotTrigger =
        !order.isTrigger &&
        (!order.triggerPx ||
          order.triggerPx === "0" ||
          order.triggerPx === "0.0" ||
          parseFloat(order.triggerPx || "0") === 0);

      return hasLimitPx && isNotTrigger;
    });

    // 提取限价单价格
    const prices = nonTriggerOrders.map((order: any) =>
      parseFloat(order.limitPx)
    );

    return prices;
  }, [webData2, symbol, currentPrice]); // 添加 currentPrice 依赖

  const handleTPSLConfirm = async (
    tpPrice: number | null,
    slPrice: number | null
  ) => {
    if (!address || !tpslPosition) return;

    try {
      const orderParams: any[] = [];

      // 添加止盈订单
      if (tpPrice) {
        orderParams.push({
          type: "tp",
          symbol: tpslPosition.coin,
          is_buy: tpslPosition.side === "long" ? false : true,
          size: "0",
          reduce_only: true,
          trigger_price: tpPrice,
          is_market: true,
        });
      }

      // 添加止损订单
      if (slPrice) {
        orderParams.push({
          type: "sl",
          symbol: tpslPosition.coin,
          is_buy: tpslPosition.side === "long" ? false : true,
          size: "0",
          reduce_only: true,
          trigger_price: slPrice,
          is_market: true,
        });
      }

      // 发送订单
      if (orderParams.length > 0) {
        await createOrderMutation.mutateAsync({
          api_key: address,
          order_params: orderParams,
          close_position: true, // 在已有仓位上设置止盈止损
        });

        message.success(t("trading.tpslSetSuccess"));
        setTpslModalOpen(false);
        setTpslPosition(null);
      }
    } catch (error: any) {
      console.error("设置止盈止损失败:", error);
      // API错误消息会通过tradeApi自动显示
    }
  };

  return (
    <div className="gap-1 space-y-1 bg-[#0b0e11] pt-1 sm:mt-0 sm:flex sm:h-[1160px] sm:space-y-0 sm:p-1 [&>div]:rounded-lg">
      <div
        className="hidden h-[1160px] w-full md:block md:flex-1"
        ref={gridContainerRef}
      >
        <ResponsiveGridLayout
          className="layout w-full [&>div]:rounded-sm"
          layouts={gridLayouts}
          breakpoints={{ lg: 1200, md: 768 }}
          cols={{ lg: 12, md: 12 }}
          width={gridWidth}
          rowHeight={30}
          margin={[4, 4]}
          containerPadding={[0, 0]}
          draggableHandle=".drag-handle"
          draggableCancel=".react-grid-no-drag, .react-grid-no-drag *"
          isResizable={true}
          isDraggable={true}
          onLayoutChange={(_: unknown, allLayouts: Layouts) =>
            setGridLayouts(normalizeLayouts(allLayouts))
          }
          onResizeStop={() => triggerChartResize()}
          onDragStop={() => triggerChartResize()}
        >
          <div
            key="chart"
            className="bg-bg-primary flex h-full flex-col overflow-hidden"
          >
            {renderPanelHeader(t("futures.panelChart"))}
            <div
              className="react-grid-no-drag flex h-full flex-col overflow-hidden"
              onMouseDown={preventDrag}
              onTouchStart={preventDrag}
            >
              <div className="flex h-12 items-center gap-3 px-3">
                <CoinSelectDropdown
                  symbol={symbol}
                  coinList={coinList}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  handleSort={handleSort}
                  getSignColorClass={getSignColorClass}
                  setDropdownOpen={setDropdownOpen}
                  dropdownOpen={dropdownOpen}
                  externalSearchKeyword={searchKeyword}
                  onSearchKeywordChange={setSearchKeyword}
                />

                <div className="flex flex-col">
                  <span className="text-xs text-gray-500">
                    {t("futures.markPrice")}
                  </span>
                  <span className="text-xs text-white">
                    {coinStats.markPrice}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs text-gray-500">
                    {t("futures.change24h")}
                  </span>
                  <span className={`text-xs ${calculate24hChange().color}`}>
                    {calculate24hChange().text}
                  </span>
                </div>

                <div className="hidden flex-col lg:flex">
                  <span className="text-xs text-gray-500">
                    {t("futures.volume24h")}
                  </span>
                  <span className="text-xs text-white">
                    {coinStats.volume24h}
                  </span>
                </div>

                <div className="hidden flex-col lg:flex">
                  <span className="text-xs text-gray-500">
                    {t("futures.openInterest")}
                  </span>
                  <span className="text-xs text-white">
                    {coinStats.openInterest}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs text-gray-500">
                    {t("futures.fundingRate")} / {t("futures.countdown")}
                  </span>
                  <span
                    className={`text-xs ${getSignColorClass(coinStats.fundingRate)}`}
                  >
                    {coinStats.fundingRate}% /{" "}
                    {formatCountdown(coinStats.nextFundingTime)}
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-hidden">
                {isGridLayoutReady && coinStats.szDecimals !== -1 ? (
                  <Suspense
                    fallback={
                      <div className="flex h-full items-center justify-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="border-primary h-10 w-10 animate-spin rounded-full border-4 border-t-transparent"></div>
                          <div className="text-text-secondary text-sm">
                            {t("common.loading")}
                          </div>
                        </div>
                      </div>
                    }
                  >
                    <KLineChart
                      symbol={symbol}
                      szDecimals={coinStats.szDecimals}
                      exchange={selectedExchange}
                      trades={chartTrades}
                      orderBook={orderBook}
                      liquidationData={liquidationData}
                      onSubscribeBarCallback={(callback, interval) => {
                        klineCallbackRef.current = callback;

                        if (callback && klineDataQueue.current.length > 0) {
                          klineDataQueue.current.forEach(data => {
                            callback(data);
                          });
                          klineDataQueue.current = [];
                        }

                        if (
                          interval &&
                          interval !== currentIntervalRef.current
                        ) {
                          currentIntervalRef.current = interval;
                          updateInterval(interval);
                        }
                      }}
                      position={enhancedPosition}
                      currentPrice={parseFloat(currentPrice)}
                      limitOrders={limitOrders} // 传递限价单数组
                      onTPSLChange={async (type, newPrice) => {
                        if (!address || !realPosition) {
                          message.error(t("trader.connectWalletToTrade"));
                          return false;
                        }

                        try {
                          await createOrderMutation.mutateAsync({
                            api_key: address,
                            order_params: [
                              {
                                type: type === "takeProfit" ? "tp" : "sl",
                                symbol: symbol,
                                is_buy:
                                  realPosition.side === "long" ? false : true,
                                size: "0",
                                reduce_only: true,
                                trigger_price: newPrice,
                                is_market: true,
                              },
                            ],
                            close_position: true,
                          });
                          return true;
                        } catch (error: any) {
                          console.error("止盈止损设置失败:", error);
                          return false;
                        }
                      }}
                      onLimitPriceChange={async newPrice => {
                        if (!address || !realPosition) {
                          message.error(t("trader.connectWalletToTrade"));
                          return;
                        }

                        try {
                          const messageKey = showPositionActionLoading(
                            "limitClose",
                            symbol
                          );
                          await limitCloseMutation.mutateAsync({
                            api_key: address,
                            order_params: [
                              {
                                type: "limit",
                                symbol: symbol,
                                is_buy:
                                  realPosition.side === "long" ? false : true,
                                size: realPosition.quantity,
                                reduce_only: true,
                                price: newPrice,
                                tif: "Gtc",
                              },
                            ],
                          });
                          showPositionActionSuccess(
                            messageKey,
                            "futures.limitCloseSuccess"
                          );
                        } catch (error: any) {
                          console.error("限价订单设置失败:", error);
                          showPositionActionError(
                            getPositionActionMessageKey("limitClose", symbol),
                            "futures.limitCloseFailed"
                          );
                        }
                      }}
                      onClosePosition={async () => {
                        if (!address || !realPosition) {
                          message.error(t("trader.connectWalletToTrade"));
                          return;
                        }

                        try {
                          const messageKey = showPositionActionLoading(
                            "marketClose",
                            symbol
                          );
                          await marketCloseMutation.mutateAsync({
                            api_key: address,
                            order_params: [
                              {
                                type: "market",
                                symbol: symbol,
                                is_buy:
                                  realPosition.side === "long" ? false : true,
                                size: 0,
                                reduce_only: true,
                              },
                            ],
                          });
                          showPositionActionSuccess(
                            messageKey,
                            "futures.marketCloseSuccess"
                          );
                        } catch (error: any) {
                          console.error("平仓失败:", error);
                          showPositionActionError(
                            getPositionActionMessageKey("marketClose", symbol),
                            "futures.marketCloseFailed"
                          );
                        }
                      }}
                      onReversePosition={async () => {
                        if (!address || !realPosition) {
                          message.error(t("trader.connectWalletToTrade"));
                          return;
                        }

                        try {
                          const messageKey = showPositionActionLoading(
                            "reverse",
                            symbol
                          );
                          await reversePositionMutation.mutateAsync({
                            api_key: address,
                            order_params: [
                              {
                                type: "market",
                                symbol: symbol,
                                is_buy:
                                  realPosition.side === "long" ? false : true,
                                size: realPosition.quantity * 2,
                                reduce_only: false,
                              },
                            ],
                          });
                          showPositionActionSuccess(
                            messageKey,
                            "futures.reverseSuccess"
                          );
                        } catch (error: any) {
                          console.error("反手失败:", error);
                          showPositionActionError(
                            getPositionActionMessageKey("reverse", symbol),
                            "futures.reverseFailed"
                          );
                        }
                      }}
                    />
                  </Suspense>
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="border-primary h-10 w-10 animate-spin rounded-full border-4 border-t-transparent"></div>
                      <div className="text-text-secondary text-sm">
                        {t("common.loading")}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            key="orderbook"
            className="bg-bg-primary flex h-full flex-col overflow-hidden"
          >
            {renderPanelHeader(
              `${t("futures.orderBook")} / ${t("futures.recentTrades")}`
            )}
            <div
              className="react-grid-no-drag flex-1 overflow-hidden"
              onMouseDown={preventDrag}
              onTouchStart={preventDrag}
            >
              <OrderBook
                bids={orderBook.bids}
                asks={orderBook.asks}
                currentPrice={currentPrice}
                markPrice={coinStats.markPrice}
                onPriceClick={price => {
                  if (
                    typeof window !== "undefined" &&
                    window.setTradingLimitPrice
                  ) {
                    window.setTradingLimitPrice(price);
                  }
                }}
              />
            </div>
            <div className="border-border-primary min-h-[180px] border-t">
              <RecentTrades trades={recentTrades} maxRows={5} />
            </div>
          </div>

          <div
            key="trade"
            className="bg-bg-primary flex h-full flex-col overflow-hidden"
          >
            {renderPanelHeader(t("futures.panelTrading"))}
            <div
              className="react-grid-no-drag flex-1 overflow-hidden"
              onMouseDown={preventDrag}
              onTouchStart={preventDrag}
            >
              <TradingPanel
                symbol={symbol}
                markPrice={coinStats.markPriceRaw}
                maxLeverage={coinStats.maxLeverage}
              />
            </div>
          </div>

          <div
            key="tabs"
            className="bg-bg-primary phone:rounded-lg flex h-full flex-col overflow-hidden"
          >
            {renderPanelHeader(t("futures.panelPositionsOrders"))}
            <div
              className="react-grid-no-drag flex-1 overflow-hidden"
              onMouseDown={preventDrag}
              onTouchStart={preventDrag}
            >
              {isLoggedIn ? (
                <FuturesDataTabs
                  userAddress={address!}
                  exchange={selectedExchange}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-gray-400">
                  {t("trader.connectWalletToViewData")}
                </div>
              )}
            </div>
          </div>

          <div
            key="account"
            className="bg-bg-primary phone:rounded-lg flex h-full flex-col overflow-hidden"
          >
            {renderPanelHeader(t("futures.panelAccount"))}
            <div
              className="react-grid-no-drag flex-1 overflow-hidden"
              onMouseDown={preventDrag}
              onTouchStart={preventDrag}
            >
              {isLoggedIn ? (
                <AccountInfo
                  balance={balance}
                  balanceLoading={balanceLoading}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-gray-400">
                  {t("trader.connectWalletToViewData")}
                </div>
              )}
            </div>
          </div>
        </ResponsiveGridLayout>
      </div>

      {/* H5端布局 */}
      <div className="phone:pb-24 flex flex-col md:hidden">
        {/* 币种信息栏 */}
        <div className="bg-bg-primary flex h-12 items-center gap-2 overflow-x-auto px-2">
          <CoinSelectDropdown
            symbol={symbol}
            coinList={coinList}
            sortField={sortField}
            sortDirection={sortDirection}
            handleSort={handleSort}
            getSignColorClass={getSignColorClass}
            setDropdownOpen={setDropdownOpen}
            dropdownOpen={dropdownOpen}
            externalSearchKeyword={searchKeyword}
            onSearchKeywordChange={setSearchKeyword}
          />

          <div className="flex flex-col whitespace-nowrap">
            <span className="text-xs text-gray-500">
              {t("futures.markPrice")}
            </span>
            <span className="text-xs text-white">{coinStats.markPrice}</span>
          </div>

          <div className="flex flex-col whitespace-nowrap">
            <span className="text-xs text-gray-500">
              {t("futures.change24h")}
            </span>
            <span className={`text-xs ${calculate24hChange().color}`}>
              {calculate24hChange().text}
            </span>
          </div>

          <div className="flex flex-col whitespace-nowrap">
            <span className="text-xs text-gray-500">
              {t("futures.fundingRate")} / {t("futures.countdown")}
            </span>
            <span
              className={`text-xs ${getSignColorClass(coinStats.fundingRate)}`}
            >
              {coinStats.fundingRate}% /{" "}
              {formatCountdown(coinStats.nextFundingTime)}
            </span>
          </div>
        </div>

        {/* K线图折叠面板 - H5流式布局 */}
        <div
          className={`bg-bg-primary mt-1 overflow-hidden transition-all duration-300 ${
            klineExpanded ? "h-[448px]" : "h-10"
          }`}
        >
          {/* 折叠按钮 */}
          <button
            className="flex h-10 w-full items-center justify-between px-3 text-xs text-gray-300 transition-colors"
            onClick={() => setKlineExpanded(!klineExpanded)}
          >
            <span>K线图</span>
            {klineExpanded ? (
              <DownOutlined className="text-xs" />
            ) : (
              <RightOutlined className="text-xs" />
            )}
          </button>

          {/* K线图内容 */}
          {klineExpanded && coinStats.szDecimals !== -1 && (
            <div className="h-[408px] overflow-hidden">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="border-primary h-10 w-10 animate-spin rounded-full border-4 border-t-transparent"></div>
                      <div className="text-text-secondary text-sm">
                        {t("common.loading")}
                      </div>
                    </div>
                  </div>
                }
              >
                <KLineChart
                  symbol={symbol}
                  szDecimals={coinStats.szDecimals}
                  exchange={selectedExchange}
                  trades={chartTrades}
                  orderBook={orderBook}
                  liquidationData={liquidationData}
                  onSubscribeBarCallback={(callback, interval) => {
                    klineCallbackRef.current = callback;

                    // 当回调函数准备好时，处理缓存的数据
                    if (callback && klineDataQueue.current.length > 0) {
                      klineDataQueue.current.forEach(data => {
                        callback(data);
                      });
                      klineDataQueue.current = [];
                    }

                    if (interval && interval !== currentIntervalRef.current) {
                      const oldInterval = currentIntervalRef.current;
                      currentIntervalRef.current = interval;
                      // 通知 useFuturesWebSocket Hook 更新 K线周期
                      updateInterval(interval);
                    }
                  }}
                  position={enhancedPosition}
                  currentPrice={parseFloat(currentPrice)}
                  limitOrders={limitOrders} // 传递限价单数组
                  onTPSLChange={async (type, newPrice) => {
                    if (!address || !realPosition) {
                      message.error(t("trader.connectWalletToTrade"));
                      return false;
                    }
                    try {
                      await createOrderMutation.mutateAsync({
                        api_key: address,
                        order_params: [
                          {
                            type: type === "takeProfit" ? "tp" : "sl",
                            symbol: symbol,
                            is_buy: realPosition.side === "long" ? false : true,
                            size: "0",
                            reduce_only: true,
                            trigger_price: newPrice,
                            is_market: true,
                          },
                        ],
                        close_position: true,
                      });
                      return true;
                    } catch (error: any) {
                      console.error("止盈止损设置失败:", error);
                      return false;
                    }
                  }}
                  onLimitPriceChange={async newPrice => {
                    if (!address || !realPosition) {
                      message.error(t("trader.connectWalletToTrade"));
                      return;
                    }
                    try {
                      const messageKey = showPositionActionLoading(
                        "limitClose",
                        symbol
                      );
                      await limitCloseMutation.mutateAsync({
                        api_key: address,
                        order_params: [
                          {
                            type: "limit",
                            symbol: symbol,
                            is_buy: realPosition.side === "long" ? false : true,
                            size: realPosition.quantity,
                            reduce_only: true,
                            price: newPrice,
                            tif: "Gtc",
                          },
                        ],
                      });
                      showPositionActionSuccess(
                        messageKey,
                        "futures.limitCloseSuccess"
                      );
                    } catch (error: any) {
                      console.error("限价订单设置失败:", error);
                      showPositionActionError(
                        getPositionActionMessageKey("limitClose", symbol),
                        "futures.limitCloseFailed"
                      );
                    }
                  }}
                  onClosePosition={async () => {
                    if (!address || !realPosition) {
                      message.error(t("trader.connectWalletToTrade"));
                      return;
                    }
                    try {
                      const messageKey = showPositionActionLoading(
                        "marketClose",
                        symbol
                      );
                      await marketCloseMutation.mutateAsync({
                        api_key: address,
                        order_params: [
                          {
                            type: "market",
                            symbol: symbol,
                            is_buy: realPosition.side === "long" ? false : true,
                            size: 0,
                            reduce_only: true,
                          },
                        ],
                      });
                      showPositionActionSuccess(
                        messageKey,
                        "futures.marketCloseSuccess"
                      );
                    } catch (error: any) {
                      console.error("平仓失败:", error);
                      showPositionActionError(
                        getPositionActionMessageKey("marketClose", symbol),
                        "futures.marketCloseFailed"
                      );
                    }
                  }}
                  onReversePosition={async () => {
                    if (!address || !realPosition) {
                      message.error(t("trader.connectWalletToTrade"));
                      return;
                    }
                    try {
                      const messageKey = showPositionActionLoading(
                        "reverse",
                        symbol
                      );
                      await reversePositionMutation.mutateAsync({
                        api_key: address,
                        order_params: [
                          {
                            type: "market",
                            symbol: symbol,
                            is_buy: realPosition.side === "long" ? false : true,
                            size: realPosition.quantity * 2,
                            reduce_only: false,
                          },
                        ],
                      });
                      showPositionActionSuccess(
                        messageKey,
                        "futures.reverseSuccess"
                      );
                    } catch (error: any) {
                      console.error("反手失败:", error);
                      showPositionActionError(
                        getPositionActionMessageKey("reverse", symbol),
                        "futures.reverseFailed"
                      );
                    }
                  }}
                />
              </Suspense>
            </div>
          )}
        </div>

        {/* 左右布局：订单簿/最近成交 + 下单区 */}
        <div className="phone:h-[400px] mt-1 flex gap-1">
          {/* 左侧：订单簿和最近成交 tabs切换 */}
          <div className="bg-bg-primary flex w-[150px] flex-col overflow-hidden">
            {/* Tabs */}
            <Tabs
              activeKey={leftTabActive}
              onChange={key => setLeftTabActive(key as "orderbook" | "trades")}
              items={leftTabItems}
              className="custom-tabs"
            />

            {/* 内容区 */}
            <div className="flex-1 overflow-hidden">
              {leftTabActive === "orderbook" ? (
                <OrderBook
                  bids={orderBook.bids}
                  asks={orderBook.asks}
                  currentPrice={currentPrice}
                  markPrice={coinStats.markPrice}
                  hideTitle={true}
                  hideAmount={true}
                  maxRows={10}
                  onPriceClick={price => {
                    if (
                      typeof window !== "undefined" &&
                      window.setTradingLimitPrice
                    ) {
                      window.setTradingLimitPrice(price);
                    }
                  }}
                />
              ) : (
                <RecentTrades
                  trades={recentTrades}
                  hideTitle={true}
                  hideTime={true}
                  maxRows={20}
                />
              )}
            </div>
          </div>

          {/* 右侧：下单区 */}
          <div className="flex-1">
            <TradingPanel
              symbol={symbol}
              markPrice={coinStats.markPriceRaw}
              maxLeverage={coinStats.maxLeverage}
            />
          </div>
        </div>

        {/* 仓位区域 */}
        <div className="bg-bg-primary mt-1 overflow-hidden">
          {isLoggedIn ? (
            <FuturesDataTabs
              userAddress={address!}
              exchange={selectedExchange}
            />
          ) : (
            <div className="flex h-32 items-center justify-center text-xs text-gray-400">
              {t("trader.connectWalletToViewData")}
            </div>
          )}
        </div>
      </div>

      {/* PC端连接状态 */}
      <div className="fixed bottom-0 left-0 z-999 hidden w-full rounded-none! bg-[#0b0e11] md:block">
        <div className="bg-bg-primary mt-1 px-4">
          <ConnectionStatus isConnected={isConnected} />
        </div>
      </div>

      {/* 移动端交易员列表抽屉 */}
      <Drawer
        title={t("futures.traderList")}
        placement="bottom"
        height="80vh"
        onClose={() => setTraderDrawerVisible(false)}
        open={traderDrawerVisible}
        className="trader-drawer"
      >
        <TraderList />
      </Drawer>

      <Drawer
        title={t("futures.layoutSettings")}
        placement="right"
        width={320}
        onClose={() => setLayoutDrawerOpen(false)}
        open={layoutDrawerOpen}
        className="hidden md:block"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs text-gray-500">
              {t("futures.layoutMode")}
            </span>
            <Select
              size="middle"
              value={activePreset}
              onChange={value => handlePresetChange(value as PresetKey)}
              options={[
                { value: "default", label: t("futures.layoutDefault") },
                { value: "custom", label: t("futures.layoutCustom") },
              ]}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Button onClick={handleSaveCustomLayout}>
              {t("futures.layoutSaveCustom")}
            </Button>
            <Button onClick={handleResetLayout}>
              {t("futures.layoutResetButton")}
            </Button>
          </div>
        </div>
      </Drawer>

      {/* 止盈止损设置弹窗 */}
      <TPSLModal
        open={tpslModalOpen}
        onCancel={() => {
          setTpslModalOpen(false);
          setTpslPosition(null);
        }}
        onConfirm={handleTPSLConfirm}
        position={tpslPosition}
      />
    </div>
  );
}
