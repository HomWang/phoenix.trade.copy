import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Dropdown, Button, Spin, App, Typography, Input, Space } from "antd";
import {
  FilterOutlined,
  DownOutlined,
  ArrowUpOutlined,
} from "@ant-design/icons";
import { kolApi, type KOLData } from "@/services/kol";
import { searchHistory } from "@/utils";
import { useNavigate } from "react-router-dom";
import TraderCard from "@/components/business/TraderCard";

const { Title, Paragraph } = Typography;

type SortType =
  | "total"
  | "win_ratio"
  | "risk_reward_ratio"
  | "trade_count"
  | "profit_trade_count"
  | "max_drawdown_ratio"
  | "profit";
type OrderBy = "asc" | "desc";
type TabType = "ranking" | "whale_order" | "whale_deposit" | "arena";

const Discover = () => {
  const { t, i18n } = useTranslation();
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState<TabType>("ranking");
  const [sortBy, setSortBy] = useState<SortType>("total");
  const [orderBy, setOrderBy] = useState<OrderBy>("desc");
  const [loading, setLoading] = useState(false);
  const [kolData, setKolData] = useState<KOLData[]>([]);
  const [searchAddress, setSearchAddress] = useState("");
  const [showBackTop, setShowBackTop] = useState(false);
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    try {
      const response = await kolApi.getKOLList({
        order: sortBy,
        orderby: orderBy,
      });
      setKolData(response as unknown as KOLData[]);
    } catch (error: any) {
      message.error(error?.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [sortBy, orderBy]);

  // 监听滚动显示/隐藏返回顶部按钮
  useEffect(() => {
    const handleScroll = () => {
      // 当滚动超过 300px 时显示按钮
      setShowBackTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // 返回顶部函数
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleSearch = useCallback(
    (address: string) => {
      if (!address.trim()) return;
      searchHistory.addHistory(address.trim());
      navigate(`/trader/${address.trim()}`);
    },
    [navigate]
  );

  const handleSearchFromInput = () => {
    handleSearch(searchAddress);
  };

  const sortItems = [
    { key: "total", label: t("discover.totalValue") }, // 总资产
    { key: "win_ratio", label: t("discover.winRate") }, // 胜率
    {
      key: "risk_reward_ratio",
      label: t("accountValue.currentProfitLossRatio"),
    }, // 盈亏比
    { key: "trade_count", label: t("discover.tradeCount") }, // 交易次数
    { key: "profit_trade_count", label: t("discover.profitTradeCount") }, // 盈利次数
    { key: "max_drawdown_ratio", label: t("accountValue.maxDrawdownRatio") }, // 最大回撤率
    { key: "profit", label: t("accountValue.totalProfit") }, // 未实现盈亏
  ].map(item => ({
    ...item,
    className: item.key === sortBy ? "text-primary font-bold" : "",
  }));

  return (
    <div
      className="relative min-h-screen overflow-hidden"
      style={{ backgroundColor: "#181A20", color: "#eaecef" }}
    >
      <div className="relative z-10 px-3 py-10 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-12 text-center"
          >
            <Title
              level={1}
              className="mb-4 text-5xl font-black md:text-6xl"
              style={{ color: "#eaecef" }}
            >
              {t("discover.title")}
            </Title>
            <Paragraph className="text-xl" style={{ color: "#848e9c" }}>
              {t("discover.subtitle")}
            </Paragraph>
          </motion.div>

          <div className="mx-auto mb-8 max-w-2xl">
            <Space.Compact size="large" style={{ width: "100%" }}>
              <Input
                size="large"
                placeholder={
                  t("home.searchTraderPlaceholder") || "输入交易者地址..."
                }
                value={searchAddress}
                onChange={e => setSearchAddress(e.target.value)}
                onPressEnter={handleSearchFromInput}
              />
              <Button
                type="primary"
                size="large"
                onClick={handleSearchFromInput}
                style={{
                  backgroundColor: "#e8b36f",
                  borderColor: "#e8b36f",
                  color: "#181a20",
                  fontWeight: "600",
                }}
              >
                {t("discover.search")}
              </Button>
            </Space.Compact>
          </div>

          {/* 标签切换 */}
          <div className="text-fs16 mb-6 flex flex-wrap gap-6">
            <button
              onClick={() => setActiveTab("ranking")}
              className={`relative pb-3 font-medium transition-all ${
                activeTab === "ranking"
                  ? "text-primary"
                  : "hover:text-primary text-text-primary"
              }`}
            >
              {t("discover.ranking")}
              {activeTab === "ranking" && (
                <span className="bg-primary absolute bottom-0 left-1/2 h-0.5 w-4 -translate-x-1/2" />
              )}
            </button>
            <button
              disabled
              className="text-text-tertiary relative cursor-not-allowed pb-3 font-medium opacity-50"
            >
              {t("discover.whaleOrder")}
            </button>
            <button
              disabled
              className="text-text-tertiary relative cursor-not-allowed pb-3 font-medium opacity-50"
            >
              {t("discover.whaleDeposit")}
            </button>
            <button
              disabled
              className="text-text-tertiary relative cursor-not-allowed pb-3 font-medium opacity-50"
            >
              {t("discover.arena")} 🔥
            </button>
          </div>

          <div className="mb-8 flex flex-wrap gap-4">
            <Dropdown
              menu={{
                items: sortItems,
                selectedKeys: [sortBy],
                onClick: ({ key }) => setSortBy(key as SortType),
              }}
              trigger={["click"]}
            >
              <Button
                size="large"
                icon={<FilterOutlined />}
                className="rounded-lg"
                style={{
                  backgroundColor: "#1e2329",
                  borderColor: "#2b3139",
                  color: "#eaecef",
                  fontSize: "14px",
                }}
              >
                {sortItems.find(item => item?.key === sortBy)?.label}
                <DownOutlined className="ml-2" style={{ fontSize: "10px" }} />
              </Button>
            </Dropdown>

            <Button
              size="large"
              className="rounded-lg"
              style={{
                backgroundColor: "#1e2329",
                borderColor: "#2b3139",
                color: "#eaecef",
                fontSize: "14px",
              }}
              onClick={() => setOrderBy(orderBy === "desc" ? "asc" : "desc")}
            >
              {orderBy === "desc"
                ? `${t("discover.sortDescending")} ↓`
                : `${t("discover.sortAscending")} ↑`}
            </Button>
          </div>

          <Spin spinning={loading}>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4">
              {kolData.map((trader, index) => (
                <TraderCard
                  key={trader.address}
                  trader={trader}
                  index={index}
                  onCardClick={handleSearch}
                  t={t}
                  language={i18n.language}
                />
              ))}
            </div>
          </Spin>
        </div>
      </div>

      {/* 返回顶部按钮 */}
      {showBackTop && (
        <button
          onClick={scrollToTop}
          className="bg-primary hover:bg-primary/90 fixed right-8 bottom-20 z-50 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full shadow-lg transition-all hover:shadow-xl"
          title={t("common.backToTop") || "返回顶部"}
        >
          <ArrowUpOutlined className="text-lg text-white" />
        </button>
      )}
    </div>
  );
};

export default Discover;
