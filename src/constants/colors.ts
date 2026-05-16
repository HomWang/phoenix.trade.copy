/**
 * 全局颜色常量
 */

// 交易相关颜色
export const COLORS = {
  // Buy/Long/Profit - 绿色
  BUY: '#2EBD85',
  LONG: '#2EBD85',
  PROFIT: '#2EBD85',
  POSITIVE: '#2EBD85',
  
  // Sell/Short/Loss - 红色
  SELL: '#F6465D',
  SHORT: '#F6465D',
  LOSS: '#F6465D',
  NEGATIVE: '#F6465D',
} as const;

// 类型导出
export type ColorType = typeof COLORS;
