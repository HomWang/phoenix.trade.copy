import { useTranslation } from "react-i18next";
import { formatAmount } from "@/utils";
import { getLedgerTitleAndColor } from "./utils";
import type { LedgerUpdateData } from "./types";

interface LedgerCardsProps {
  data: LedgerUpdateData[];
}

export const LedgerCards = ({ data }: LedgerCardsProps) => {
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
      {data.map(ledger => {
        const { title, color } = getLedgerTitleAndColor(ledger.type, t);

        // 获取查看链接（如果有hash）
        const viewUrl = ledger.hash
          ? `https://app.hyperliquid.xyz/explorer/tx/${ledger.hash}`
          : null;

        return (
          <div
            key={ledger.key}
            className="bg-bg-tertiary hover:border-primary border-btn-default rounded-lg border p-4 transition-colors"
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <span className={`text-[14px] font-semibold ${color}`}>
                {title}
              </span>
              {viewUrl && (
                <a
                  href={viewUrl}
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
                  {new Date(ledger.time).toLocaleString(i18n.language, {
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.value")}:
                </span>
                <span className="text-text-primary text-[12px] font-medium">
                  ${formatAmount(ledger.value, i18n.language, 2)}
                </span>
              </div>
              <div className="border-btn-default flex justify-between border-t pt-2">
                <span className="text-text-secondary text-[12px]">
                  {t("traderTabs.amount")}:
                </span>
                <span className="text-text-primary text-[12px] font-medium">
                  {ledger.amount}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
