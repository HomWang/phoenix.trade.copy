/**
 * 全局颜色配置
 */

// 涨跌颜色配置
export const PRICE_COLORS = {
  // 主题色
  primary: "#e8b36f",
  primaryRgb: "232, 179, 111",

  // 主题背景色
  primaryBg: "#181a20",
  primaryBgRgb: "24, 26, 32",

  // 上涨颜色（绿色）
  up: "#0ecb81",
  upRgb: "14, 203, 129",

  // 下跌颜色（红色）
  down: "#f6465d",
  downRgb: "246, 70, 93",

  // 无变化颜色（灰色）
  noChange: "#888888",
  noChangeRgb: "136, 136, 136",
} as const;

// Tailwind 涨跌颜色类名
export const PRICE_COLOR_CLASSES = {
  up: "text-buy",
  down: "text-sell",
  noChange: "text-gray-400",

  // 背景色
  upBg: "bg-[#0ecb81]",
  downBg: "bg-[#f6465d]",
  noChangeBg: "bg-gray-400",

  // 背景色（带透明度）
  upBgOpacity: "bg-green-500/10",
  downBgOpacity: "bg-red-500/10",
} as const;

/**
 * 根据价格变化获取颜色
 * @param change 价格变化值
 * @returns 颜色值
 */
export function getPriceColor(change: number): string {
  if (change > 0) return PRICE_COLORS.up;
  if (change < 0) return PRICE_COLORS.down;
  return PRICE_COLORS.noChange;
}

/**
 * 根据价格变化获取 Tailwind 类名
 * @param change 价格变化值
 * @returns Tailwind 类名
 */
export function getPriceColorClass(change: number): string {
  if (change > 0) return PRICE_COLOR_CLASSES.up;
  if (change < 0) return PRICE_COLOR_CLASSES.down;
  return PRICE_COLOR_CLASSES.noChange;
}

/**
 * 根据比较结果获取颜色（用于 open/close 比较）
 * @param isUp 是否上涨
 * @returns 颜色值
 */
export function getCompareColor(isUp: boolean): string {
  return isUp ? PRICE_COLORS.up : PRICE_COLORS.down;
}

/**
 * 根据比较结果获取 Tailwind 类名
 * @param isUp 是否上涨
 * @returns Tailwind 类名
 */
export function getCompareColorClass(isUp: boolean): string {
  return isUp ? PRICE_COLOR_CLASSES.up : PRICE_COLOR_CLASSES.down;
}

/**
 * 根据字符串开头符号获取颜色类名
 * @param value 字符串值（如 "+1.23%", "-0.5%"）
 * @param defaultClass 默认类名（如 "text-gray-400"）
 * @returns Tailwind 类名
 */
export function getSignColorClass(
  value: string,
  defaultClass = "text-gray-400"
): string {
  if (value.startsWith("+") || Number(value) > 0) return PRICE_COLOR_CLASSES.up;
  if (value.startsWith("-") || Number(value) < 0)
    return PRICE_COLOR_CLASSES.down;
  return defaultClass;
}
