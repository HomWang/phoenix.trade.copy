/**
 * 工具函数统一导出
 */

// LocalStorage
export * from "./storage";
export { default as storage } from "./storage";

// Cookie
export * from "./cookie";
export { default as cookie } from "./cookie";

// HTTP Request
export * from "./request";
export { default as http } from "./request";

// Search History
export * from "./searchHistory";
export { default as searchHistory } from "./searchHistory";

// Format
export * from "./format";

/**
 * 检测是否为移动端设备
 * @returns {boolean} 当屏幕宽度小于 768px 时返回 true
 */
export const isMobileDevice = (): boolean => {
  return typeof window !== "undefined" && window.innerWidth < 768;
};
