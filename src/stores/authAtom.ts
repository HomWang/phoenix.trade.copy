import { atom } from "jotai";

/**
 * 认证令牌状态
 * 从 localStorage 中读取初始值
 */
const getInitialAuthToken = (): string => {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem("auth_token") || "";
  } catch (error) {
    console.error("Failed to read auth_token from localStorage:", error);
    return "";
  }
};

// 基础 atom
const baseAuthTokenAtom = atom<string>(getInitialAuthToken());

// 可读写的 auth token atom，自动同步到 localStorage
export const authTokenAtom = atom(
  get => get(baseAuthTokenAtom),
  (get, set, newValue: string) => {
    set(baseAuthTokenAtom, newValue);
    try {
      if (newValue) {
        localStorage.setItem("auth_token", newValue);
      } else {
        localStorage.removeItem("auth_token");
      }
    } catch (error) {
      console.error("Failed to write auth_token to localStorage:", error);
    }
  }
);

// 派生的登录状态 atom
export const isLoggedInAtom = atom(get => !!get(authTokenAtom));
