import { useTranslation } from "react-i18next";
import { formatAmount, formatPrice } from "@/utils";
import type { PositionData } from "./types";

interface PerpetualCardsProps {
  data: PositionData[];
}

export const PerpetualCards = ({ data }: PerpetualCardsProps) => {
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
      {data.map(position => (
        <div
          key={position.key}
          className="bg-bg-tertiary hover:border-primary border-btn-default rounded-lg border p-4 transition-colors"
        >
          <div className="mb-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-text-primary text-[14px] font-semibold">
                  {position.coin}
                </span>
                <span className="text-xs text-gray-400">
                  {position.leverage.toFixed(1)}x
                </span>
                <span className="rounded-sm bg-gray-700 px-1.5 py-0.5 text-[10px] text-gray-300">
                  {t(`traderTabs.${position.leverageType}`)}
                </span>
              </div>
              <span
                className={`rounded px-2 py-1 text-[12px] font-medium ${
                  position.side === "long"
                    ? "text-buy bg-[#0ecb81]/20"
                    : "text-sell bg-[#f6465d]/20"
                }`}
              >
                {position.side === "long"
                  ? t("traderTabs.buy")
                  : t("traderTabs.sell")}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.positionValue")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatAmount(position.positionValue, i18n.language, 2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.entryPrice")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatPrice(position.entryPrice, i18n.language, 2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.markPrice")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatPrice(position.markPrice, i18n.language, 2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.liquidationPrice")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {position.liquidationPrice
                  ? `$${formatPrice(position.liquidationPrice, i18n.language, 2)}`
                  : "-"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.margin")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatAmount(position.margin, i18n.language, 2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.funding")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatAmount(position.funding, i18n.language, 2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.stopLoss")}:
              </span>
              <span className="text-text-secondary text-[12px]">
                {position.stopLoss}
              </span>
            </div>
            <div className="border-btn-default flex justify-between border-t pt-2">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.unrealizedPnl")}:
              </span>
              <span
                className={`text-[12px] font-medium ${
                  position.unrealizedPnl >= 0 ? "text-buy" : "text-sell"
                }`}
              >
                {position.unrealizedPnl >= 0 ? "+" : ""}$
                {formatAmount(position.unrealizedPnl, i18n.language, 2)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
