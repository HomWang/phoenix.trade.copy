import { useTranslation } from "react-i18next";
import type { Trade } from "@/types/hyperliquid";

interface RecentTradesProps {
  trades: Trade[];
  hideTitle?: boolean; // 隐藏标题
  hideTime?: boolean; // 隐藏时间列
  maxRows?: number; // 最大显示行数
}

export default function RecentTrades({
  trades = [],
  hideTitle = false,
  hideTime = false,
  maxRows, // 不设置默认值，不限制
}: RecentTradesProps) {
  const { t, i18n } = useTranslation();
  const timeLocale = i18n.language.startsWith("zh") ? i18n.language : "en-US";

  return (
    <div>
      {/* 最近成交标题 */}
      {!hideTitle && (
        <div className="border-border-primary h-10 border-b px-2 leading-10">
          <span className="text-fs14 text-white">
            {t("futures.recentTrades")}
          </span>
        </div>
      )}

      {/* 最近成交表头 */}
      <div
        className={`text-fs12 my-1 grid ${hideTime ? "grid-cols-2" : "grid-cols-3"} phone:px-2 px-2 leading-5 text-gray-500`}
      >
        <span>{t("futures.price")}</span>
        <span className="text-right">{t("futures.amount")}</span>
        {!hideTime && <span className="text-right">{t("futures.time")}</span>}
      </div>

      {/* 最近成交内容 - 可滚动 */}
      <div className="phone:px-2 flex-1 space-y-1 overflow-auto px-2 pb-1">
        {(maxRows ? trades.slice(0, maxRows) : trades).map((trade, idx) => (
          <div
            key={`trade-${idx}-${trade.tid}`}
            className={`text-fs12 grid ${hideTime ? "grid-cols-2" : "grid-cols-3"}`}
          >
            <span
              className={trade.side === "B" ? "text-green-400" : "text-red-400"}
            >
              {trade.px}
            </span>
            <span className="text-right text-gray-400">{trade.sz}</span>
            {!hideTime && (
              <span className="text-right text-gray-500">
                {new Date(trade.time).toLocaleTimeString(timeLocale, {
                  hour12: false,
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
