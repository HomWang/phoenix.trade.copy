/**
 * LocalStorage 封装工具
 * 支持类型安全、过期时间、加密等功能
 */

interface StorageOptions {
  /** 过期时间（毫秒） */
  expires?: number;
  /** 是否加密存储 */
  encrypt?: boolean;
}

interface StorageData<T> {
  value: T;
  expires?: number;
  timestamp: number;
}

/**
 * LocalStorage 工具类
 */
class LocalStorage {
  /**
   * 设置数据
   * @param key 键名
   * @param value 值
   * @param options 选项
   */
  set<T>(key: string, value: T, options: StorageOptions = {}): void {
    try {
      const data: StorageData<T> = {
        value,
        timestamp: Date.now(),
      };

      if (options.expires) {
        data.expires = Date.now() + options.expires;
      }

      const jsonString = JSON.stringify(data);
      const finalValue = options.encrypt
        ? this.encrypt(jsonString)
        : jsonString;

      localStorage.setItem(key, finalValue);
    } catch (error) {
      console.error("LocalStorage set error:", error);
    }
  }

  /**
   * 获取数据
   * @param key 键名
   * @param defaultValue 默认值
   */
  get<T>(key: string, defaultValue?: T): T | null {
    try {
      const item = localStorage.getItem(key);
      if (!item) return defaultValue ?? null;

      // 如果是简单字符串（如JWT token），直接返回
      if (key === "auth_token" && !item.startsWith("{")) {
        return item as T;
      }

      // 尝试直接解析JSON
      if (item.startsWith("{")) {
        try {
          const data: StorageData<T> = JSON.parse(item);

          // 检查是否过期
          if (data.expires && Date.now() > data.expires) {
            this.remove(key);
            return defaultValue ?? null;
          }

          return data.value;
        } catch (parseError) {
          // JSON解析失败，可能是简单字符串
          return item as T;
        }
      }

      // 尝试解密后解析
      try {
        const jsonString = this.decrypt(item);
        const data: StorageData<T> = JSON.parse(jsonString);

        // 检查是否过期
        if (data.expires && Date.now() > data.expires) {
          this.remove(key);
          return defaultValue ?? null;
        }

        return data.value;
      } catch (decryptError) {
        // 解密失败，可能是简单字符串
        return item as T;
      }
    } catch (error) {
      console.error("LocalStorage get error:", error);
      return defaultValue ?? null;
    }
  }

  /**
   * 删除数据
   * @param key 键名
   */
  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error("LocalStorage remove error:", error);
    }
  }

  /**
   * 清空所有数据
   */
  clear(): void {
    try {
      localStorage.clear();
    } catch (error) {
      console.error("LocalStorage clear error:", error);
    }
  }
  /**
   * 清理不兼容的数据项
   */
  cleanIncompatibleData(): void {
    try {
      // 获取所有localStorage键
      const keys = Object.keys(localStorage);

      keys.forEach(key => {
        try {
          const item = localStorage.getItem(key);
          if (!item) return;

          // 跳过已知的简单字符串项
          if (
            key === "auth_token" ||
            key.includes("agent") ||
            key.includes("hyperliquid")
          )
            return;

          // 尝试解析，如果失败则删除
          if (item.startsWith("{")) {
            JSON.parse(item);
          } else {
            // 检查是否可能是base64编码，如果不是则跳过
            if (!/^[A-Za-z0-9+/]*={0,2}$/.test(item)) {
              // 不是有效的base64格式，可能是普通字符串，跳过
              return;
            }

            // 安全地尝试解密
            try {
              atob(item); // 只验证是否能解码，不实际解密
            } catch (decryptError) {
              // 无法解码，删除这个项
              console.warn(`Removing invalid base64 data for key: ${key}`);
              localStorage.removeItem(key);
            }
          }
        } catch (error) {
          console.warn(`Cleaning incompatible data for key: ${key}`);
          localStorage.removeItem(key);
        }
      });
    } catch (error) {
      console.error("Clean incompatible data error:", error);
    }
  }
  /**
   * 检查键是否存在
   * @param key 键名
   */
  has(key: string): boolean {
    return localStorage.getItem(key) !== null;
  }

  /**
   * 获取所有键
   */
  keys(): string[] {
    return Object.keys(localStorage);
  }

  /**
   * 获取存储大小（字节）
   */
  size(): number {
    let size = 0;
    for (const key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        size += localStorage[key].length + key.length;
      }
    }
    return size;
  }

  /**
   * 简单加密（Base64）
   */
  private encrypt(str: string): string {
    try {
      return btoa(encodeURIComponent(str));
    } catch (error) {
      console.error("Encrypt error:", error);
      return str;
    }
  }

  /**
   * 简单解密（Base64）
   */
  private decrypt(str: string): string {
    try {
      return decodeURIComponent(atob(str));
    } catch (error) {
      console.error("Decrypt error:", error);
      return str;
    }
  }

  /**
   * 批量设置
   */
  setMultiple(items: Record<string, any>, options?: StorageOptions): void {
    Object.entries(items).forEach(([key, value]) => {
      this.set(key, value, options);
    });
  }

  /**
   * 批量获取
   */
  getMultiple<T extends Record<string, any>>(keys: string[]): Partial<T> {
    const result: any = {};
    keys.forEach(key => {
      result[key] = this.get(key);
    });
    return result;
  }

  /**
   * 批量删除
   */
  removeMultiple(keys: string[]): void {
    keys.forEach(key => this.remove(key));
  }
}

// 创建单例实例
export const storage = new LocalStorage();

// 注意：初始化清理被禁用以避免意外删除数据
// 如需清理，请手动调用 cleanIncompatibleStorage()
// if (typeof window !== "undefined") {
//   storage.cleanIncompatibleData();
// }

// 便捷方法导出
export const setStorage = <T>(
  key: string,
  value: T,
  options?: StorageOptions
) => storage.set(key, value, options);

export const getStorage = <T>(key: string, defaultValue?: T) =>
  storage.get<T>(key, defaultValue);

export const removeStorage = (key: string) => storage.remove(key);

export const clearStorage = () => storage.clear();

export const hasStorage = (key: string) => storage.has(key);

export const cleanIncompatibleStorage = () => storage.cleanIncompatibleData();

export default storage;
