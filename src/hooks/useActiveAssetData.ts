import { useState, useEffect, useRef } from "react";
import { useAtomValue } from "jotai";
import { userWalletAddressAtom } from "@/stores";
import {
  getUserActiveAssetData,
  ActiveAssetDataSubscription,
  UserActiveAssetData,
} from "@/services/activeAssets";

export function useActiveAssetData(symbol: string) {
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const [data, setData] = useState<UserActiveAssetData | null>(null);
  const [loading, setLoading] = useState(false);
  const subscriptionRef = useRef<ActiveAssetDataSubscription | null>(null);
  const subscriptionIdRef = useRef<string | null>(null);

  // 初始化获取数据
  useEffect(() => {
    if (!userWalletAddress || !symbol) {
      setData(null);
      return;
    }

    setLoading(true);

    getUserActiveAssetData(userWalletAddress, symbol)
      .then(result => {
        setData(result);
      })
      .catch(error => {
        console.error("Failed to fetch initial active asset data:", error);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [userWalletAddress, symbol]);

  // WebSocket 订阅
  useEffect(() => {
    if (!userWalletAddress || !symbol) {
      return;
    }

    // 创建订阅
    subscriptionRef.current = new ActiveAssetDataSubscription(
      userWalletAddress,
      symbol
    );
    subscriptionIdRef.current = subscriptionRef.current.subscribe(newData => {
      setData(newData);
    });

    return () => {
      // 清理订阅
      if (subscriptionRef.current && subscriptionIdRef.current) {
        subscriptionRef.current.unsubscribe(subscriptionIdRef.current);
        subscriptionRef.current.destroy();
        subscriptionRef.current = null;
        subscriptionIdRef.current = null;
      }
    };
  }, [userWalletAddress]);

  return {
    data,
    loading,
    leverage: data?.leverage.value || 1,
    marginMode: data?.marginMode || "cross",
    accountMode: data?.accountMode || "classic",
  };
}
