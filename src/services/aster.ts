/**
 * Aster Exchange API 服务
 */

import type { KLineData } from "@/lib/klinecharts/common/Data";

const ASTER_API_BASE = "https://fapi.asterdex.com";
const ASTER_BAPI_BASE = "https://www.asterdex.com/bapi/future/v1";
const ASTER_WS_URL = "wss://fstream5.asterdex.com/stream";

/**
 * 时间周期映射
 */
export const ASTER_INTERVAL_MAP: Record<string, string> = {
  "1m": "1m",
  "3m": "3m",
  "5m": "5m",
  "15m": "15m",
  "30m": "30m",
  "1h": "1h",
  "2h": "2h",
  "4h": "4h",
  "8h": "8h",
  "12h": "12h",
  "1d": "1d",
  "3d": "3d",
  "1w": "1w",
  "1M": "1M",
};

/**
 * Aster K线数据格式
 * [
 *   1766018700000,     // 开盘时间
 *   "86122.9",         // 开盘价
 *   "86248.0",         // 最高价
 *   "86091.3",         // 最低价
 *   "86192.1",         // 收盘价
 *   "73.796",          // 成交量
 *   1766019599999,     // 收盘时间
 *   "6361115.1307",    // 成交额
 *   697,               // 成交笔数
 *   "39.116",          // 主动买入成交量
 *   "3371851.8814",    // 主动买入成交额
 *   "0"                // 忽略
 * ]
 */
type AsterKlineRaw = [
  number,
  string,
  string,
  string,
  string,
  string,
  number,
  string,
  number,
  string,
  string,
  string,
];

/**
 * 将 Aster K线数据转换为标准格式
 */
export function transformAsterKline(data: AsterKlineRaw): KLineData {
  return {
    timestamp: data[0],
    open: parseFloat(data[1]),
    high: parseFloat(data[2]),
    low: parseFloat(data[3]),
    close: parseFloat(data[4]),
    volume: parseFloat(data[5]),
    turnover: parseFloat(data[7]),
  };
}

/**
 * 获取 Aster K线历史数据
 */
export async function getAsterKlines(params: {
  symbol: string;
  interval: string;
  startTime?: number;
  endTime?: number;
  limit?: number;
}): Promise<KLineData[]> {
  const { symbol, interval, startTime, endTime, limit = 1500 } = params;

  // 构建 symbol (BTC -> BTCUSDT)
  const asterSymbol = symbol.endsWith("USDT") ? symbol : `${symbol}USDT`;

  // 构建查询参数
  const queryParams = new URLSearchParams({
    symbol: asterSymbol,
    interval: ASTER_INTERVAL_MAP[interval] || interval,
  });

  if (startTime) queryParams.append("startTime", startTime.toString());
  if (endTime) queryParams.append("endTime", endTime.toString());
  if (limit) queryParams.append("limit", limit.toString());

  try {
    const response = await fetch(
      `${ASTER_API_BASE}/fapi/v1/klines?${queryParams.toString()}`
    );

    if (!response.ok) {
      throw new Error(`Aster API error: ${response.status}`);
    }

    const data: AsterKlineRaw[] = await response.json();
    return data.map(transformAsterKline);
  } catch (error) {
    console.error("Failed to fetch Aster klines:", error);
    throw error;
  }
}

/**
 * 获取 Aster 最近成交记录
 */
export async function getAsterRecentTrades(
  symbol: string,
  limit: number = 10
): Promise<
  Array<{
    aggTradeId: number;
    price: string;
    quantity: string;
    firstTradeId: number;
    lastTradeId: number;
    tradeTime: number;
    isBuyerMaker: boolean;
  }>
> {
  const asterSymbol = symbol.endsWith("USDT") ? symbol : `${symbol}USDT`;

  try {
    const response = await fetch(
      `${ASTER_API_BASE}/fapi/v1/aggTrades?limit=${limit}&symbol=${asterSymbol}`
    );

    if (!response.ok) {
      throw new Error(`Aster API error: ${response.status}`);
    }

    const data = await response.json();
    return data.map((item: any) => ({
      aggTradeId: item.a,
      price: item.p,
      quantity: item.q,
      firstTradeId: item.f,
      lastTradeId: item.l,
      tradeTime: item.T,
      isBuyerMaker: item.m,
    }));
  } catch (error) {
    console.error("Failed to fetch Aster recent trades:", error);
    return [];
  }
}

/**
 * 获取 Aster 币种列表
 */
export async function getAsterTickers(): Promise<{
  code: string;
  message: string | null;
  messageDetail: string | null;
  data: Array<{
    symbol: string;
    baseAsset: string;
    quoteAsset: string;
    lastPrice: number;
    highPrice: number;
    lowPrice: number;
    baseVolume: number;
    quoteVolume: number;
    openInterest: number;
  }>;
  success: boolean;
}> {
  try {
    const response = await fetch(
      `${ASTER_BAPI_BASE}/public/future/aster/ticker/pair`
    );

    if (!response.ok) {
      throw new Error(`Aster API error: ${response.status}`);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to fetch Aster tickers:", error);
    return {
      code: "error",
      message: "Failed to fetch",
      messageDetail: null,
      data: [],
      success: false,
    };
  }
}

/**
 * 获取 Aster 订单簿深度数据
 */
export async function getAsterDepth(
  symbol: string,
  limit: number = 1000
): Promise<{
  lastUpdateId: number;
  E: number;
  T: number;
  bids: [string, string][];
  asks: [string, string][];
} | null> {
  const asterSymbol = symbol.endsWith("USDT") ? symbol : `${symbol}USDT`;

  try {
    const response = await fetch(
      `${ASTER_API_BASE}/fapi/v1/depth?symbol=${asterSymbol}&limit=${limit}`
    );

    if (!response.ok) {
      throw new Error(`Aster API error: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Failed to fetch Aster depth:", error);
    return null;
  }
}

/**
 * 创建 Aster WebSocket 连接
 */
export function createAsterWebSocket(): WebSocket {
  return new WebSocket(ASTER_WS_URL);
}

/**
 * 订阅 Aster 市场数据（深度、ticker、K线）
 */
export function subscribeAsterMarketData(
  ws: WebSocket,
  symbol: string,
  interval?: string
) {
  const asterSymbol = symbol.endsWith("USDT")
    ? symbol.toLowerCase()
    : `${symbol.toLowerCase()}usdt`;

  if (ws.readyState === WebSocket.OPEN) {
    // 订阅深度、最优价格和聚合成交
    ws.send(
      JSON.stringify({
        method: "SUBSCRIBE",
        params: [
          `${asterSymbol}@depth10`,
          `${asterSymbol}@bookTicker`,
          `${asterSymbol}@aggTrade`,
        ],
      })
    );

    // 订阅全市场数据：标记价格、ticker、资产指数、交易模式等
    ws.send(
      JSON.stringify({
        method: "SUBSCRIBE",
        params: ["!markPrice@arr", "!ticker@arr"],
      })
    );

    // 如果指定了周期，订阅K线
    if (interval) {
      const asterInterval = ASTER_INTERVAL_MAP[interval] || interval;
      ws.send(
        JSON.stringify({
          method: "SUBSCRIBE",
          params: [`${asterSymbol}@kline_${asterInterval}`],
        })
      );
    }
  }
}

/**
 * 取消订阅 Aster 市场数据
 */
export function unsubscribeAsterMarketData(
  ws: WebSocket,
  symbol: string,
  interval?: string
) {
  const asterSymbol = symbol.endsWith("USDT")
    ? symbol.toLowerCase()
    : `${symbol.toLowerCase()}usdt`;

  if (ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        method: "UNSUBSCRIBE",
        params: [
          `${asterSymbol}@depth10`,
          `${asterSymbol}@bookTicker`,
          `${asterSymbol}@aggTrade`,
        ],
      })
    );

    if (interval) {
      const asterInterval = ASTER_INTERVAL_MAP[interval] || interval;
      ws.send(
        JSON.stringify({
          method: "UNSUBSCRIBE",
          params: [`${asterSymbol}@kline_${asterInterval}`],
        })
      );
    }
  }
}

/**
 * 解析 Aster WebSocket 消息
 */
export function parseAsterMessage(message: any): {
  type:
    | "kline"
    | "depth"
    | "bookTicker"
    | "ticker"
    | "markPrice"
    | "aggTrade"
    | null;
  data: any;
} {
  try {
    // 新格式：带 stream 字段
    // {"stream":"btcusdt@kline_15m","data":{"e":"kline","k":{...}}}
    if (message.stream && message.data) {
      const stream = message.stream;
      const data = message.data;

      // K线数据
      if (data.e === "kline" && data.k) {
        const k = data.k;
        return {
          type: "kline",
          data: {
            timestamp: k.t,
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
            volume: parseFloat(k.v),
            turnover: parseFloat(k.q),
          },
        };
      }

      // 深度数据
      if (data.e === "depthUpdate") {
        return {
          type: "depth",
          data: {
            bids: data.b || [],
            asks: data.a || [],
          },
        };
      }

      // 最优价格
      if (data.e === "bookTicker") {
        return {
          type: "bookTicker",
          data: {
            symbol: data.s,
            bestBid: data.b,
            bestBidQty: data.B,
            bestAsk: data.a,
            bestAskQty: data.A,
          },
        };
      }

      // Ticker数组
      if (data.e === "24hrTicker") {
        return {
          type: "ticker",
          data: data,
        };
      }

      // 聚合成交
      if (data.e === "aggTrade") {
        return {
          type: "aggTrade",
          data: {
            eventType: data.e,
            eventTime: data.E,
            aggTradeId: data.a,
            symbol: data.s,
            price: data.p,
            quantity: data.q,
            firstTradeId: data.f,
            lastTradeId: data.l,
            tradeTime: data.T,
            isBuyerMaker: data.m,
          },
        };
      }
    }

    // Ticker数组（!ticker@arr）
    if (Array.isArray(message.data) && message.stream === "!ticker@arr") {
      return {
        type: "ticker",
        data: message.data,
      };
    }

    // 标记价格数组（!markPrice@arr）
    if (Array.isArray(message.data) && message.stream === "!markPrice@arr") {
      return {
        type: "markPrice",
        data: message.data,
      };
    }

    return { type: null, data: null };
  } catch (error) {
    console.error("Failed to parse Aster message:", error);
    return { type: null, data: null };
  }
}
