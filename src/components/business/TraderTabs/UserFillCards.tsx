import { useTranslation } from "react-i18next";
import { formatAmount, formatPrice } from "@/utils";
import { COLORS } from "@/constants";
import { translateTradeAction } from "./utils";
import type { UserFillData } from "./types";

interface UserFillCardsProps {
  data: UserFillData[];
}

export const UserFillCards = ({ data }: UserFillCardsProps) => {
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
      {data.map(fill => (
        <div
          key={fill.key}
          className="bg-bg-tertiary hover:border-primary border-btn-default rounded-lg border p-4 transition-colors"
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex flex-1 items-center gap-2">
              <span className="text-text-primary text-[14px] font-semibold">
                {fill.coin}
              </span>
              <span
                className={`rounded px-2 py-1 text-[12px] font-medium ${
                  fill.action.includes("多") || fill.action.includes("Long")
                    ? "text-buy bg-[#0ecb81]/20"
                    : "text-sell bg-[#f6465d]/20"
                }`}
              >
                {translateTradeAction(fill.action, t)}
              </span>
            </div>
            {fill.tid && (
              <a
                href={`https://app.hyperliquid.xyz/trade/${fill.tid}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary shrink-0 transition-opacity hover:opacity-80"
                title={t("traderTabs.view")}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M12 4L4 12M12 4H6M12 4V10"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </a>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.time")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {new Date(fill.time).toLocaleString(i18n.language, {
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.price")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatPrice(fill.price, i18n.language, 2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.quantity")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(fill.quantity, i18n.language, 4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.startPosition")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(fill.startPosition, i18n.language, 4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.closedPnl")}:
              </span>
              <span
                className={`text-[12px] font-medium ${
                  fill.closedPnl >= 0 ? "text-buy" : "text-sell"
                }`}
              >
                {fill.closedPnl >= 0 ? "+" : ""}$
                {formatAmount(fill.closedPnl, i18n.language, 2)}
              </span>
            </div>
            <div className="border-btn-default flex justify-between border-t pt-2">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.fee")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatAmount(fill.fee, i18n.language, 4)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
