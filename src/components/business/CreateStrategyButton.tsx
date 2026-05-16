import { PlusOutlined } from "@ant-design/icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAtomValue } from "jotai";
import { isLoggedInAtom } from "@/stores";
import CreateStrategyModal from "./CreateStrategyModal";
import AgentWalletModal from "./AgentWalletModal";
import AgentWalletGuard from "./AgentWalletGuard";

interface CreateStrategyButtonProps {
  className?: string; // 自定义样式
  size?: "small" | "medium" | "large"; // 按钮尺寸
  variant?: "primary" | "secondary"; // 按钮样式变体
  prefilledData?: {
    // 预填充数据（用于从交易者页面快速创建策略）
    traderId?: string;
    traderName?: string;
    traderAddress?: string;
    type?: "trader" | "address";
    symbol?: string;
    side?: "long" | "short";
    markPrice?: number; // 标记价格（用于计算）
  };
  onSuccess?: () => void; // 创建成功回调
}

export default function CreateStrategyButton({
  className = "",
  size = "medium",
  variant = "secondary",
  prefilledData,
  onSuccess,
}: CreateStrategyButtonProps) {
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

  // 样式变体
  const variantStyles = {
    primary:
      "bg-[#e8b36f] text-[#181a20] hover:bg-[#f0b90b] border-[#e8b36f] font-medium",
    secondary:
      "bg-btn-default text-text-secondary hover:bg-[#3a3f47] hover:text-text-primary border-btn-default",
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
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg transition-colors ${sizeMap[size]} ${variantStyles[variant]} ${className}`}
          >
            <PlusOutlined className="text-base" />
            <span className="hidden lg:block">
              {t("strategy.createStrategy") || "创建策略"}
            </span>
          </button>
        )}
      </AgentWalletGuard>

      <CreateStrategyModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          onSuccess?.();
        }}
        prefilledData={
          prefilledData
            ? {
                traderName: prefilledData.traderName,
                traderAddress: prefilledData.traderAddress || "",
                symbol: prefilledData.symbol || "",
                side: prefilledData.side,
                markPrice: prefilledData.markPrice,
              }
            : undefined
        }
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
