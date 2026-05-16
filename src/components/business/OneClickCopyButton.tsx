import { ThunderboltOutlined } from "@ant-design/icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAtomValue } from "jotai";
import { isLoggedInAtom } from "@/stores";
import OneClickCopyModal from "./OneClickCopyModal";
import AgentWalletModal from "./AgentWalletModal";
import AgentWalletGuard from "./AgentWalletGuard";

interface OneClickCopyButtonProps {
  className?: string; // 自定义样式
  size?: "small" | "medium" | "large"; // 按钮尺寸
  coin: string; // 币种
  side: "long" | "short"; // 方向:做多/做空
  currentPrice: number; // 当前价格
  onSuccess?: () => void; // 复制成功回调
}

export default function OneClickCopyButton({
  className = "",
  size = "medium",
  coin,
  side,
  currentPrice,
  onSuccess,
}: OneClickCopyButtonProps) {
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [agentWalletModalOpen, setAgentWalletModalOpen] = useState(false);
  const isLoggedIn = useAtomValue(isLoggedInAtom);

  // 如果未登录,不显示按钮
  if (!isLoggedIn) {
    return null;
  }

  // 尺寸映射
  const sizeMap = {
    small: "px-3 py-1.5 text-xs",
    medium: "px-4 py-2 text-sm",
    large: "px-5 py-2.5 text-base",
  };

  return (
    <>
      <AgentWalletGuard
        showBanner={false}
        onOpenAgentWalletModal={() => setAgentWalletModalOpen(true)}
      >
        {({ ensureAgentReady }) => (
          <button
            onClick={() => ensureAgentReady(() => setIsModalOpen(true))}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg transition-colors ${sizeMap[size]} ${className}`}
            style={{
              background: "#e8b36f",
              borderColor: "#e8b36f",
              color: "#181a20",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "#f0b90b";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "#e8b36f";
            }}
          >
            <ThunderboltOutlined className="text-base" />
            <span className="hidden lg:block">
              {t("accountValue.oneClickCopy") || "一键复制"}
            </span>
          </button>
        )}
      </AgentWalletGuard>

      <OneClickCopyModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          onSuccess?.();
        }}
        coin={coin}
        side={side}
        currentPrice={currentPrice}
      />

      <AgentWalletModal
        open={agentWalletModalOpen}
        onCancel={() => setAgentWalletModalOpen(false)}
        onSuccess={() => {
          setAgentWalletModalOpen(false);
        }}
      />
    </>
  );
}
