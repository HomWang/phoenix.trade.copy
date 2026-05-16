import { useTranslation } from "react-i18next";
import { formatAmount } from "@/utils";
import type { CompletedPositionData } from "./types";

interface CompletedCardsProps {
  data: CompletedPositionData[];
}

export const CompletedCards = ({ data }: CompletedCardsProps) => {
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
          <div className="mb-3 flex items-center justify-between">
            <span className="text-text-primary text-[14px] font-semibold">
              {position.symbol}
            </span>
            <span
              className={`rounded px-2 py-1 text-[12px] font-medium ${
                position.direction === "long"
                  ? "text-buy bg-[#0ecb81]/20"
                  : "text-sell bg-[#f6465d]/20"
              }`}
            >
              {position.direction === "long"
                ? t("traderTabs.buy")
                : t("traderTabs.sell")}
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.positionSize")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {position.size}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.entryPrice")}:
              </span>
              <span className="text-text-primary text-[12px]">
                $
                {formatAmount(
                  parseFloat(position.open_price),
                  i18n.language,
                  2
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.exitPrice")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {parseFloat(position.close_price) === 0
                  ? "-"
                  : formatAmount(
                      parseFloat(position.close_price),
                      i18n.language,
                      2
                    )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.time")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {new Date(position.start_time).toLocaleDateString(
                  i18n.language
                )}{" "}
                -{" "}
                {new Date(position.end_time).toLocaleDateString(i18n.language)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.duration")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {(() => {
                  const duration = position.end_time - position.start_time;
                  const seconds = Math.abs(Math.floor(duration / 1000));
                  const minutes = Math.floor(seconds / 60);
                  const hours = Math.floor(minutes / 60);
                  const days = Math.floor(hours / 24);

                  if (days > 0) {
                    return `${days}${t("traderTabs.days")} ${hours % 24}${t("traderTabs.hours")}`;
                  } else if (hours > 0) {
                    return `${hours}${t("traderTabs.hours")} ${minutes % 60}${t("traderTabs.minutes")}`;
                  } else if (minutes > 0) {
                    return `${minutes}${t("traderTabs.minutes")} ${seconds % 60}${t("traderTabs.seconds")}`;
                  } else {
                    return `${seconds}${t("traderTabs.seconds")}`;
                  }
                })()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.fee")}:
              </span>
              <span className="text-text-primary text-[12px]">
                $
                {formatAmount(parseFloat(position.total_fee), i18n.language, 4)}
              </span>
            </div>
            <div className="border-btn-default flex justify-between border-t pt-2">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.realizedPnl")}:
              </span>
              <span
                className={`text-[12px] font-medium ${
                  parseFloat(position.profit) >= 0 ? "text-buy" : "text-sell"
                }`}
              >
                {parseFloat(position.profit) >= 0 ? "+" : ""}$
                {formatAmount(parseFloat(position.profit), i18n.language, 2)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
