/**
 * Axios 请求封装
 * 提供固定 API 地址和动态 API 地址两种实例
 */

import { API_BASE_URL, REQUEST_TIMEOUT, TOKEN_KEY } from "@/config/api";
import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
} from "axios";

/**
 * 请求响应数据结构
 */
export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T;
  timestamp?: number;
}

/**
 * 请求配置扩展
 */
export interface RequestConfig extends AxiosRequestConfig {
  /** 是否显示错误提示 */
  showError?: boolean;
  /** 是否显示成功提示 */
  showSuccess?: boolean;
  /** 成功提示文本 */
  successMessage?: string;
  /** 是否需要 Token */
  needToken?: boolean;
  /** 自定义基础 URL */
  customBaseURL?: string;
}

/**
 * 创建 axios 实例
 */
function createAxiosInstance(baseURL?: string): AxiosInstance {
  const instance = axios.create({
    baseURL: baseURL || API_BASE_URL,
    timeout: REQUEST_TIMEOUT,
    headers: {
      "Content-Type": "application/json",
    },
  });

  // 请求拦截器
  instance.interceptors.request.use(
    (config: any) => {
      const requestConfig = config as RequestConfig;

      // 添加 Token
      if (requestConfig.needToken !== false) {
        // 直接从localStorage获取token，避免storage工具的复杂处理
        const token = localStorage.getItem(TOKEN_KEY);
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }

      // 支持动态基础 URL
      if (requestConfig.customBaseURL) {
        config.baseURL = requestConfig.customBaseURL;
      }

      return config;
    },
    (error: AxiosError) => {
      console.error("请求错误:", error);
      return Promise.reject(error);
    }
  );

  // 响应拦截器
  instance.interceptors.response.use(
    (response: AxiosResponse<ApiResponse>) => {
      const { data, config } = response;
      const requestConfig = config as RequestConfig;

      // 根据业务状态码处理
      if (data.code !== undefined && data.code !== 0 && data.code !== 200) {
        const errorMessage = data.message || "请求失败";
        return Promise.reject(new Error(errorMessage));
      }

      return response;
    },
    (error: AxiosError<ApiResponse>) => {
      const requestConfig = error.config as RequestConfig;

      // 处理不同的错误状态码
      if (error.response) {
        const { status, data } = error.response;
        let errorMessage = data?.message || "请求失败";

        switch (status) {
          case 401:
            errorMessage = "未授权，请重新登录";
            // 可以在这里触发登出逻辑
            break;
          case 403:
            errorMessage = "拒绝访问";
            break;
          case 404:
            errorMessage = "请求资源不存在";
            break;
          case 500:
            errorMessage = "服务器错误";
            break;
          case 502:
            errorMessage = "网关错误";
            break;
          case 503:
            errorMessage = "服务不可用";
            break;
          case 504:
            errorMessage = "网关超时";
            break;
          default:
            errorMessage = data?.message || `请求失败 (${status})`;
        }

        // 错误信息会通过 Promise.reject 传递给调用方处理
      } else if (error.request) {
        // 请求已发送但没有收到响应
        // 错误信息会通过 Promise.reject 传递给调用方处理
      } else {
        // 请求配置出错
        // 错误信息会通过 Promise.reject 传递给调用方处理
      }

      return Promise.reject(error);
    }
  );

  return instance;
}

/**
 * 固定 API 地址的实例
 */
export const request = createAxiosInstance();

/**
 * 创建动态 API 地址的实例
 * @param baseURL 基础 URL
 */
export function createDynamicRequest(baseURL: string): AxiosInstance {
  return createAxiosInstance(baseURL);
}

/**
 * 封装常用的请求方法
 */
class Request {
  private instance: AxiosInstance;

  constructor(instance: AxiosInstance) {
    this.instance = instance;
  }

  /**
   * GET 请求
   */
  get<T = any>(url: string, config?: RequestConfig): Promise<T> {
    return this.instance
      .get<ApiResponse<T>>(url, config)
      .then(res => res.data.data);
  }

  /**
   * POST 请求
   */
  post<T = any>(url: string, data?: any, config?: RequestConfig): Promise<T> {
    return this.instance
      .post<ApiResponse<T>>(url, data, config)
      .then(res => res.data.data);
  }

  /**
   * PUT 请求
   */
  put<T = any>(url: string, data?: any, config?: RequestConfig): Promise<T> {
    return this.instance
      .put<ApiResponse<T>>(url, data, config)
      .then(res => res.data.data);
  }

  /**
   * DELETE 请求
   */
  delete<T = any>(url: string, config?: RequestConfig): Promise<T> {
    return this.instance
      .delete<ApiResponse<T>>(url, config)
      .then(res => res.data.data);
  }

  /**
   * PATCH 请求
   */
  patch<T = any>(url: string, data?: any, config?: RequestConfig): Promise<T> {
    return this.instance
      .patch<ApiResponse<T>>(url, data, config)
      .then(res => res.data.data);
  }

  /**
   * 获取原始 axios 实例
   */
  getInstance(): AxiosInstance {
    return this.instance;
  }
}

/**
 * 固定 API 的请求实例
 */
export const http = new Request(request);

/**
 * 创建动态 API 的请求实例
 */
export function createDynamicHttp(baseURL: string): Request {
  return new Request(createDynamicRequest(baseURL));
}

/**
 * 便捷方法导出
 */
export const get = <T = any>(url: string, config?: RequestConfig) =>
  http.get<T>(url, config);

export const post = <T = any>(
  url: string,
  data?: any,
  config?: RequestConfig
) => http.post<T>(url, data, config);

export const put = <T = any>(url: string, data?: any, config?: RequestConfig) =>
  http.put<T>(url, data, config);

export const del = <T = any>(url: string, config?: RequestConfig) =>
  http.delete<T>(url, config);

export const patch = <T = any>(
  url: string,
  data?: any,
  config?: RequestConfig
) => http.patch<T>(url, data, config);

export default http;
