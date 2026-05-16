/**
 * Cookie 封装工具
 * 支持设置、获取、删除、批量操作等功能
 */

export interface CookieOptions {
  /** 过期时间（天数） */
  expires?: number;
  /** 过期时间（Date 对象） */
  expiresDate?: Date;
  /** 路径 */
  path?: string;
  /** 域名 */
  domain?: string;
  /** 是否安全传输（HTTPS） */
  secure?: boolean;
  /** SameSite 属性 */
  sameSite?: 'Strict' | 'Lax' | 'None';
  /** HttpOnly（仅服务器端设置有效） */
  httpOnly?: boolean;
}

/**
 * Cookie 工具类
 */
class Cookie {
  /**
   * 设置 Cookie
   * @param name Cookie 名称
   * @param value Cookie 值
   * @param options 选项
   */
  set(name: string, value: any, options: CookieOptions = {}): void {
    try {
      let cookieString = `${encodeURIComponent(name)}=${encodeURIComponent(
        typeof value === 'object' ? JSON.stringify(value) : value
      )}`;

      // 设置过期时间
      if (options.expires) {
        const date = new Date();
        date.setTime(date.getTime() + options.expires * 24 * 60 * 60 * 1000);
        cookieString += `; expires=${date.toUTCString()}`;
      } else if (options.expiresDate) {
        cookieString += `; expires=${options.expiresDate.toUTCString()}`;
      }

      // 设置路径
      cookieString += `; path=${options.path || '/'}`;

      // 设置域名
      if (options.domain) {
        cookieString += `; domain=${options.domain}`;
      }

      // 设置安全传输
      if (options.secure) {
        cookieString += '; secure';
      }

      // 设置 SameSite
      if (options.sameSite) {
        cookieString += `; SameSite=${options.sameSite}`;
      }

      document.cookie = cookieString;
    } catch (error) {
      console.error('Cookie set error:', error);
    }
  }

  /**
   * 获取 Cookie
   * @param name Cookie 名称
   * @param defaultValue 默认值
   */
  get<T = string>(name: string, defaultValue?: T): T | null {
    try {
      const nameEQ = encodeURIComponent(name) + '=';
      const cookies = document.cookie.split(';');

      for (let cookie of cookies) {
        cookie = cookie.trim();
        if (cookie.indexOf(nameEQ) === 0) {
          const value = decodeURIComponent(
            cookie.substring(nameEQ.length)
          );

          // 尝试解析 JSON
          try {
            return JSON.parse(value) as T;
          } catch {
            return value as T;
          }
        }
      }

      return defaultValue ?? null;
    } catch (error) {
      console.error('Cookie get error:', error);
      return defaultValue ?? null;
    }
  }

  /**
   * 删除 Cookie
   * @param name Cookie 名称
   * @param options 选项（需要匹配设置时的 path 和 domain）
   */
  remove(name: string, options: Pick<CookieOptions, 'path' | 'domain'> = {}): void {
    this.set(name, '', {
      ...options,
      expires: -1,
    });
  }

  /**
   * 检查 Cookie 是否存在
   * @param name Cookie 名称
   */
  has(name: string): boolean {
    return this.get(name) !== null;
  }

  /**
   * 获取所有 Cookie
   */
  getAll(): Record<string, string> {
    try {
      const cookies: Record<string, string> = {};
      const cookieArray = document.cookie.split(';');

      for (let cookie of cookieArray) {
        cookie = cookie.trim();
        const [name, value] = cookie.split('=');
        if (name && value) {
          cookies[decodeURIComponent(name)] = decodeURIComponent(value);
        }
      }

      return cookies;
    } catch (error) {
      console.error('Cookie getAll error:', error);
      return {};
    }
  }

  /**
   * 清空所有 Cookie
   */
  clear(options?: Pick<CookieOptions, 'path' | 'domain'>): void {
    const cookies = this.getAll();
    Object.keys(cookies).forEach(name => {
      this.remove(name, options);
    });
  }

  /**
   * 获取所有 Cookie 名称
   */
  keys(): string[] {
    return Object.keys(this.getAll());
  }

  /**
   * 批量设置 Cookie
   */
  setMultiple(items: Record<string, any>, options?: CookieOptions): void {
    Object.entries(items).forEach(([name, value]) => {
      this.set(name, value, options);
    });
  }

  /**
   * 批量获取 Cookie
   */
  getMultiple<T extends Record<string, any>>(names: string[]): Partial<T> {
    const result: any = {};
    names.forEach(name => {
      result[name] = this.get(name);
    });
    return result;
  }

  /**
   * 批量删除 Cookie
   */
  removeMultiple(names: string[], options?: Pick<CookieOptions, 'path' | 'domain'>): void {
    names.forEach(name => {
      this.remove(name, options);
    });
  }

  /**
   * 获取 Cookie 字符串长度（估算大小）
   */
  size(): number {
    return document.cookie.length;
  }
}

// 创建单例实例
export const cookie = new Cookie();

// 便捷方法导出
export const setCookie = (name: string, value: any, options?: CookieOptions) =>
  cookie.set(name, value, options);

export const getCookie = <T = string>(name: string, defaultValue?: T) =>
  cookie.get<T>(name, defaultValue);

export const removeCookie = (name: string, options?: Pick<CookieOptions, 'path' | 'domain'>) =>
  cookie.remove(name, options);

export const clearCookie = (options?: Pick<CookieOptions, 'path' | 'domain'>) =>
  cookie.clear(options);

export const hasCookie = (name: string) =>
  cookie.has(name);

export default cookie;
