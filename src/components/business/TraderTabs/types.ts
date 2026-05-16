// TraderTabs 相关的类型定义

export interface SpotBalanceData {
  key: string;
  coin: string;
  total: number; // 总余额
  hold: number; // 冻结金额
  available: number; // 可用余额
  entryNtl: number; // 入场价值
}

export interface PositionData {
  key: string;
  coin: string;
  side: "long" | "short"; // 持仓方向
  positionValue: number;
  unrealizedPnl: number;
  entryPrice: number;
  markPrice: number;
  liquidationPrice: number | null;
  margin: number;
  funding: number;
  stopLoss: string;
  leverage: number; // 杠杆倍数
  leverageType: "cross" | "isolated"; // 全仓或逐仓
}

export interface OpenOrderData {
  key: string;
  time: number; // 时间戳
  coin: string;
  side: "long" | "short"; // 持仓方向
  value: number; // 价值
  quantity: number; // 数量
  price: number; // 价格
  triggerCondition: string; // 触发条件
  status: string; // 状态
  orderId: string; // 订单ID
  orderIds?: string[]; // 子订单ID列表（用于展开）
  rawData?: any; // 原始数据
  orderType?: string; // 订单类型（可选，用于卡片显示）
}

export interface UserFillData {
  key: string;
  coin: string;
  action: string;
  price: number;
  quantity: number;
  startPosition: number;
  closedPnl: number;
  fee: number;
  time: number;
  tid?: string;
}

export interface LedgerUpdateData {
  key: string;
  time: number; // 时间戳
  type: string; // 类型
  value: number; // 价值
  amount: string; // 金额
  hash: string | null; // 交易哈希
  rawData?: any; // 原始数据
}

export interface OrderHistoryData {
  key: string;
  time: number; // 时间戳
  coin: string;
  side: "long" | "short"; // 持仓方向
  orderType: string; // 订单类型
  quantity: number; // 数量
  price: number; // 价格
  filledQuantity: number; // 已成交数量
  status: string; // 状态
  orderId: string; // 订单ID
  rawData?: any; // 原始数据
}

export interface FundingData {
  key: string;
  time: number; // 时间戳
  coin: string;
  direction: "long" | "short"; // 持仓方向
  positionSize: number; // 持仓大小
  fundingFee: number; // 资金费用
  fundingRate: number; // 资金费率
}

export interface CompletedPositionData {
  key: string;
  symbol: string; // 交易对
  direction: "long" | "short"; // 方向
  size: string; // 持仓量
  open_price: string; // 开仓价格
  close_price: string; // 平仓价格
  start_time: number; // 开仓时间
  end_time: number; // 平仓时间
  total_fee: string; // 手续费
  profit: string; // 收益
}

export interface TwapSliceFillData {
  key: string;
  time: number;
  coin: string;
  side: "long" | "short";
  value: number;
  quantity: number;
  price: number;
  closedPnl: number;
  fee: number;
}

export interface TraderData {
  address: string;
  spotBalances: SpotBalanceData[];
  perpetualPositions: PositionData[];
  openOrders: OpenOrderData[];
  userFills: UserFillData[];
  ledgerUpdates: LedgerUpdateData[];
  orderHistory: OrderHistoryData[];
  fundingHistory: FundingData[];
}
