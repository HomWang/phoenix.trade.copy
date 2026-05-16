import { Tag } from "antd";
import { WifiOutlined, DisconnectOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

interface ConnectionStatusProps {
  isConnected: boolean;
  title?: string;
  className?: string;
}

export default function ConnectionStatus({
  isConnected,
  title,
  className = "",
}: ConnectionStatusProps) {
  const { t } = useTranslation();

  return (
    <div
      className={`text-fs12 flex h-6 items-center justify-between leading-6 ${className}`}
    >
      {title && <div className="text-text-secondary text-sm">{title}</div>}
      <div className={isConnected ? "text-buy" : "text-sell"}>
        <span>{isConnected ? <WifiOutlined /> : <DisconnectOutlined />}</span>
        <span className="text-fs12 ms-1">
          {isConnected ? t("trader.live") : t("trader.connecting")}
        </span>
      </div>
    </div>
  );
}
