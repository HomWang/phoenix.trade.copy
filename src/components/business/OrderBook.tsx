import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { OrderBookLevel } from "@/types/hyperliquid";
import { formatPrice } from "@/utils/format";
import { PRICE_COLOR_CLASSES } from "@/utils/colors";

interface OrderBookProps {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  currentPrice: string;
  markPrice: string;
  onPriceClick?: (price: number) => void;
  hideTitle?: boolean; // 隐藏标题
  hideAmount?: boolean; // 隐藏数量列
  maxRows?: number; // 最大显示行数（买/卖各maxRows条）
}

export default function OrderBook({
  bids = [],
  asks = [],
  currentPrice,
  markPrice,
  onPriceClick,
  hideTitle = false,
  hideAmount = false,
  maxRows = 8, // 默认8条
}: OrderBookProps) {
  const { t } = useTranslation();

  // 计算累积总量和百分比
  const { askData, bidData, globalMaxTotal } = useMemo(() => {
    const allAsks = asks || [];
    const allBids = bids || [];

    // 卖单从低价到高价累积
    const askTotals = allAsks.map((_, idx) =>
      allAsks
        .slice(0, idx + 1)
        .reduce((sum, item) => sum + parseFloat(item.sz), 0)
    );

    const bidTotals = allBids.map((_, idx) =>
      allBids
        .slice(0, idx + 1)
        .reduce((sum, item) => sum + parseFloat(item.sz), 0)
    );

    const maxTotal = Math.max(
      ...(askTotals.length > 0 ? askTotals : [0]),
      ...(bidTotals.length > 0 ? bidTotals : [0])
    );

    return {
      askData: allAsks.slice(0, maxRows).map((ask, idx) => ({
        ...ask,
        total: askTotals[idx],
        percentage: maxTotal > 0 ? (askTotals[idx] / maxTotal) * 100 : 0,
      })),
      bidData: allBids.slice(0, maxRows).map((bid, idx) => ({
        ...bid,
        total: bidTotals[idx],
        percentage: maxTotal > 0 ? (bidTotals[idx] / maxTotal) * 100 : 0,
      })),
      globalMaxTotal: maxTotal,
    };
  }, [asks, bids, maxRows]);

  return (
    <div className="">
      {/* 订单簿标题 */}
      {!hideTitle && (
        <div className="border-border-primary h-10 border-b px-2 leading-10">
          <span className="text-fs14 text-white">{t("futures.orderBook")}</span>
        </div>
      )}

      {/* 订单簿表头 */}
      <div
        className={`text-fs12 my-1 grid ${hideAmount ? "grid-cols-2" : "grid-cols-3"} px-2 leading-5 text-gray-500 sm:px-2`}
      >
        <span>{t("futures.price")}</span>
        {!hideAmount && (
          <span className="text-right">{t("futures.amount")}</span>
        )}
        <span className="text-right">{t("futures.total")}</span>
      </div>

      {/* 订单簿内容 - 可滚动 */}
      <div className="phone:px-2 flex-1 overflow-auto px-2 pb-1">
        {/* 卖单 - 倒序显示（高价在上，低价在下） */}
        <div>
          {askData
            .slice()
            .reverse()
            .map((ask, displayIdx) => (
              <div
                key={`ask-${displayIdx}-${ask.px}`}
                className={`text-fs12 hover:bg-bg-secondary/50 relative grid cursor-pointer ${hideAmount ? "grid-cols-2" : "grid-cols-3"}`}
                onClick={() => onPriceClick?.(parseFloat(ask.px))}
              >
                {/* 背景堆积条 */}
                <div
                  className={`absolute top-0 right-0 h-full ${PRICE_COLOR_CLASSES.downBgOpacity}`}
                  style={{ width: `${ask.percentage}%` }}
                />
                {/* 内容 */}
                <span className={`relative z-10 ${PRICE_COLOR_CLASSES.down}`}>
                  {ask.px}
                </span>
                {!hideAmount && (
                  <span className="relative z-10 text-right text-gray-400">
                    {ask.sz}
                  </span>
                )}
                <span className="text-fs12 relative z-10 text-right text-gray-500">
                  {formatPrice(ask.total, "en-US", 2)}
                </span>
              </div>
            ))}
        </div>

        {/* 最新价格 */}
        <div className="phone:my-2 my-[1px] flex items-center">
          <span className="text-fs18 font-bold">{currentPrice || "--"}</span>
          <span className="text-fs12 ms-2 text-gray-400">{markPrice}</span>
        </div>

        {/* 买单 */}
        <div>
          {bidData.map((bid, idx) => (
            <div
              key={`bid-${idx}-${bid.px}`}
              className={`text-fs12 hover:bg-bg-secondary/50 relative grid cursor-pointer ${hideAmount ? "grid-cols-2" : "grid-cols-3"}`}
              onClick={() => onPriceClick?.(parseFloat(bid.px))}
            >
              {/* 背景堆积条 */}
              <div
                className={`absolute top-0 right-0 h-full ${PRICE_COLOR_CLASSES.upBgOpacity}`}
                style={{ width: `${bid.percentage}%` }}
              />
              {/* 内容 */}
              <span className={`relative z-10 ${PRICE_COLOR_CLASSES.up}`}>
                {bid.px}
              </span>
              {!hideAmount && (
                <span className="relative z-10 text-right text-gray-400">
                  {bid.sz}
                </span>
              )}
              <span className="text-fs12 relative z-10 text-right text-gray-500">
                {formatPrice(bid.total, "en-US", 2)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
