import React from "react";
import { useTranslation } from "react-i18next";

interface BalanceData {
  accountValue: number;
  withdrawable: number;
  totalMarginUsed: number;
  marginUsageRate: number;
  totalPnl: number;
}

interface AccountInfoProps {
  balance: BalanceData | null;
  balanceLoading: boolean;
  className?: string;
}

const AccountInfo: React.FC<AccountInfoProps> = ({
  balance,
  balanceLoading,
  className = "",
}) => {
  const { t } = useTranslation();

  return (
    <div className={`p-2 ${className}`}>
      <div className="text-fs14 font-medium text-white">
        {t("trading.account")}
      </div>
      <div className="text-fs12 mt-2 grid grid-cols-1 gap-y-2">
        {/* Account Balance */}
        <div className="flex items-center justify-between">
          <span className="text-gray-400">{t("trading.accountBalance")}</span>
          <span className="text-white">
            {balanceLoading
              ? "..."
              : `$${balance?.accountValue.toFixed(2) || "0.00"}`}
          </span>
        </div>

        {/* Available Balance */}
        <div className="flex items-center justify-between">
          <span className="text-gray-400">{t("trading.availableBalance")}</span>
          <span className="text-white">
            {balanceLoading
              ? "..."
              : `$${balance?.withdrawable.toFixed(2) || "0.00"}`}
          </span>
        </div>

        {/* Margin Balance */}
        <div className="flex items-center justify-between">
          <span className="text-gray-400">{t("trading.marginBalance")}</span>
          <span className="text-white">
            {balanceLoading
              ? "..."
              : `$${balance?.totalMarginUsed.toFixed(4) || "0.0000"}`}
          </span>
        </div>

        {/* Margin Ratio */}
        <div className="flex items-center justify-between">
          <span className="text-gray-400">{t("trading.marginRatio")}</span>
          <span className="text-white">
            {balanceLoading
              ? "..."
              : `${balance?.marginUsageRate.toFixed(2) || "0.00"}%`}
          </span>
        </div>

        {/* Maintenance Margin */}
        <div className="flex items-center justify-between">
          <span className="text-gray-400">
            {t("trading.maintenanceMargin")}
          </span>
          <span className="text-white">
            {balanceLoading
              ? "..."
              : `$${balance?.totalMarginUsed.toFixed(4) || "0.0000"}`}
          </span>
        </div>

        {/* Unrealized PnL */}
        <div className="flex items-center justify-between">
          <span className="text-gray-400">{t("trading.unrealizedPnL")}</span>
          <span
            className={`text-white ${(balance?.totalPnl || 0) >= 0 ? "text-green-500!" : "text-red-500!"}`}
          >
            {balanceLoading
              ? "..."
              : `$${balance?.totalPnl.toFixed(4) || "0.0000"}`}
          </span>
        </div>
      </div>
    </div>
  );
};

export default AccountInfo;
