/**
 * WebSocket 单例管理器
 * 统一管理所有 WebSocket 连接和订阅
 */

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

interface Subscription {
  type: SubscriptionType;
  coin?: string;
  interval?: string;
  user?: string;
}

type MessageCallback = (message: any) => void;

class WebSocketManager {
  private static instance: WebSocketManager | null = null;
  private ws: WebSocket | null = null;
  private url: string = "wss://api.hyperliquid.xyz/ws";
  private callbacks: Map<string, Set<MessageCallback>> = new Map();
  private subscriptions: Set<string> = new Set();
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private reconnectTimeout: number | null = null;
  private shouldReconnect: boolean = true;

  private constructor() {}

  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  /**
   * 连接到 WebSocket
   */
  connect(url?: string): void {
    if (url) {
      this.url = url;
    }

    if (
      this.ws?.readyState === WebSocket.OPEN ||
      this.ws?.readyState === WebSocket.CONNECTING
    ) {
      return;
    }

    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      // 重新订阅所有之前的订阅
      this.subscriptions.forEach(subKey => {
        const sub = JSON.parse(subKey);
        this.send({
          method: "subscribe",
          subscription: sub,
        });
      });
    };

    this.ws.onmessage = event => {
      try {
        const message = JSON.parse(event.data);
        const channel = message.channel;

        if (channel) {
          // 为 user 相关的消息构建特定的 channel
          let specificChannel = channel;

          if (
            (channel === "webData2" ||
              channel === "userTwapSliceFills" ||
              channel === "userFundings") &&
            message.data?.user
          ) {
            specificChannel = `${channel}:${message.data.user}`;
          }

          // 触发特定 channel 的回调
          if (this.callbacks.has(specificChannel)) {
            this.callbacks.get(specificChannel)?.forEach(callback => {
              callback(message);
            });
          }

          // 也触发通用 channel 的回调（向后兼容）
          if (specificChannel !== channel && this.callbacks.has(channel)) {
            this.callbacks.get(channel)?.forEach(callback => {
              callback(message);
            });
          }
        }

        // 也触发通用回调
        if (this.callbacks.has("*")) {
          this.callbacks.get("*")?.forEach(callback => {
            callback(message);
          });
        }
      } catch (error) {
        console.error("WebSocket message parse error:", error);
      }
    };

    this.ws.onerror = () => {
      // WebSocket 错误在生产环境静默处理
      if (import.meta.env.DEV) {
        console.warn("[WebSocket] Connection error");
      }
    };

    this.ws.onclose = () => {
      if (
        this.shouldReconnect &&
        this.reconnectAttempts < this.maxReconnectAttempts
      ) {
        this.reconnectAttempts++;
        const delay = Math.min(
          1000 * Math.pow(2, this.reconnectAttempts),
          30000
        );
        this.reconnectTimeout = window.setTimeout(() => {
          this.connect();
        }, delay);
      }
    };
  }

  /**
   * 订阅频道
   */
  subscribe(subscription: Subscription, callback: MessageCallback): () => void {
    // 确保连接已建立
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.connect();
    }

    // 生成订阅key
    const subKey = JSON.stringify(subscription);
    const isNewSubscription = !this.subscriptions.has(subKey);

    // 只在首次订阅时添加和发送消息
    if (isNewSubscription) {
      this.subscriptions.add(subKey);

      // 发送订阅消息
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send({
          method: "subscribe",
          subscription,
        });
      }
    }

    // 注册回调
    const channel =
      subscription.type === "candle" && subscription.coin
        ? "candle"
        : subscription.type === "l2Book" && subscription.coin
          ? "l2Book"
          : subscription.type === "trades" && subscription.coin
            ? "trades"
            : subscription.type === "webData2" && subscription.user
              ? `webData2:${subscription.user}`
              : subscription.type === "userTwapSliceFills" && subscription.user
                ? `userTwapSliceFills:${subscription.user}`
                : subscription.type === "userFundings" && subscription.user
                  ? `userFundings:${subscription.user}`
                  : subscription.type;

    if (!this.callbacks.has(channel)) {
      this.callbacks.set(channel, new Set());
    }
    this.callbacks.get(channel)!.add(callback);

    // 返回取消订阅函数
    return () => {
      this.unsubscribe(subscription, callback);
    };
  }

  /**
   * 取消订阅
   */
  unsubscribe(subscription: Subscription, callback: MessageCallback): void {
    const subKey = JSON.stringify(subscription);

    const channel =
      subscription.type === "candle" && subscription.coin
        ? "candle"
        : subscription.type === "l2Book" && subscription.coin
          ? "l2Book"
          : subscription.type === "trades" && subscription.coin
            ? "trades"
            : subscription.type === "webData2" && subscription.user
              ? `webData2:${subscription.user}`
              : subscription.type === "userTwapSliceFills" && subscription.user
                ? `userTwapSliceFills:${subscription.user}`
                : subscription.type === "userFundings" && subscription.user
                  ? `userFundings:${subscription.user}`
                  : subscription.type;

    // 移除回调
    this.callbacks.get(channel)?.delete(callback);

    // 如果该频道没有回调了，发送取消订阅消息并清理订阅记录
    if (this.callbacks.get(channel)?.size === 0) {
      this.callbacks.delete(channel);
      this.subscriptions.delete(subKey);

      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send({
          method: "unsubscribe",
          subscription,
        });
      }
    }
  }

  /**
   * 发送消息
   */
  private send(data: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  /**
   * 获取当前连接状态
   */
  getReadyState(): number | null {
    return this.ws?.readyState ?? null;
  }

  /**
   * 断开连接
   */
  disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.clear();
    this.subscriptions.clear();
  }

  /**
   * 销毁实例
   */
  static destroy(): void {
    if (WebSocketManager.instance) {
      WebSocketManager.instance.disconnect();
      WebSocketManager.instance = null;
    }
  }
}

// 导出单例实例
export const wsManager = WebSocketManager.getInstance();

// 导出类型
export type { Subscription, MessageCallback };
