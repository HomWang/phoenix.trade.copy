/**
 * 搜索历史管理工具
 */

import { getStorage, setStorage } from './storage';

const SEARCH_HISTORY_KEY = 'search_history';
const MAX_HISTORY = 100;

export interface SearchHistoryItem {
  value: string;
  timestamp: number;
}

/**
 * 搜索历史管理类
 */
class SearchHistory {
  /**
   * 获取搜索历史
   */
  getHistory(): SearchHistoryItem[] {
    return getStorage<SearchHistoryItem[]>(SEARCH_HISTORY_KEY, []) || [];
  }

  /**
   * 添加搜索历史
   */
  addHistory(value: string): void {
    if (!value.trim()) return;

    const history = this.getHistory();
    
    // 移除重复项（如果存在）
    const filteredHistory = history.filter(item => item.value !== value);
    
    // 在最前面添加新项
    const newHistory: SearchHistoryItem[] = [
      { value, timestamp: Date.now() },
      ...filteredHistory,
    ];

    // 保持最多 MAX_HISTORY 条记录
    const limitedHistory = newHistory.slice(0, MAX_HISTORY);

    setStorage(SEARCH_HISTORY_KEY, limitedHistory);
  }

  /**
   * 删除指定的搜索历史
   */
  removeHistory(value: string): void {
    const history = this.getHistory();
    const newHistory = history.filter(item => item.value !== value);
    setStorage(SEARCH_HISTORY_KEY, newHistory);
  }

  /**
   * 清空搜索历史
   */
  clearHistory(): void {
    setStorage(SEARCH_HISTORY_KEY, []);
  }

  /**
   * 获取最近的 N 条搜索历史
   */
  getRecentHistory(limit: number = 10): SearchHistoryItem[] {
    const history = this.getHistory();
    return history.slice(0, limit);
  }
}

// 创建单例实例
export const searchHistory = new SearchHistory();

// 便捷方法导出
export const getSearchHistory = () => searchHistory.getHistory();
export const addSearchHistory = (value: string) => searchHistory.addHistory(value);
export const removeSearchHistory = (value: string) => searchHistory.removeHistory(value);
export const clearSearchHistory = () => searchHistory.clearHistory();
export const getRecentSearchHistory = (limit?: number) => searchHistory.getRecentHistory(limit);

export default searchHistory;
