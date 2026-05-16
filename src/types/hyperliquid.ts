/**
 * Hyperliquid WebSocket 数据类型定义
 */

/**
 * 交易数据
 */
export interface Trade {
  /** 交易对符号 */
  coin: string;
  /** 买卖方向：B=买入，A=卖出 */
  side: "B" | "A";
  /** 价格 */
  px: string;
  /** 数量 */
  sz: string;
  /** 时间戳（毫秒） */
  time: number;
  /** 交易哈希 */
  hash: string;
  /** 交易ID */
  tid: number;
  /** 用户地址列表 */
  users: string[];
}

/**
 * 交易数据 WebSocket 消息
 */
export interface TradesMessage {
  channel: "trades";
  data: Trade[];
}

/**
 * 订单簿层级
 */
export interface OrderBookLevel {
  /** 价格 */
  px: string;
  /** 数量 */
  sz: string;
  /** 订单数 */
  n: number;
}

/**
 * 订单簿数据
 */
export interface L2BookData {
  /** 交易对符号 */
  coin: string;
  /** 订单簿层级：[买盘, 卖盘] */
  levels: [OrderBookLevel[], OrderBookLevel[]];
  /** 时间戳 */
  time: number;
}

/**
 * 订单簿 WebSocket 消息
 */
export interface L2BookMessage {
  channel: "l2Book";
  data: L2BookData;
}

/**
 * 所有交易对中间价数据
 */
export interface AllMidsData {
  [symbol: string]: string;
}

/**
 * 所有交易对中间价 WebSocket 消息
 */
export interface AllMidsMessage {
  channel: "allMids";
  data: AllMidsData;
}

/**
 * K线数据
 */
export interface Candle {
  /** 开盘时间（毫秒） */
  t: number;
  /** 开盘价 */
  o: string;
  /** 最高价 */
  h: string;
  /** 最低价 */
  l: string;
  /** 收盘价 */
  c: string;
  /** 成交量 */
  v: string;
  /** 成交笔数 */
  n: number;
}

/**
 * K线 WebSocket 消息
 */
export interface CandleMessage {
  channel: "candle";
  data: Candle;
}

/**
 * 交易对统计信息
 */
export interface CoinStats {
  /** 交易对符号 */
  coin: string;
  /** 24小时最高价 */
  dayHigh?: string;
  /** 24小时最低价 */
  dayLow?: string;
  /** 24小时成交量 */
  volume24h?: string;
  /** 24小时价格变化百分比 */
  priceChange24h?: number;
  /** 标记价格 */
  markPrice?: string;
  /** 预言机价格 */
  oraclePrice?: string;
  /** 未平仓合约量 */
  openInterest?: string;
  /** 资金费率 */
  fundingRate?: string;
  /** 下次资金费时间 */
  nextFundingTime?: number;
}

/**
 * 所有可能的 WebSocket 消息类型
 */
export type HyperliquidWebSocketMessage =
  | TradesMessage
  | L2BookMessage
  | AllMidsMessage
  | CandleMessage;
