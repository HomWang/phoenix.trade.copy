import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useWebSocketSubscriptions } from "./useWebSocketSubscription";
import type { Trade, OrderBookLevel } from "@/types/hyperliquid";
import {
  subscribeAsterMarketData,
  unsubscribeAsterMarketData,
  parseAsterMessage,
} from "@/services/aster";
import { formatAmount, formatPrice } from "@/utils/format";
import { throttle, debounce } from "@/utils/memoryOptimization";
import { hyperliquidKeys, fetchHyperliquidInfo } from "@/services/hyperliquid";

interface OrderBook {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
}

interface CoinStats {
  dayHigh: string;
  dayLow: string;
  volume24h: string;
  markPrice: string;
  markPriceRaw: number;
  openInterest: string;
  prevDayPx: string;
  prevDayPxRaw: number;
  fundingRate: string;
  nextFundingTime: number;
  szDecimals: number;
  maxLeverage: number;
}

interface UseFuturesWebSocketOptions {
  symbol: string;
  exchange: "hyperliquid" | "aster";
  address?: string;
  onKlineUpdate?: (data: any) => void;
  interval?: string;
}

interface UseFuturesWebSocketReturn {
  orderBook: OrderBook;
  recentTrades: Trade[];
  currentPrice: string;
  coinStats: CoinStats | null;
  isConnected: boolean;
  webData2: any; // 用户数据，包含挂单、仓位等信息
  updateOrderBook: (orderBook: OrderBook) => void;
  updateInterval: (newInterval: string) => void; // 新增方法用于更新 K线周期
}

/**
 * Futures 页面专用的 WebSocket Hook
 * 处理 Hyperliquid 和 Aster 的市场数据订阅
 */
export function useFuturesWebSocket({
  symbol,
  exchange,
  address,
  onKlineUpdate,
  interval: initialInterval = "1m",
}: UseFuturesWebSocketOptions): UseFuturesWebSocketReturn {
  const queryClient = useQueryClient();
  const [orderBook, setOrderBook] = useState<OrderBook>({ bids: [], asks: [] });
  const [recentTrades, setRecentTrades] = useState<Trade[]>([]);
  const [currentPrice, setCurrentPrice] = useState<string>("0");
  const [coinStats, setCoinStats] = useState<CoinStats | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [interval, setInterval] = useState(initialInterval);
  const [webData2, setWebData2] = useState<any>(null);

  const klineCallbackRef = useRef(onKlineUpdate);

  // 保持 kline 回调最新
  useEffect(() => {
    klineCallbackRef.current = onKlineUpdate;
  }, [onKlineUpdate]);

  // 更新 K线周期的方法
  const updateInterval = useCallback((newInterval: string) => {
    setInterval(newInterval);
  }, []);

  // 节流更新订单簿
  const updateOrderBookThrottled = useRef(
    throttle((newOrderBook: OrderBook) => {
      setOrderBook(newOrderBook);
    }, 100)
  ).current;

  // Hyperliquid WebSocket 市场数据订阅（不依赖用户登录）
  const hyperliquidMarketSubscriptions = useMemo(
    () =>
      exchange === "hyperliquid"
        ? [
            {
              subscription: {
                type: "l2Book" as const,
                coin: symbol,
              },
              callback: (message: any) => {
                if (message.channel === "l2Book" && message.data) {
                  if (message.data.coin === symbol && message.data.levels) {
                    updateOrderBookThrottled({
                      bids: message.data.levels[0] || [],
                      asks: message.data.levels[1] || [],
                    });
                  }
                }
              },
            },
            {
              subscription: {
                type: "trades" as const,
                coin: symbol,
              },
              callback: (message: any) => {
                if (message.channel === "trades" && message.data) {
                  setRecentTrades(prev => {
                    const trades = Array.isArray(message.data)
                      ? message.data
                      : [message.data];
                    const filteredTrades = trades.filter(
                      (t: Trade) => t.coin === symbol
                    );

                    if (filteredTrades.length === 0) {
                      return prev;
                    }

                    const newTrade = filteredTrades[0];
                    // 检查是否与上一笔交易相同
                    if (prev.length > 0 && prev[0].tid === newTrade.tid) {
                      return prev;
                    }

                    // 更新当前价格
                    setCurrentPrice(newTrade?.px || "0");

                    if (newTrade?.px) {
                      const pxValue = parseFloat(newTrade.px);
                      if (!Number.isNaN(pxValue)) {
                        setCoinStats(prevStats =>
                          prevStats
                            ? {
                                ...prevStats,
                                markPrice: formatPrice(newTrade.px),
                                markPriceRaw: pxValue,
                              }
                            : prevStats
                        );
                      }
                    }

                    return [newTrade, ...prev.slice(0, 17)];
                  });
                }
              },
            },
            {
              subscription: {
                type: "candle" as const,
                coin: symbol,
                interval: interval,
              },
              callback: (message: any) => {
                if (
                  message.channel === "candle" &&
                  message.data &&
                  klineCallbackRef.current
                ) {
                  klineCallbackRef.current(message.data);
                }
              },
            },
          ]
        : [],
    [exchange, symbol, interval]
  );

  // Hyperliquid WebSocket 用户数据订阅（需要用户登录）
  const hyperliquidUserSubscriptions = useMemo(
    () =>
      exchange === "hyperliquid" && address
        ? [
            {
              subscription: {
                type: "webData2" as const,
                user: address.toLowerCase(),
              },
              callback: (message: any) => {
                // webData2 消息处理
                if (message.channel === "webData2" && message.data) {
                  setWebData2(message.data);
                }
              },
            },
          ]
        : [],
    [exchange, address]
  );

  // 使用统一的 WebSocket Hook - 市场数据订阅（不依赖 address）
  useWebSocketSubscriptions(hyperliquidMarketSubscriptions, [
    symbol,
    exchange,
    interval,
  ]);

  // 使用统一的 WebSocket Hook - 用户数据订阅（依赖 address）
  useWebSocketSubscriptions(hyperliquidUserSubscriptions, [address, exchange]);

  // Hyperliquid 初始数据加载
  useEffect(() => {
    if (exchange !== "hyperliquid") {
      setIsConnected(false);
      return;
    }

    setIsConnected(true);

    // 加载初始统计数据
    const loadInitialData = async () => {
      try {
        // 1. 加载订单簿初始数据
        const orderBookData = await queryClient.fetchQuery({
          queryKey: hyperliquidKeys.l2Book(symbol),
          queryFn: () =>
            fetchHyperliquidInfo({
              type: "l2Book",
              coin: symbol,
            }),
          staleTime: 5000,
        });

        if (orderBookData?.levels && Array.isArray(orderBookData.levels)) {
          setOrderBook({
            bids: orderBookData.levels[0] || [],
            asks: orderBookData.levels[1] || [],
          });
        }

        // 2. 加载最近成交初始数据
        const tradesData = await queryClient.fetchQuery({
          queryKey: hyperliquidKeys.recentTrades(symbol),
          queryFn: () =>
            fetchHyperliquidInfo({
              type: "recentTrades",
              coin: symbol,
            }),
          staleTime: 5000,
        });

        if (tradesData && Array.isArray(tradesData)) {
          setRecentTrades(tradesData.slice(0, 18));
          // 设置初始价格
          if (tradesData.length > 0 && tradesData[0].px) {
            setCurrentPrice(tradesData[0].px);
          }
        }

        // 3. 使用 QueryClient 缓存 metaAndAssetCtxs 数据
        const data = await queryClient.fetchQuery({
          queryKey: hyperliquidKeys.metaAndAssetCtxs(),
          queryFn: () => fetchHyperliquidInfo({ type: "metaAndAssetCtxs" }),
          staleTime: 30000, // 30秒缓存
        });

        if (data && Array.isArray(data) && data.length >= 2) {
          const [meta, assetCtxs] = data;
          const symbolIndex = meta?.universe?.findIndex(
            (item: any) => item.name === symbol
          );

          if (symbolIndex >= 0 && assetCtxs[symbolIndex]) {
            const ctx = assetCtxs[symbolIndex];
            const universeItem = meta?.universe?.[symbolIndex];
            const openInterestValue =
              ctx.openInterest && ctx.midPx
                ? parseFloat(ctx.openInterest) * parseFloat(ctx.midPx)
                : null;
            const nextFundingTime = Date.now() + 3600000; // 简单的1小时后时间

            setCoinStats({
              dayHigh: ctx.dayHigh || "--",
              dayLow: ctx.dayLow || "--",
              volume24h: ctx.dayNtlVlm
                ? formatAmount(ctx.dayNtlVlm, "en-US", 2)
                : "--",
              markPrice: ctx.markPx ? formatPrice(ctx.markPx) : "--",
              markPriceRaw: ctx.markPx ? parseFloat(ctx.markPx) : 0,
              openInterest:
                openInterestValue !== null
                  ? formatPrice(openInterestValue, "en-US", 2)
                  : "--",
              prevDayPx: ctx.prevDayPx || "--",
              prevDayPxRaw: ctx.prevDayPx ? parseFloat(ctx.prevDayPx) : 0,
              fundingRate: ctx.funding
                ? (parseFloat(ctx.funding) * 100).toFixed(4)
                : "--",
              nextFundingTime,
              szDecimals:
                typeof universeItem?.szDecimals === "number"
                  ? universeItem.szDecimals
                  : -1,
              maxLeverage:
                typeof universeItem?.maxLeverage === "number"
                  ? universeItem.maxLeverage
                  : 1,
            });
          }
        }

        // 加载历史K线数据（使用 QueryClient 缓存）
        const startTime = Date.now() - 24 * 60 * 60 * 1000; // 24小时前
        const endTime = Date.now();
        const queryKey = hyperliquidKeys.candleSnapshot(
          symbol,
          interval,
          startTime,
          endTime
        );

        try {
          // 尝试从缓存获取
          const cachedKlineData = queryClient.getQueryData(queryKey);
          if (
            cachedKlineData &&
            Array.isArray(cachedKlineData) &&
            klineCallbackRef.current
          ) {
            cachedKlineData.forEach((candle: any) => {
              klineCallbackRef.current!(candle);
            });
          } else {
            // 缓存未命中，发起请求并缓存
            const klineData = await queryClient.fetchQuery({
              queryKey,
              queryFn: () =>
                fetchHyperliquidInfo({
                  type: "candleSnapshot",
                  req: {
                    coin: symbol,
                    interval: interval,
                    startTime,
                    endTime,
                  },
                }),
              staleTime: 60000, // 60秒缓存
              gcTime: 5 * 60 * 1000, // 5分钟垃圾回收
            });

            if (
              klineData &&
              Array.isArray(klineData) &&
              klineCallbackRef.current
            ) {
              klineData.forEach((candle: any) => {
                klineCallbackRef.current!(candle);
              });
            }
          }
        } catch (error) {
          console.error("Failed to load K-line data:", error);
        }
      } catch (error) {
        console.error("Failed to load initial Hyperliquid data:", error);
      }
    };

    loadInitialData();
  }, [exchange, symbol, interval]);

  // Aster 需要独立处理（因为它使用不同的 WebSocket 协议）
  // 注意：这里保留独立 WebSocket 是因为 Aster 的协议与 Hyperliquid 不同
  // 如果未来 wsManager 支持 Aster，可以进一步统一
  useEffect(() => {
    if (exchange !== "aster") {
      setIsConnected(true);
      return;
    }

    // Aster WebSocket 连接逻辑保持不变
    // TODO: 未来可以考虑将 Aster 也集成到 wsManager
    let ws: WebSocket | null = null;
    let reconnectAttempts = 0;
    let shouldReconnect = true;
    let reconnectTimeout: NodeJS.Timeout | null = null;

    const connectWebSocket = () => {
      ws = new WebSocket("wss://fstream5.asterdex.com/stream");

      ws.onopen = () => {
        setIsConnected(true);
        reconnectAttempts = 0;
        subscribeAsterMarketData(ws!, symbol, interval);
      };

      ws.onmessage = event => {
        try {
          const message = JSON.parse(event.data);
          const parsed = parseAsterMessage(message);

          if (parsed.type === "depth") {
            updateOrderBookThrottled({
              bids: parsed.data.bids.map((b: any) => ({
                px: b[0],
                sz: b[1],
                n: 1,
              })),
              asks: parsed.data.asks.map((a: any) => ({
                px: a[0],
                sz: a[1],
                n: 1,
              })),
            });
          } else if (parsed.type === "bookTicker") {
            setCurrentPrice(parsed.data.bestAsk);
          } else if (parsed.type === "kline") {
            if (klineCallbackRef.current) {
              klineCallbackRef.current(parsed.data);
            }
          } else if (parsed.type === "aggTrade") {
            const trade: Trade = {
              coin: symbol,
              side: parsed.data.isBuyerMaker ? "B" : "A",
              px: parsed.data.price,
              sz: parsed.data.quantity,
              time: parsed.data.tradeTime,
              hash: "",
              tid: parsed.data.aggTradeId,
              users: [],
            };

            setRecentTrades(prev => {
              if (prev.length > 0 && prev[0].tid === trade.tid) {
                return prev;
              }
              return [trade, ...prev.slice(0, 17)];
            });

            setCurrentPrice(parsed.data.price);
          } else if (parsed.type === "ticker") {
            // 处理 ticker 数据更新 coinStats
            const tickerData = parsed.data;
            if (tickerData && !Array.isArray(tickerData)) {
              const closePrice = parseFloat(tickerData.c || "0");
              const openPrice = parseFloat(tickerData.o || "0");
              const highPrice = parseFloat(tickerData.h || "0");
              const lowPrice = parseFloat(tickerData.l || "0");
              const volume24h = parseFloat(tickerData.q || "0");

              setCoinStats(prev => ({
                dayHigh: formatPrice(highPrice),
                dayLow: formatPrice(lowPrice),
                volume24h: formatAmount(volume24h, "en-US", 2),
                markPrice: formatPrice(closePrice),
                markPriceRaw: closePrice,
                openInterest: prev?.openInterest || "--",
                prevDayPx: formatPrice(openPrice),
                prevDayPxRaw: openPrice,
                fundingRate: prev?.fundingRate || "0",
                nextFundingTime: prev?.nextFundingTime || 0,
                szDecimals: prev?.szDecimals || -1,
                maxLeverage: prev?.maxLeverage || 1,
              }));
            }
          } else if (parsed.type === "markPrice") {
            // 处理标记价格和资金费率
            const markPriceData = parsed.data;
            if (markPriceData && !Array.isArray(markPriceData)) {
              const fundingRateRaw = parseFloat(markPriceData.r || "0") * 100;
              const nextFundingTime = markPriceData.T || 0;

              setCoinStats(prev => ({
                ...prev!,
                fundingRate: fundingRateRaw.toFixed(4),
                nextFundingTime,
              }));
            }
          }
        } catch (error) {
          console.error("Failed to parse Aster WebSocket message:", error);
        }
      };

      ws.onerror = error => {
        console.error("Aster WebSocket error:", error);
      };

      ws.onclose = () => {
        setIsConnected(false);

        if (shouldReconnect && reconnectAttempts < 5) {
          reconnectAttempts += 1;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);

          reconnectTimeout = setTimeout(() => {
            connectWebSocket();
          }, delay);
        }
      };
    };

    connectWebSocket();

    return () => {
      shouldReconnect = false;

      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }

      if (ws) {
        if (ws.readyState === WebSocket.OPEN) {
          unsubscribeAsterMarketData(ws, symbol, interval);
        }
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
      }
    };
  }, [exchange, symbol, interval]);

  return {
    orderBook,
    recentTrades,
    currentPrice,
    coinStats,
    isConnected,
    webData2,
    updateOrderBook: setOrderBook,
    updateInterval,
  };
}
