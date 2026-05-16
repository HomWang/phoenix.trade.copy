// 用户活跃资产数据服务
import { wsManager } from "./websocket";
import { HyperliquidStateService } from "./hyperliquidState";

export interface UserActiveAssetData {
  leverage: {
    type: "cross" | "isolated";
    value: number;
  };
  marginMode: "cross" | "isolated";
  accountMode?: "classic" | "portfolio";
}

// 获取用户状态（包括账户模式）
export async function getUserState(
  userAddress: string
): Promise<{ accountMode: "classic" | "portfolio" } | null> {
  try {
    // 使用统一的服务获取用户状态
    const data =
      await HyperliquidStateService.getClearinghouseState(userAddress);

    if (!data) {
      return null;
    }

    // 根据返回的数据判断账户模式
    // 如果有 crossMarginSummary 字段，可能表示是统一账户模式
    const accountMode = data?.crossMarginSummary ? "portfolio" : "classic";

    return { accountMode };
  } catch (error) {
    console.error("Failed to fetch user state:", error);
    return null;
  }
}

// 获取用户指定交易对的活跃资产数据
export async function getUserActiveAssetData(
  userAddress: string,
  symbol: string
): Promise<UserActiveAssetData | null> {
  try {
    // 使用 activeAssetData 接口获取用户特定交易对的数据
    const response = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "activeAssetData",
        user: userAddress,
        coin: symbol,
      }),
    });

    if (!response.ok) {
      console.error(
        "API request failed:",
        response.status,
        response.statusText
      );
      return null;
    }

    const data = await response.json();

    if (!data || !data.leverage) {
      return null;
    }

    // 并行获取用户状态（账户模式）
    const stateResponse = await getUserState(userAddress);

    const result = {
      leverage: {
        type: (data.leverage.type as "cross" | "isolated") || "cross",
        value: data.leverage.value || 1,
      },
      marginMode: (data.leverage.type as "cross" | "isolated") || "cross",
      accountMode: stateResponse?.accountMode || "classic",
    };

    return result;
  } catch (error) {
    console.error("Failed to fetch user active asset data:", error);
    return null;
  }
}

// WebSocket 订阅管理器（使用统一的 WebSocket 管理器）
export class ActiveAssetDataSubscription {
  private unsubscribeFn: (() => void) | null = null;
  private userAddress: string;
  private coin: string;
  private callbacks: Map<string, (data: UserActiveAssetData) => void> =
    new Map();

  constructor(userAddress: string, coin: string) {
    this.userAddress = userAddress;
    this.coin = coin;
  }

  // 订阅用户活跃资产数据
  subscribe(callback: (data: UserActiveAssetData) => void): string {
    const subscriptionId = Date.now().toString();
    this.callbacks.set(subscriptionId, callback);

    // 如果是第一个订阅者，建立 WebSocket 订阅
    if (this.callbacks.size === 1) {
      this.unsubscribeFn = wsManager.subscribe(
        {
          type: "activeAssetData",
          user: this.userAddress,
          coin: this.coin,
        },
        message => {
          if (message.channel === "activeAssetData" && message.data) {
            const data = message.data;

            // 验证数据完整性并解析
            if (data.user && data.coin && data.leverage) {
              // 确保是当前订阅的用户和交易对
              if (
                data.user.toLowerCase() === this.userAddress.toLowerCase() &&
                data.coin === this.coin
              ) {
                const assetData: UserActiveAssetData = {
                  leverage: {
                    type: data.leverage.type || "cross",
                    value: data.leverage.value || 1,
                  },
                  marginMode: data.leverage.type || "cross",
                  accountMode: "classic", // WebSocket 暂时不包含账户模式信息
                };

                // 通知所有订阅者
                this.callbacks.forEach(cb => {
                  cb(assetData);
                });
              }
            }
          }
        }
      );
    }

    return subscriptionId;
  }

  // 取消订阅
  unsubscribe(subscriptionId: string) {
    this.callbacks.delete(subscriptionId);

    // 如果没有回调了，取消 WebSocket 订阅
    if (this.callbacks.size === 0 && this.unsubscribeFn) {
      this.unsubscribeFn();
      this.unsubscribeFn = null;
    }
  }

  // 清理资源
  destroy() {
    this.callbacks.clear();
    if (this.unsubscribeFn) {
      this.unsubscribeFn();
      this.unsubscribeFn = null;
    }
  }
}
