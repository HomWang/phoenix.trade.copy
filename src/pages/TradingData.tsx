import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Table, Select, Statistic, Row, Col } from "antd";
import {
  UserOutlined,
  RiseOutlined,
  FallOutlined,
  DollarOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { ColumnsType } from "antd/es/table";
import { formatPrice, formatAmount } from "@/utils/format";
import { getSignColorClass } from "@/utils/colors";
import { COLORS } from "@/constants";
import LiquidationMap from "@/components/business/LiquidationChart";
import { getTradeStats } from "@/services/futures";
import { useMeta } from "@/services/hyperliquid";

interface PositionHolder {
  address: string;
  direction: "long" | "short";
  size: string;
  open_price: string;
  worth: string;
  unrealized_pnl: string;
  liquidation_price: string;
  remark?: string; // 备注
}

export default function TradingData() {
  const { t } = useTranslation();
  const { symbol } = useParams<{ symbol: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [coinList, setCoinList] = useState<string[]>([]);
  const [selectedCoin, setSelectedCoin] = useState(symbol || "BTC");

  // 使用 react-query hook 获取币种列表
  const { data: metaData } = useMeta();

  // 多空统计数据
  const [longCount, setLongCount] = useState(0);
  const [shortCount, setShortCount] = useState(0);
  const [longValue, setLongValue] = useState(0);
  const [shortValue, setShortValue] = useState(0);

  // 清算价格数据
  const [liquidationPriceData, setLiquidationPriceData] = useState<
    Record<string, number>
  >({});

  // 持仓列表数据
  const [positionHolders, setPositionHolders] = useState<PositionHolder[]>([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // 表格列定义
  const columns: ColumnsType<PositionHolder> = [
    {
      title: t("tradingData.address"),
      dataIndex: "address",
      key: "address",
      width: 120,
      render: (address: string, record: PositionHolder) => (
        <div className="flex items-center">
          <span className="text-fs12 font-mono">
            {address.slice(0, 6)}...{address.slice(-4)}
          </span>
          {record.remark && (
            <div className="text-text-tertiary ms-2 text-xs">
              ({record.remark})
            </div>
          )}
        </div>
      ),
    },
    {
      title: t("tradingData.size"),
      dataIndex: "size",
      key: "size",
      width: 100,
      align: "right",
      render: (size: string) => (
        <span className="font-mono">{parseFloat(size).toFixed(5)}</span>
      ),
    },
    {
      title: t("tradingData.value"),
      dataIndex: "worth",
      key: "worth",
      width: 120,
      align: "right",
      render: (worth: string) => (
        <span className="font-mono">
          ${formatAmount(parseFloat(worth), "en-US", 2)}
        </span>
      ),
    },
    {
      title: t("tradingData.unrealizedPnl"),
      dataIndex: "unrealized_pnl",
      key: "unrealized_pnl",
      width: 120,
      align: "right",
      render: (pnl: string) => {
        const pnlValue = parseFloat(pnl);
        return (
          <span
            className={`font-mono ${getSignColorClass(pnlValue >= 0 ? "+" : "-")}`}
          >
            {pnlValue >= 0 ? "+" : ""}
            {formatAmount(pnlValue, "en-US", 2)}
          </span>
        );
      },
    },
    {
      title: t("tradingData.side"),
      dataIndex: "direction",
      key: "direction",
      width: 80,
      align: "right",
      render: (direction: "long" | "short") => (
        <span
          className="h-4 rounded-sm px-1 text-white"
          style={{
            backgroundColor: direction === "long" ? COLORS.BUY : COLORS.SELL,
          }}
        >
          {direction === "long"
            ? t("tradingData.long")
            : t("tradingData.short")}
        </span>
      ),
    },
    {
      title: t("tradingData.entryPrice"),
      dataIndex: "open_price",
      key: "open_price",
      width: 120,
      align: "right",
      render: (price: string) => (
        <span className="font-mono">{formatPrice(parseFloat(price))}</span>
      ),
    },
    {
      title: t("tradingData.liquidationPrice"),
      dataIndex: "liquidation_price",
      key: "liquidation_price",
      width: 120,
      align: "right",
      render: (price: string) => (
        <span className="text-color-down font-mono">
          {formatPrice(parseFloat(price))}
        </span>
      ),
    },
  ];

  // 从 react-query hook 数据中提取币种列表
  useEffect(() => {
    if (metaData?.universe) {
      const coins = metaData.universe
        .filter((coin: any) => !coin.isDelisted)
        .map((coin: any) => coin.name);
      setCoinList(coins);
    }
  }, [metaData]);

  // 加载交易数据
  useEffect(() => {
    if (selectedCoin) {
      loadTradingData();
    }
  }, [selectedCoin, pagination.current, pagination.pageSize]);

  const loadTradingData = async () => {
    setLoading(true);
    try {
      const response = await getTradeStats(selectedCoin);

      if (response.code === 200 && response.data) {
        // 设置多空统计数据
        setLongCount(response.data.long_count);
        setShortCount(response.data.short_count);
        setLongValue(response.data.long_worth);
        setShortValue(response.data.short_worth);

        // 设置清算价格数据
        setLiquidationPriceData(response.data.liquidation_price);

        // 设置持仓列表数据（分页处理）
        const startIndex = (pagination.current - 1) * pagination.pageSize;
        const endIndex = startIndex + pagination.pageSize;
        const paginatedPositions = response.data.positions.slice(
          startIndex,
          endIndex
        );

        setPositionHolders(paginatedPositions);
        setPagination(prev => ({
          ...prev,
          total: response.data.positions.length,
        }));
      }
    } catch (error) {
      console.error("Failed to load trading data:", error);
      // 出错时设置空数据
      setLongCount(0);
      setShortCount(0);
      setLongValue(0);
      setShortValue(0);
      setLiquidationPriceData({});
      setPositionHolders([]);
      setPagination(prev => ({ ...prev, total: 0 }));
    } finally {
      setLoading(false);
    }
  };

  const handleCoinChange = (value: string) => {
    setSelectedCoin(value);
    navigate(`/trading-data/${value}`);
  };

  const handleTableChange = (newPagination: any) => {
    setPagination({
      current: newPagination.current,
      pageSize: newPagination.pageSize,
      total: pagination.total,
    });
  };

  return (
    <div className="min-h-screen p-4">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* 币种选择 */}
        <div className="bg-bg-tertiary rounded-lg px-4 py-4 md:px-6 md:py-5">
          <div className="flex items-center gap-4">
            <span className="text-fs14 text-gray-400">
              {t("tradingData.selectCoin")}:
            </span>
            <Select
              value={selectedCoin}
              onChange={handleCoinChange}
              style={{ width: 200 }}
              showSearch
              optionFilterProp="children"
            >
              {coinList.map(coin => (
                <Select.Option key={coin} value={coin}>
                  {coin}
                </Select.Option>
              ))}
            </Select>
          </div>
        </div>

        {/* 多空统计卡片 */}
        <Row gutter={[16, 16]}>
          <Col xs={12} sm={12} md={6}>
            <div className="bg-bg-tertiary rounded-lg px-4 py-4 md:px-6 md:py-5">
              <Statistic
                title={t("tradingData.longCount")}
                value={longCount}
                prefix={<RiseOutlined className="text-color-up" />}
                valueStyle={{ color: "#0ecb81" }}
              />
            </div>
          </Col>
          <Col xs={12} sm={12} md={6}>
            <div className="bg-bg-tertiary rounded-lg px-4 py-4 md:px-6 md:py-5">
              <Statistic
                title={t("tradingData.shortCount")}
                value={shortCount}
                prefix={<FallOutlined className="text-color-down" />}
                valueStyle={{ color: "#f6465d" }}
              />
            </div>
          </Col>
          <Col xs={12} sm={12} md={6}>
            <div className="bg-bg-tertiary rounded-lg px-4 py-4 md:px-6 md:py-5">
              <Statistic
                title={t("tradingData.longValue")}
                value={longValue}
                prefix={<DollarOutlined className="text-color-up" />}
                precision={0}
                valueStyle={{ color: "#0ecb81" }}
                formatter={value =>
                  `$${formatAmount(Number(value), "en-US", 0)}`
                }
              />
            </div>
          </Col>
          <Col xs={12} sm={12} md={6}>
            <div className="bg-bg-tertiary rounded-lg px-4 py-4 md:px-6 md:py-5">
              <Statistic
                title={t("tradingData.shortValue")}
                value={shortValue}
                prefix={<DollarOutlined className="text-color-down" />}
                precision={0}
                valueStyle={{ color: "#f6465d" }}
                formatter={value =>
                  `$${formatAmount(Number(value), "en-US", 0)}`
                }
              />
            </div>
          </Col>
        </Row>

        {/* 清算地图 */}
        <div className="bg-bg-tertiary rounded-lg px-4 py-4 md:px-6 md:py-5">
          <LiquidationMap
            coin={selectedCoin}
            liquidationData={liquidationPriceData}
          />
        </div>

        {/* 持仓列表 */}
        <div>
          <div className="mb-4 flex items-center gap-2">
            <UserOutlined className="text-lg text-gray-400" />
            <h2 className="text-lg font-semibold text-gray-200">
              {t("tradingData.positionHolders", { coin: selectedCoin })}
            </h2>
          </div>
          <Table
            columns={columns}
            dataSource={positionHolders}
            rowKey={record => record.address}
            loading={loading}
            pagination={{
              ...pagination,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: total => t("tradingData.totalItems", { total }),
            }}
            onChange={handleTableChange}
            scroll={{ x: 1200 }}
            size="middle"
          />
        </div>
      </div>
    </div>
  );
}
