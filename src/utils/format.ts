/**
 * 格式化地址显示（截取前6位和后4位）
 * @param address 完整地址
 * @returns 格式化后的地址字符串，例如 "0x1234...5678"
 */
export function formatAddress(address: string): string {
  if (!address || address.length < 10) {
    return address;
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * 格式化价格（带千分位，不进行 K/M/B 缩写）
 * 用于价格相关的显示
 * @param value 金额数值
 * @param lang 语言 'zh-Hans' | 'en-US'
 * @param decimals 保留小数位数
 * @returns 格式化后的字符串
 */
export function formatPrice(
  value: number | string,
  lang: string = "zh-Hans",
  decimals?: number
): string {
  // 确保 value 是数字类型
  const numValue = typeof value === "string" ? parseFloat(value) : value;

  // 如果转换失败或不是有效数字，返回 "0"
  if (isNaN(numValue) || !isFinite(numValue)) {
    return "0";
  }

  if (decimals) {
    return numValue.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  // 直接使用 toLocaleString，不进行截断处理
  // 如果原始数据本身是精确的小数位，toLocaleString 会保持原值
  return numValue.toLocaleString("en-US");
}

/**
 * 格式化金额（盈亏、收益、价值等，使用 K/M/B 缩写）
 * 用于盈亏、收益、价值相关的显示
 * @param value 金额数值
 * @param lang 语言 'zh-Hans' | 'en-US'
 * @param decimals 保留小数位数
 * @returns 格式化后的字符串
 */
export function formatAmount(
  value: number | string,
  lang: string = "zh-Hans",
  decimals: number = 2
): string {
  // 确保 value 是数字类型
  const numValue = typeof value === "string" ? parseFloat(value) : value;

  // 如果转换失败或不是有效数字，返回 "0"
  if (isNaN(numValue) || !isFinite(numValue)) {
    return "0";
  }

  const absValue = Math.abs(numValue);

  // K/M/B 格式化
  if (absValue >= 1000000000) {
    // Billion
    return (numValue / 1000000000).toFixed(decimals) + "B";
  } else if (absValue >= 1000000) {
    // Million
    return (numValue / 1000000).toFixed(decimals) + "M";
  } else if (absValue >= 1000) {
    // Thousand
    return (numValue / 1000).toFixed(decimals) + "K";
  } else {
    return numValue.toFixed(decimals);
  }
}

/**
 * 格式化完整金额（带千分位）
 * @param value 金额数值
 * @param decimals 保留小数位数
 * @returns 格式化后的字符串
 */
export function formatFullAmount(value: number, decimals: number = 4): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
