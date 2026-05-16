import { useState, useEffect } from "react";
import { Card, Table, Button, Tag, Empty, App, Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import type { ColumnsType } from "antd/es/table";
import { StarOutlined, StarFilled, ReloadOutlined } from "@ant-design/icons";
import { isMobileDevice } from "@/utils";
import { useWatchlist, useRemoveWatchlist } from "@/services/api";
import { formatAmount } from "@/utils/format";
import OneClickCopyButton from "@/components/business/OneClickCopyButton";
import CreateStrategyButton from "@/components/business/CreateStrategyButton";
import { PRICE_COLORS } from "@/utils/colors";

// Top3币种数据
interface Top3Coin {
  coin: string;
  long_count: number;
  short_count: number;
  long_value: number;
  short_value: number;
  value: number;
}

export default function MyFavorites() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [isMobile, setIsMobile] = useState(isMobileDevice());
  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);

  // 获取关注列表数据
  const { data: watchlistData, isLoading, refetch } = useWatchlist();

  // 初始化取消关注的 mutation
  const removeWatchlistMutation = useRemoveWatchlist();

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 取消关注
  const handleUnfollow = async (address: string) => {
    try {
      await removeWatchlistMutation.mutateAsync({ address });
      message.success(t("accountValue.unfavoritedSuccess") || "取消关注成功");
      // 刷新列表
      refetch();
    } catch (error) {
      console.error("取消关注失败:", error);
    }
  };

  // 提取数据
  const longCount = watchlistData?.long_count || 0;
  const shortCount = watchlistData?.short_count || 0;
  const totalCount = longCount + shortCount;
  const longValue = watchlistData?.long_value || "0";
  const shortValue = watchlistData?.short_value || "0";
  const addressList = watchlistData?.address_list || [];

  // Top3数据
  const top3Data: Top3Coin[] = watchlistData?.top3
    ? Object.entries(watchlistData.top3).map(([coin, data]) => ({
        coin,
        ...data,
      }))
    : [];

  // 关注地址列表数据（按地址分组）
  const addressRows = addressList.map((addr, addrIndex) => ({
    key: `addr-${addrIndex}`,
    address: addr.address,
    remark: addr.remark,
    long_leverage: addr.long_leverage,
    short_leverage: addr.short_leverage,
    total: addr.total,
    profit: addr.profit,
    unrealized_profit: addr.unrealized_profit,
    positions: addr.positions || [],
  }));

  // 表格列定义
  const columns: ColumnsType<any> = [
    {
      title: t("wallet.address"),
      dataIndex: "address",
      key: "address",
      width: 220,
      render: (address: string, record: any) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-semibold">
            {address.slice(0, 6)}...{address.slice(-4)}
          </span>
          {record.remark && (
            <div className="text-text-tertiary ms-2 text-xs">
              ({record.remark})
            </div>
          )}
          <Tag color="blue">
            {record.positions?.length || 0} {t("wallet.positions")}
          </Tag>
        </div>
      ),
    },
    {
      title: t("accountValue.longLeverage"),
      dataIndex: "long_leverage",
      key: "long_leverage",
      width: 120,
      align: "right",
      render: (value: number) => `${Number(value || 0).toFixed(2)}x`,
    },
    {
      title: t("accountValue.shortLeverage"),
      dataIndex: "short_leverage",
      key: "short_leverage",
      width: 120,
      align: "right",
      render: (value: number) => `${Number(value || 0).toFixed(2)}x`,
    },
    {
      title: t("wallet.totalValue"),
      dataIndex: "total",
      key: "total",
      width: 120,
      align: "right",
      render: (value: number) => `$${formatAmount(value || 0, "en-US", 2)}`,
    },
    {
      title: t("accountValue.profit"),
      dataIndex: "profit",
      key: "profit",
      width: 120,
      align: "right",
      render: (value: number) => {
        const profitNum = Number(value || 0);
        const isPositive = profitNum >= 0;
        return (
          <span className={isPositive ? "text-[#0ecb81]" : "text-[#f6465d]"}>
            {isPositive ? "+" : ""}${formatAmount(profitNum, "en-US", 2)}
          </span>
        );
      },
    },
    {
      title: t("accountValue.unrealizedPnl"),
      key: "unrealized_profit",
      dataIndex: "unrealized_profit",
      width: 120,
      align: "right",
      render: (value: number) => {
        const pnlNum = Number(value || 0);
        const isPositive = pnlNum >= 0;
        return (
          <span className={isPositive ? "text-[#0ecb81]" : "text-[#f6465d]"}>
            {isPositive ? "+" : ""}${formatAmount(pnlNum, "en-US", 2)}
          </span>
        );
      },
    },
    {
      title: t("wallet.action"),
      key: "actions",
      width: 60,
      fixed: isMobile ? false : "right",
      render: (_: any, record: any) => (
        <Tooltip title={t("wallet.unfollow")}>
          <StarFilled
            className="cursor-pointer text-lg transition-colors"
            style={{ color: "#e8b36f" }}
            onClick={() => handleUnfollow(record.address)}
          />
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="container mx-auto min-h-screen max-w-7xl px-4 py-4 sm:py-6">
      {/* 页面标题 */}
      <div className="mb-4 flex items-center justify-between sm:mb-6">
        <div className="flex items-center gap-2 sm:gap-3">
          <StarOutlined className="text-primary text-lg sm:text-2xl" />
          <h1 className="text-text-primary m-0 text-xl font-bold sm:text-2xl">
            {t("wallet.myFavorites")}
          </h1>
        </div>
        <Button
          icon={<ReloadOutlined />}
          onClick={() => refetch()}
          loading={isLoading}
          size={isMobile ? "small" : "middle"}
        >
          {t("common.refresh")}
        </Button>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 统计卡片 */}
        <div className="lg:col-span-1">
          <Card
            className="!border-btn-default !bg-[#1e2329]"
            size={isMobile ? "small" : "default"}
            title={
              <span className={`${isMobile ? "text-sm" : "text-base"}`}>
                {t("wallet.positionStats")}
              </span>
            }
          >
            <div className="space-y-4">
              <div className="flex justify-between">
                <span className="text-gray-400">
                  {t("wallet.totalPositions")}
                </span>
                <span className="font-semibold text-white">{totalCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">{t("wallet.longCount")}</span>
                <span className="font-semibold text-[#0ecb81]">
                  {longCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">{t("wallet.shortCount")}</span>
                <span className="font-semibold text-[#f6465d]">
                  {shortCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">
                  {t("wallet.longTotalValue")}
                </span>
                <span className="font-semibold text-white">
                  ${formatAmount(parseFloat(longValue), "en-US", 2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">
                  {t("wallet.shortTotalValue")}
                </span>
                <span className="font-semibold text-white">
                  ${formatAmount(parseFloat(shortValue), "en-US", 2)}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Top3币种 */}
        <div className="lg:col-span-2">
          <Card
            className="!border-btn-default !bg-[#1e2329]"
            size={isMobile ? "small" : "default"}
            title={
              <span className={`${isMobile ? "text-sm" : "text-base"}`}>
                {t("wallet.topPositions")}
              </span>
            }
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {top3Data.slice(0, 3).map(item => (
                <div
                  key={item.coin}
                  className="border-btn-default rounded-lg border bg-[#181a20] p-4"
                >
                  <div className="mb-3 flex items-center gap-2">
                    <div className="bg-primary flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                      {item.coin[0]}
                    </div>
                    <span className="text-lg font-semibold text-white">
                      {item.coin}
                    </span>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">{t("wallet.long")}</span>
                      <span className="text-[#0ecb81]">{item.long_count}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">{t("wallet.short")}</span>
                      <span className="text-[#f6465d]">{item.short_count}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">
                        {t("wallet.totalValue")}
                      </span>
                      <span className="font-semibold text-white">
                        ${formatAmount(item.value, "en-US", 0)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* 关注地址列表 */}
      <Card
        className="!border-btn-default !bg-[#1e2329]"
        title={
          <span className={`${isMobile ? "text-sm" : "text-base"}`}>
            {t("wallet.followedAddresses")}
          </span>
        }
      >
        <Table
          columns={columns}
          dataSource={addressRows}
          loading={isLoading}
          scroll={{ x: isMobile ? 1000 : true }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: total => t("wallet.totalRecords", { count: total }),
          }}
          expandable={{
            expandedRowKeys,
            onExpandedRowsChange: keys => setExpandedRowKeys(keys as string[]),
            expandRowByClick: true,
            rowExpandable: record => record.positions?.length > 0,
            expandedRowRender: record => (
              <div className="grid grid-cols-3 gap-3">
                {record.positions.map((pos: any) => {
                  const pnlNum = parseFloat(pos.unrealized_pnl || "0");
                  const isPositive = pnlNum >= 0;
                  return (
                    <div
                      key={`${pos.address}-${pos.coin}-${pos.size}-${pos.open_price}`}
                      className="border-btn-default rounded-lg border bg-[#181a20] p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="bg-primary flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                            {pos.coin?.[0] || "-"}
                          </div>
                          <div>
                            <div className="text-base font-semibold text-white">
                              {pos.coin}
                            </div>
                            <div className="text-xs text-gray-400">
                              {pos.address.slice(0, 6)}...
                              {pos.address.slice(-4)}
                            </div>
                          </div>
                        </div>
                        <Tag
                          color={
                            pos.direction === "long"
                              ? PRICE_COLORS.up
                              : PRICE_COLORS.down
                          }
                        >
                          {pos.direction === "long"
                            ? t("trading.long")
                            : t("trading.short")}
                        </Tag>
                      </div>

                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-400">
                            {t("trading.size")}
                          </span>
                          <span className="text-white">
                            {formatAmount(parseFloat(pos.size), "en-US", 4)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">
                            {t("trading.entryPrice")}
                          </span>
                          <span className="text-white">
                            $
                            {formatAmount(
                              parseFloat(pos.open_price),
                              "en-US",
                              2
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">
                            {t("wallet.positionValue")}
                          </span>
                          <span className="text-white">
                            ${formatAmount(parseFloat(pos.worth), "en-US", 2)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">
                            {t("trading.unrealizedPnL")}
                          </span>
                          <span
                            className={
                              isPositive ? "text-[#0ecb81]" : "text-[#f6465d]"
                            }
                          >
                            {isPositive ? "+" : ""}
                            {formatAmount(pnlNum, "en-US", 2)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">
                            {t("trading.liquidationPrice")}
                          </span>
                          <span className="text-white">
                            $
                            {formatAmount(
                              parseFloat(pos.liquidation_price || "0"),
                              "en-US",
                              2
                            )}
                          </span>
                        </div>
                        <div className="pt-2">
                          <div className="flex flex-wrap gap-2">
                            <OneClickCopyButton
                              size="small"
                              coin={pos.coin}
                              side={pos.direction}
                              currentPrice={parseFloat(pos.open_price)}
                              onSuccess={() => refetch()}
                            />
                            <CreateStrategyButton
                              size="small"
                              prefilledData={{
                                traderAddress: pos.address,
                                symbol: pos.coin,
                                side: pos.direction,
                                markPrice: parseFloat(pos.open_price),
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ),
          }}
          onRow={record => ({
            onClick: () => {
              if (record.positions?.length > 0) {
                const key = record.key;
                const isExpanded = expandedRowKeys.includes(key);
                if (isExpanded) {
                  setExpandedRowKeys(expandedRowKeys.filter(k => k !== key));
                } else {
                  setExpandedRowKeys([...expandedRowKeys, key]);
                }
              }
            },
            style: {
              cursor: record.positions?.length > 0 ? "pointer" : "default",
            },
          })}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("wallet.noFavorites") || "暂无关注"}
              />
            ),
          }}
        />
      </Card>
    </div>
  );
}
