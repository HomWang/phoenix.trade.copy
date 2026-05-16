import { useEffect, useRef, useState } from "react";
import {
  getUserActiveAssetData,
  UserActiveAssetData,
  ActiveAssetDataSubscription,
} from "../../../services/activeAssets";

interface UseActiveAssetDataOptions {
  userAddress?: string;
  symbol: string;
  enabled?: boolean;
}

export function useActiveAssetData({
  userAddress,
  symbol,
  enabled = true,
}: UseActiveAssetDataOptions) {
  const [data, setData] = useState<UserActiveAssetData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscriptionRef = useRef<ActiveAssetDataSubscription | null>(null);
  const subscriptionIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !userAddress || !symbol) {
      return;
    }

    let isMounted = true;

    const fetchInitialData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const initialData = await getUserActiveAssetData(userAddress, symbol);
        if (isMounted) {
          setData(initialData);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to fetch data");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    const setupSubscription = () => {
      // 清理现有订阅
      if (subscriptionRef.current && subscriptionIdRef.current) {
        subscriptionRef.current.unsubscribe(subscriptionIdRef.current);
      }

      // 创建新的订阅
      subscriptionRef.current = new ActiveAssetDataSubscription(
        userAddress,
        symbol
      );
      subscriptionIdRef.current = subscriptionRef.current.subscribe(newData => {
        if (isMounted) {
          setData(newData);
        }
      });
    };

    // 先获取初始数据，然后设置实时订阅
    fetchInitialData().then(() => {
      if (isMounted) {
        setupSubscription();
      }
    });

    return () => {
      isMounted = false;

      // 清理订阅
      if (subscriptionRef.current && subscriptionIdRef.current) {
        subscriptionRef.current.unsubscribe(subscriptionIdRef.current);
      }
    };
  }, [userAddress, symbol, enabled]);

  // 手动刷新数据
  const refetch = async () => {
    if (!userAddress || !symbol) return;

    setIsLoading(true);
    setError(null);

    try {
      const freshData = await getUserActiveAssetData(userAddress, symbol);
      setData(freshData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refetch data");
    } finally {
      setIsLoading(false);
    }
  };

  return {
    data,
    isLoading,
    error,
    refetch,
  };
}
