import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AccountValue from "@/components/business/AccountValue";
import TraderTabs from "@/components/business/TraderTabs";
import ConnectionStatus from "@/components/business/ConnectionStatus";
import { wsManager } from "@/services/websocket";
import { useWebSocketSubscriptions } from "@/hooks/useWebSocketSubscription";

interface WebData2Response {
  channel: "webData2";
  data: any;
}

interface UserTwapSliceFillsResponse {
  channel: "userTwapSliceFills";
  data: any;
}

interface UserFundingsResponse {
  channel: "userFundings";
  data: any;
}

interface SubscriptionResponse {
  channel: "subscriptionResponse";
  data: {
    method: "subscribe";
    subscription: {
      type: string;
      user: string;
    };
  };
}

type WebSocketMessage =
  | WebData2Response
  | UserTwapSliceFillsResponse
  | UserFundingsResponse
  | SubscriptionResponse;

export default function Trader() {
  const { t } = useTranslation();
  const { address: rawAddress } = useParams<{ address: string }>();
  const address = rawAddress?.toLowerCase();
  const navigate = useNavigate();

  const [webData2, setWebData2] = useState<any>(null);
  const [twapSliceFills, setTwapSliceFills] = useState<any>(null);
  const [userFundings, setUserFundings] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);

  const addressRef = useRef<string | undefined>(address);

  useEffect(() => {
    if (!address) {
      navigate("/", { replace: true });
    }
  }, [address, navigate]);

  useEffect(() => {
    if (!address) return;

    if (addressRef.current !== address) {
      setWebData2(null);
      setTwapSliceFills(null);
      setUserFundings(null);
      window.location.reload();
      return;
    }

    // 连接状态监听
    const checkConnection = () => {
      setIsConnected(wsManager.getReadyState() === WebSocket.OPEN);
    };
    checkConnection();
    const interval = setInterval(checkConnection, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [address]);

  // WebSocket 订阅 - 使用统一的 Hook
  useWebSocketSubscriptions(
    [
      {
        subscription: {
          type: "webData2",
          user: address || "",
        },
        callback: message => {
          if (
            message.channel === "webData2" &&
            message.data.user === addressRef.current
          ) {
            setWebData2(message.data);
          }
        },
      },
      {
        subscription: {
          type: "userTwapSliceFills",
          user: address || "",
        },
        callback: message => {
          if (
            message.channel === "userTwapSliceFills" &&
            message.data.user === addressRef.current
          ) {
            setTwapSliceFills(message.data);
          }
        },
      },
      {
        subscription: {
          type: "userFundings",
          user: address || "",
        },
        callback: message => {
          if (
            message.channel === "userFundings" &&
            message.data.user === addressRef.current
          ) {
            setUserFundings(message.data);
          }
        },
      },
    ],
    [address]
  );

  // 如果 address 不存在，显示加载中或返回 null
  if (!address) {
    return null;
  }

  return (
    <div className="bg-bg-primary min-h-screen">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        {/* 连接状态指示器 */}
        <ConnectionStatus
          isConnected={isConnected}
          title={t("trader.traderProfile")}
        />

        {/* 账户价值图表 */}
        <AccountValue userAddress={address} webData2={webData2} />

        {/* 交易者详情标签页 */}
        <TraderTabs
          userAddress={address}
          webData2={webData2}
          twapSliceFills={twapSliceFills}
          userFundings={userFundings}
        />
      </div>
    </div>
  );
}
