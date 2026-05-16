import { memo } from "react";
import { motion } from "framer-motion";
import { Card } from "antd";
import {
  TrophyOutlined,
  FireOutlined,
  RocketOutlined,
} from "@ant-design/icons";
import { type KOLData } from "@/services/kol";
import { formatAmount, formatAddress } from "@/utils";

const generateAvatar = (address: string) => {
  const hash = address.slice(2, 10);
  return `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" width="40" height="40"><rect fill="hsl(${parseInt(hash.slice(0, 2), 16)}, 70%, 50%)" width="8" height="8"/></svg>`)}`;
};

interface TraderCardProps {
  trader: KOLData;
  index: number;
  onCardClick: (address: string) => void;
  t: any;
  language: string;
}

const TraderCard = memo(
  ({ trader, index, onCardClick, t, language }: TraderCardProps) => {
    return (
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        whileHover={{ y: -4, scale: 1.01 }}
      >
        <Card
          hoverable
          onClick={() => onCardClick(trader.address)}
          className="h-full cursor-pointer overflow-hidden rounded-lg transition-all"
          styles={{ body: { padding: "12px" } }}
          style={{
            backgroundColor: "#1e2329",
            borderColor: "#2b3139",
            borderWidth: "1px",
            position: "relative",
          }}
        >
          {/* 多空倍数角标 */}
          <div className="absolute top-0 right-0 flex">
            {trader.long_leverage && trader.long_leverage > 0 && (
              <span
                className="text-fs12 rounded px-1.5"
                style={{
                  backgroundColor: "rgba(14, 203, 129, 0.15)",
                  color: "#0ecb81",
                }}
              >
                {trader.long_leverage}x
              </span>
            )}
            {trader.short_leverage && trader.short_leverage > 0 && (
              <span
                className="text-fs12 rounded px-1.5"
                style={{
                  backgroundColor: "rgba(246, 70, 93, 0.15)",
                  color: "#f6465d",
                }}
              >
                {trader.short_leverage}x
              </span>
            )}
          </div>

          <div className="mb-4 flex items-center gap-2">
            <div
              className="overflow-hidden rounded-full"
              style={{ border: "2px solid #e8b36f" }}
            >
              <img
                alt={trader.address}
                src={generateAvatar(trader.address)}
                className="h-6 w-6"
              />
            </div>
            <div className="flex flex-1 items-center">
              <div className="text-sm font-bold">
                {formatAddress(trader.address)}
              </div>
              {trader.remark && (
                <div className="text-text-tertiary ms-2 text-xs">
                  ({trader.remark})
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-start justify-between">
              <div>
                <div className="text-fs12 text-text-secondary">
                  {t("discover.totalValue")}
                </div>
                <div
                  className="text-fs18 font-bold"
                  style={{ color: "#eaecef" }}
                >
                  $ {formatAmount(trader.total, language, 2)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-fs12 text-text-secondary">
                  {t("discover.realizedPnl")}
                </div>
                <div
                  className="text-fs18 font-bold"
                  style={{
                    color: trader.profit >= 0 ? "#0ecb81" : "#f6465d",
                  }}
                >
                  $ {trader.profit >= 0 ? "+" : ""}
                  {formatAmount(trader.profit, language, 2)}
                </div>
                <div className="text-fs12 flex justify-end">
                  <div className="text-text-secondary">
                    {t("accountValue.profitLossRatio")}
                  </div>
                  <div className="ms-2 font-bold" style={{ color: "#eaecef" }}>
                    {trader.risk_reward_ratio}
                  </div>
                </div>
              </div>
            </div>
            <div className="text-fs12 mt-4 flex items-center justify-between">
              <div>
                <div style={{ color: "#848e9c" }}>
                  {t("accountValue.maxDrawdownRatio")}
                </div>
                <div style={{ color: "#eaecef" }}>
                  {trader.max_drawdown_ratio}%
                </div>
              </div>
              <div>
                <div style={{ color: "#848e9c" }}>{t("discover.winRate")}</div>
                <div style={{ color: "#0ecb81" }}>{trader.win_ratio}%</div>
              </div>
              <div>
                <div style={{ color: "#848e9c" }}>
                  {t("discover.perpetualContract")}
                </div>
                <div style={{ color: "#eaecef" }}>
                  $ {formatAmount(trader.future_total, language, 2)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {trader.win_ratio > 80 && (
              <span
                className="text-fs12 rounded-full px-3 py-1"
                style={{
                  backgroundColor: "rgba(14, 203, 129, 0.1)",
                  color: "#0ecb81",
                }}
              >
                <TrophyOutlined className="mr-1" />
                {t("discover.highWinRate")}
              </span>
            )}
            {trader.trade_count > 100 && (
              <span
                className="text-fs12 rounded-full px-3 py-1"
                style={{
                  backgroundColor: "rgba(252, 213, 53, 0.1)",
                  color: "#e8b36f",
                }}
              >
                <FireOutlined className="mr-1" />
                {t("discover.activeTrader")}
              </span>
            )}
            {trader.profit > 1000000 && (
              <span
                className="text-fs12 rounded-full px-3 py-1"
                style={{
                  backgroundColor: "rgba(252, 213, 53, 0.1)",
                  color: "#e8b36f",
                }}
              >
                <RocketOutlined className="mr-1" />
                {t("discover.millionProfit")}
              </span>
            )}
          </div>
        </Card>
      </motion.div>
    );
  }
);

TraderCard.displayName = "TraderCard";

export default TraderCard;
