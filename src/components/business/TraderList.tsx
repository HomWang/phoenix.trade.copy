import { useEffect, useState, useMemo, useRef } from "react";
import { Spin, Input } from "antd";
import { useNavigate } from "react-router-dom";
import { SearchOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { kolApi, type KOLData } from "@/services/kol";
import { formatAmount } from "@/utils/format";

const ITEM_HEIGHT = 40;
const BUFFER_COUNT = 3;

export default function TraderList() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [traders, setTraders] = useState<KOLData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchValue, setSearchValue] = useState("");
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(600);
  const listRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadTraders();
  }, []);

  // 动态计算容器高度
  useEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        const height = containerRef.current.clientHeight;
        setContainerHeight(height);
      }
    };

    // 初始计算
    updateHeight();

    // 监听窗口大小变化
    window.addEventListener("resize", updateHeight);

    // 使用 ResizeObserver 监听容器自身大小变化
    const resizeObserver = new ResizeObserver(updateHeight);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener("resize", updateHeight);
      resizeObserver.disconnect();
    };
  }, []);

  const loadTraders = async () => {
    try {
      setLoading(true);
      const response = await kolApi.getKOLList({
        order: "total",
        orderby: "desc",
      });

      let data = response || [];
      if (Array.isArray(data)) {
        setTraders(data as unknown as KOLData[]);
      }
    } catch (error) {
      console.error("Failed to load traders:", error);
    } finally {
      setLoading(false);
    }
  };

  // 根据搜索关键词过滤交易员列表
  const filteredTraders = useMemo(() => {
    if (!searchValue.trim()) {
      return traders;
    }
    return traders.filter(trader =>
      trader.address.toLowerCase().includes(searchValue.toLowerCase())
    );
  }, [traders, searchValue]);

  // 计算虚拟列表可见项
  const visibleItems = useMemo(() => {
    const visibleCount = Math.ceil(containerHeight / ITEM_HEIGHT);
    const startIndex = Math.max(
      0,
      Math.floor(scrollTop / ITEM_HEIGHT) - BUFFER_COUNT
    );
    const endIndex = Math.min(
      filteredTraders.length,
      startIndex + visibleCount + BUFFER_COUNT * 2
    );
    return {
      startIndex,
      endIndex,
      offsetY: startIndex * ITEM_HEIGHT,
      totalHeight: filteredTraders.length * ITEM_HEIGHT,
    };
  }, [scrollTop, filteredTraders.length, containerHeight]);

  return (
    <div className="bg-bg-primary flex h-full flex-col" ref={containerRef}>
      {/* 搜索框 */}
      <div className="border-border-primary flex h-[60px] items-center gap-2 border-b px-2 leading-[60px]">
        <span className="text-fs14 flex-none text-white">交易员</span>
        <Input
          placeholder={t("home.searchTrader") || "搜索交易员地址..."}
          prefix={<SearchOutlined className="text-gray-500" />}
          value={searchValue}
          onChange={e => setSearchValue(e.target.value)}
          allowClear
          className="w-full"
        />
      </div>

      {/* 表头 */}
      <div className="border-border-primary border-b p-2">
        <div className="text-fs12 grid grid-cols-2 gap-2 text-gray-500">
          <div>{t("home.traderAddress")}</div>
          <div className="flex items-center justify-end gap-2">
            <div className="text-right">{t("home.totalProfit")}</div>
            <div className="min-w-12 text-right">{t("home.winRate")}</div>
          </div>
        </div>
      </div>

      {/* 虚拟列表 */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <Spin size="large" />
        </div>
      ) : filteredTraders.length > 0 ? (
        <div
          className="flex-1 overflow-auto"
          ref={listRef}
          onScroll={e => setScrollTop(e.currentTarget.scrollTop)}
          style={{ minHeight: 0 }}
        >
          <div
            style={{
              height: `${visibleItems.totalHeight}px`,
              position: "relative",
            }}
          >
            <div style={{ transform: `translateY(${visibleItems.offsetY}px)` }}>
              {filteredTraders
                .slice(visibleItems.startIndex, visibleItems.endIndex)
                .map(trader => (
                  <div
                    key={trader.address}
                    className="hover:bg-btn-default/30 flex cursor-pointer px-2 transition-colors"
                    onClick={() => navigate(`/trader/${trader.address}`)}
                    style={{
                      height: `${ITEM_HEIGHT}px`,
                      boxSizing: "border-box",
                    }}
                  >
                    <div className="text-fs12 flex flex-1 items-center gap-2">
                      <div className="flex flex-1 items-center gap-1 font-mono font-medium text-white">
                        <span>
                          {trader.address.slice(2, 4)}..
                          {trader.address.slice(-4)}
                        </span>
                        {trader.long_leverage && trader.long_leverage > 0 && (
                          <span
                            className="text-fs12 text-buy rounded px-1 py-0.5"
                            style={{
                              backgroundColor: "rgba(14, 203, 129, 0.15)",
                            }}
                          >
                            {trader.long_leverage}x
                          </span>
                        )}
                        {trader.short_leverage && trader.short_leverage > 0 && (
                          <span
                            className="text-fs12 text-sell rounded px-1 py-0.5"
                            style={{
                              backgroundColor: "rgba(246, 70, 93, 0.15)",
                            }}
                          >
                            {trader.short_leverage}x
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <div
                          className={`text-right font-bold ${
                            trader.profit >= 0 ? "text-buy" : "text-sell"
                          }`}
                        >
                          {trader.profit >= 0 ? "+" : ""}$
                          {formatAmount(trader.profit, i18n.language, 2)}
                        </div>
                        <div className="min-w-12 text-right font-bold text-white">
                          {trader.win_ratio ? trader.win_ratio : "0"}%
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center text-gray-500">
          {searchValue.trim()
            ? t("home.noMatchingTraders") || "未找到匹配的交易员"
            : t("home.noTraders")}
        </div>
      )}
    </div>
  );
}
