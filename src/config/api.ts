/**
 * API 配置文件
 */

// 从环境变量获取 API 地址，如果没有则使用默认值
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://demoapi.bestrader.ai/api';

// 请求超时时间（毫秒）
export const REQUEST_TIMEOUT = 30000;

// Token 存储的 key
export const TOKEN_KEY = 'auth_token';

// Refresh Token 存储的 key
export const REFRESH_TOKEN_KEY = 'refresh_token';

// API 端点配置
export const API_ENDPOINTS = {
  // 用户相关
  user: {
    login: '/user/login',
    logout: '/user/logout',
    profile: '/user/profile',
    register: '/user/register',
  },
  // 其他模块...
} as const;
