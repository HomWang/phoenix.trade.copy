import { useTranslation } from "react-i18next";
import type { TwapSliceFillData } from "./types";
import { formatAmount, formatPrice } from "@/utils/format";
import { COLORS } from "@/constants/colors";

interface TwapSliceCardsProps {
  data: TwapSliceFillData[];
}

export function TwapSliceCards({ data }: TwapSliceCardsProps) {
  const { t, i18n } = useTranslation();

  if (data.length === 0) {
    return (
      <div className="py-20 text-center text-gray-500">
        {t("common.noData")}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {data.map(item => {
        const date = new Date(item.time);
        const timeLocale = i18n.language.startsWith("zh")
          ? i18n.language
          : "en-US";
        const timeStr = date.toLocaleString(timeLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        return (
          <div
            key={item.key}
            className="border-border-primary bg-bg-secondary hover:border-primary rounded-lg border p-4 transition-all hover:shadow-md"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-text-primary text-[14px] font-semibold">
                {item.coin}
              </span>
              <span
                className={`rounded px-2 py-1 text-[12px] font-medium ${
                  item.side === "long" ? "text-white" : "text-white"
                }`}
                style={{
                  backgroundColor:
                    item.side === "long" ? COLORS.BUY : COLORS.SELL,
                }}
              >
                {item.side === "long"
                  ? t("traderTabs.buy")
                  : t("traderTabs.sell")}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.time")}:
                </span>
                <span className="text-text-primary text-[12px]">{timeStr}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.value")}:
                </span>
                <span className="text-text-primary text-[12px]">
                  ${formatAmount(item.value, i18n.language, 2)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.quantity")}:
                </span>
                <span className="text-text-primary text-[12px]">
                  {formatAmount(item.quantity, i18n.language, 4)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.price")}:
                </span>
                <span className="text-text-primary text-[12px]">
                  ${formatPrice(item.price, i18n.language, 2)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.closedPnl")}:
                </span>
                <span
                  className={`text-[12px] font-medium ${
                    item.closedPnl >= 0 ? "text-green-600" : "text-red-600"
                  }`}
                  style={{
                    color:
                      item.closedPnl >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE,
                  }}
                >
                  {item.closedPnl >= 0 ? "+" : ""}$
                  {formatAmount(item.closedPnl, i18n.language, 2)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.fee")}:
                </span>
                <span className="text-text-primary text-[12px]">
                  ${formatAmount(item.fee, i18n.language, 4)}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
