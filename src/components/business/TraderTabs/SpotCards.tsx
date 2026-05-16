import { useTranslation } from "react-i18next";
import { formatAmount } from "@/utils";
import type { SpotBalanceData } from "./types";

interface SpotCardsProps {
  data: SpotBalanceData[];
}

export const SpotCards = ({ data }: SpotCardsProps) => {
  const { t, i18n } = useTranslation();

  if (data.length === 0) {
    return (
      <div className="py-20 text-center text-gray-500">
        {t("common.noData")}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 py-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {data.map(balance => (
        <div
          key={balance.key}
          className="bg-bg-tertiary hover:border-primary border-btn-default rounded-lg border p-4 transition-colors"
        >
          <div className="mb-3">
            <span className="text-text-primary text-[14px] font-semibold">
              {balance.coin}
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.total")}:
              </span>
              <span className="text-text-primary text-[12px] font-medium">
                {formatAmount(balance.total, i18n.language, 4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.available")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(balance.available, i18n.language, 4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.hold")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(balance.hold, i18n.language, 4)}
              </span>
            </div>
            <div className="border-btn-default flex justify-between border-t pt-2">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.entryNtl")}:
              </span>
              <span className="text-text-primary text-[12px] font-medium">
                ${formatAmount(balance.entryNtl, i18n.language, 2)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
