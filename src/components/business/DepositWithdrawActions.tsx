import { Button } from "antd";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useAtomValue } from "jotai";
import { selectedExchangeAtom } from "@/stores/settings";
import DepositModal from "./DepositModal";
import WithdrawModal from "./WithdrawModal";

interface DepositWithdrawActionsProps {
  size?: "small" | "middle" | "large";
  type?: "default" | "primary";
  className?: string;
  vertical?: boolean; // 垂直布局选项
  onSuccess?: () => void; // 成功回调
}

export default function DepositWithdrawActions({
  size = "small",
  type = "primary",
  className = "",
  vertical = false,
  onSuccess,
}: DepositWithdrawActionsProps) {
  const { t } = useTranslation();
  const selectedExchange = useAtomValue(selectedExchangeAtom);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);

  // 只有 hyperliquid 支持充值提币
  if (selectedExchange !== "hyperliquid") {
    return null;
  }

  const handleDepositSuccess = () => {
    setDepositModalOpen(false);
    onSuccess?.();
  };

  const handleWithdrawSuccess = () => {
    setWithdrawModalOpen(false);
    onSuccess?.();
  };

  return (
    <>
      <div
        className={`flex gap-2 ${vertical ? "flex-col" : "flex-row"} ${className}`}
      >
        <Button
          size={size}
          type={type}
          onClick={() => {
            setWithdrawModalOpen(false);
            setDepositModalOpen(true);
          }}
          className={`${vertical ? "w-full" : "flex-1"} ${!vertical ? "min-w-0" : ""}`}
        >
          {t("exchangeAccount.deposit")}
        </Button>
        <Button
          size={size}
          type={type}
          onClick={() => {
            setDepositModalOpen(false);
            setWithdrawModalOpen(true);
          }}
          className={`${vertical ? "w-full" : "flex-1"} ${!vertical ? "min-w-0" : ""}`}
        >
          {t("exchangeAccount.withdraw")}
        </Button>
      </div>

      {/* 充值弹窗 */}
      <DepositModal
        open={depositModalOpen}
        onCancel={() => setDepositModalOpen(false)}
        onSuccess={handleDepositSuccess}
      />

      {/* 提币弹窗 */}
      <WithdrawModal
        open={withdrawModalOpen}
        onCancel={() => setWithdrawModalOpen(false)}
        onSuccess={handleWithdrawSuccess}
      />
    </>
  );
}
