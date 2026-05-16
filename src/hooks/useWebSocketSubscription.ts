import { useEffect, useRef } from "react";
import { wsManager } from "../services/websocket";

type SubscriptionType =
  | "webData2"
  | "allMids"
  | "metaAndAssetCtxs"
  | "candleSnapshot"
  | "candle"
  | "l2Book"
  | "trades"
  | "userTwapSliceFills"
  | "userFundings"
  | "activeAssetData"
  | "userState"
  | "userFills";

interface SubscriptionConfig {
  type: SubscriptionType;
  user?: string;
  coin?: string;
  interval?: string;
}

/**
 * 统一的 WebSocket 订阅 Hook
 * 自动处理订阅和清理，防止内存泄漏
 *
 * @example
 * ```tsx
 * useWebSocketSubscription(
 *   { type: "webData2", user: address },
 *   (message) => {
 *     if (message.channel === "webData2") {
 *       console.log(message.data);
 *     }
 *   },
 *   [address] // 依赖项
 * );
 * ```
 */
export function useWebSocketSubscription<T = any>(
  subscription: SubscriptionConfig,
  callback: (message: T) => void,
  deps: React.DependencyList = []
) {
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const callbackRef = useRef(callback);

  // 保持 callback 引用最新
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    // 如果依赖项中有空值或空字符串，不订阅
    if (deps.some(dep => dep == null || dep === "")) {
      // 但仍需清理之前的订阅
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      return;
    }

    // 订阅
    unsubscribeRef.current = wsManager.subscribe(subscription, message =>
      callbackRef.current(message)
    );

    // 清理函数
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, deps);
}

/**
 * 批量订阅 WebSocket 的 Hook
 * 适用于需要订阅多个频道的场景
 *
 * @example
 * ```tsx
 * useWebSocketSubscriptions([
 *   {
 *     subscription: { type: "webData2", user: address },
 *     callback: (msg) => setUserData(msg.data),
 *   },
 *   {
 *     subscription: { type: "trades", coin: "BTC" },
 *     callback: (msg) => setTrades(msg.data),
 *   },
 * ], [address]);
 * ```
 */
export function useWebSocketSubscriptions<T = any>(
  subscriptions: Array<{
    subscription: SubscriptionConfig;
    callback: (message: T) => void;
  }>,
  deps: React.DependencyList = []
) {
  const unsubscribeFnsRef = useRef<Array<() => void>>([]);
  const callbacksRef = useRef(subscriptions.map(s => s.callback));

  // 保持 callbacks 引用最新
  useEffect(() => {
    callbacksRef.current = subscriptions.map(s => s.callback);
  }, [subscriptions]);

  useEffect(() => {
    // 如果依赖项中有空值或空字符串，不订阅
    const hasEmptyDep = deps.some(dep => dep == null || dep === "");

    if (hasEmptyDep) {
      // 但仍需清理之前的订阅
      if (unsubscribeFnsRef.current.length > 0) {
        unsubscribeFnsRef.current.forEach(fn => fn());
        unsubscribeFnsRef.current = [];
      }
      return;
    }

    // 如果没有订阅项，跳过
    if (subscriptions.length === 0) {
      return;
    }

    // 批量订阅
    unsubscribeFnsRef.current = subscriptions.map((sub, index) =>
      wsManager.subscribe(sub.subscription, message =>
        callbacksRef.current[index](message)
      )
    );

    // 清理函数
    return () => {
      unsubscribeFnsRef.current.forEach(fn => fn());
      unsubscribeFnsRef.current = [];
    };
  }, [...deps, subscriptions.length]);
}
