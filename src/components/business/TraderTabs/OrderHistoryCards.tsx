import { useTranslation } from "react-i18next";
import { formatAmount, formatPrice } from "@/utils";
import { COLORS } from "@/constants";
import { getOrderStatusInfo } from "./utils";
import type { OrderHistoryData } from "./types";

interface OrderHistoryCardsProps {
  data: OrderHistoryData[];
}

export const OrderHistoryCards = ({ data }: OrderHistoryCardsProps) => {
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
      {data.map(order => (
        <div
          key={order.key}
          className="bg-bg-tertiary hover:border-primary border-btn-default rounded-lg border p-4 transition-colors"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-text-primary text-[14px] font-semibold">
              {order.coin}
            </span>
            <span
              className={`rounded px-2 py-1 text-[12px] font-medium ${
                order.side === "long"
                  ? "text-buy bg-[#0ecb81]/20"
                  : "text-sell bg-[#f6465d]/20"
              }`}
            >
              {order.side === "long"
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
                {new Date(order.time).toLocaleString(i18n.language, {
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.orderType")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {order.orderType}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.price")}:
              </span>
              <span className="text-text-primary text-[12px]">
                ${formatPrice(order.price, i18n.language, 2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.quantity")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(order.quantity, i18n.language, 4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.filled")}:
              </span>
              <span className="text-text-primary text-[12px]">
                {formatAmount(order.filledQuantity, i18n.language, 4)}
              </span>
            </div>
            <div className="border-btn-default flex justify-between border-t pt-2">
              <span className="text-text-secondary text-[12px]">
                {t("traderTabs.status")}:
              </span>
              <span
                className={`text-[12px] font-medium ${getOrderStatusInfo(order.status, t).color}`}
              >
                {getOrderStatusInfo(order.status, t).text}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
