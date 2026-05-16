import { useTranslation } from "react-i18next";
import { formatAmount } from "@/utils";
import type { FundingData } from "./types";

interface FundingCardsProps {
  data: FundingData[];
}

export const FundingCards = ({ data }: FundingCardsProps) => {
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
      {data.map(funding => (
        <div
          key={funding.key}
          className="bg-bg-tertiary hover:border-primary border-btn-default rounded-lg border p-4 transition-colors"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-text-primary text-[14px] font-semibold">
              {funding.coin}
            </span>
            <span
              className={`rounded px-2 py-1 text-[12px] font-medium ${
                funding.direction === "long"
                  ? "text-buy bg-[#0ecb81]/20"
                  : "text-sell bg-[#f6465d]/20"
              }`}
            >
              {funding.direction === "long"
                ? t("traderTabs.buy")
                : t("traderTabs.sell")}
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.time")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {new Date(funding.time).toLocaleString(i18n.language, {
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.positionSize")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(funding.positionSize, i18n.language, 4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.fundingRate")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(funding.fundingRate * 100, i18n.language, 4)}%
              </span>
            </div>
            <div className="border-btn-default flex justify-between border-t pt-2">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.fundingFee")}:
              </span>
              <span
                className={`text-[12px] font-medium ${
                  funding.fundingFee >= 0 ? "text-buy" : "text-sell"
                }`}
              >
                {funding.fundingFee >= 0 ? "+" : ""}$
                {formatAmount(funding.fundingFee, i18n.language, 4)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
