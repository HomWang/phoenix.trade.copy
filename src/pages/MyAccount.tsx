import { Card, Tabs, Table, Tag, Empty, Statistic, Button, App } from "antd";
import {
  WalletOutlined,
  DollarOutlined,
  ReloadOutlined,
  RiseOutlined,
  FallOutlined,
  ExclamationCircleOutlined,
  ShareAltOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { ColumnsType } from "antd/es/table";
import DailyPnLCalendar from "@/components/business/DailyPnLCalendar";
import DepositWithdrawActions from "@/components/business/DepositWithdrawActions";
import SharePositionModal from "@/components/business/SharePositionModal";
import { useState, useEffect } from "react";
import { isMobileDevice } from "@/utils";
import { useExchangeBalance } from "@/hooks/useExchangeBalance";
import { useExchangeTransactionHistory } from "@/hooks/useExchangeTransactionHistory";
import { formatAmount } from "@/utils/format";
import { useAccount } from "wagmi";
import { useAtomValue } from "jotai";
import { userWalletAddressAtom, selectedExchangeAtom } from "@/stores";
import type { DepositRecord, WithdrawRecord } from "@/services/transaction";
import { useClearinghouseState } from "@/services/hyperliquidState";
import {
  useLimitClose,
  useMarketClose,
  useReversePosition,
} from "@/services/api";

interface Position {
  id: string;
  key: string;
  symbol: string;
  type: "long" | "short";
  side: "long" | "short";
  coin: string;
  leverage: number;
  leverageType: "cross" | "isolated";
  size: number;
  amount: number;
  entryPrice: number;
  currentPrice: number;
  markPrice: number;
  pnl: number;
  pnlPercent: number;
  openTime: number;
  marginUsed: number;
  positionValue: number;
  liquidationPrice: number | null;
  note?: string;
}

export default function MyAccount() {
  const { t } = useTranslation();
  const { isConnected } = useAccount();
  const { message, modal } = App.useApp();
  const {
    balance,
    loading: balanceLoading,
    refetch: refetchBalance,
  } = useExchangeBalance();
  const { getHistory } = useExchangeTransactionHistory();
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const selectedExchange = useAtomValue(selectedExchangeAtom);

  // 获取 clearinghouse state（包含持仓信息）
  const {
    data: clearinghouseState,
    loading: clearinghouseLoading,
    refetch: refetchClearinghouse,
  } = useClearinghouseState(userWalletAddress);

  const [isMobile, setIsMobile] = useState(isMobileDevice());
  const [depositHistory, setDepositHistory] = useState<DepositRecord[]>([]);
  const [withdrawHistory, setWithdrawHistory] = useState<WithdrawRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transactionTabKey, setTransactionTabKey] = useState("deposit");
  const [sharePositionVisible, setSharePositionVisible] = useState(false);
  const [sharePositionData, setSharePositionData] = useState<Position | null>(
    null
  );

  // Initialize mutation hooks
  const limitCloseMutation = useLimitClose();
  const marketCloseMutation = useMarketClose();
  const reversePositionMutation = useReversePosition();

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 加载交易历史
  useEffect(() => {
    if (userWalletAddress && isConnected) {
      setLoadingHistory(true);
      getHistory(userWalletAddress)
        .then(({ deposits, withdraws }) => {
          setDepositHistory(deposits);
          setWithdrawHistory(withdraws);
        })
        .catch(error => {
          console.error("获取交易历史失败:", error);
        })
        .finally(() => {
          setLoadingHistory(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userWalletAddress, isConnected]);

  // 初始加载时请求持仓数据
  useEffect(() => {
    if (userWalletAddress) {
      refetchClearinghouse();
    }
  }, [userWalletAddress, refetchClearinghouse]);

  // 统一刷新所有数据
  const handleRefreshAll = () => {
    refetchBalance();
    refetchClearinghouse();
    if (userWalletAddress && isConnected) {
      setLoadingHistory(true);
      getHistory(userWalletAddress)
        .then(({ deposits, withdraws }) => {
          setDepositHistory(deposits);
          setWithdrawHistory(withdraws);
        })
        .catch(error => {
          console.error("获取交易历史失败:", error);
        })
        .finally(() => {
          setLoadingHistory(false);
        });
    }
  };

  // 从 clearinghouse state 提取持仓数据
  const positions: Position[] =
    clearinghouseState?.assetPositions
      ?.filter(pos => pos.position && parseFloat(pos.position.szi) !== 0)
      .map((pos, index) => {
        const position = pos.position;
        const size = Math.abs(parseFloat(position.szi));
        const isLong = parseFloat(position.szi) > 0;
        const entryPrice = parseFloat(position.entryPx || "0");
        const currentPrice = entryPrice; // TODO: 需要获取当前市价
        const pnl = parseFloat(position.unrealizedPnl || "0");
        const marginUsed = parseFloat(position.marginUsed || "0");
        const positionValue = parseFloat(position.positionValue || "0");
        const pnlPercent = marginUsed > 0 ? (pnl / marginUsed) * 100 : 0;
        const liquidationPrice = position.liquidationPx
          ? parseFloat(position.liquidationPx)
          : null;

        return {
          id: `${position.coin}-${index}`,
          key: `${position.coin}-${index}`,
          symbol: `${position.coin}/USDT`,
          type: isLong ? "long" : "short",
          side: isLong ? "long" : "short",
          coin: position.coin,
          leverage: position.leverage.value,
          leverageType: position.leverage.type === 1 ? "cross" : "isolated",
          size,
          amount: size,
          entryPrice,
          currentPrice,
          markPrice: currentPrice,
          pnl,
          pnlPercent,
          openTime: clearinghouseState?.time || Date.now(),
          marginUsed,
          positionValue,
          liquidationPrice,
        };
      }) || [];

  // 限价平仓 - 直接使用标记价格下单
  const handleLimitClose = async (position: Position) => {
    if (!userWalletAddress) {
      message.error(t("trader.connectWalletToTrade"));
      return;
    }

    if (isProcessing) {
      message.warning(t("common.processing"));
      return;
    }

    try {
      setIsProcessing(true);
      await limitCloseMutation.mutateAsync({
        api_key: userWalletAddress,
        order_params: [
          {
            type: "limit",
            symbol: position.coin,
            is_buy: position.side === "long" ? false : true,
            size: 0, // 0 为全平
            reduce_only: true,
            price: position.markPrice, // 使用标记价格
            tif: "Gtc",
          },
        ],
      });

      message.success(t("futures.limitCloseSuccess"));

      // 刷新持仓数据
      setTimeout(() => {
        refetchClearinghouse();
      }, 1000);
    } catch (error: any) {
      console.error("限价平仓失败:", error);
      message.error(error?.message || t("futures.limitCloseFailed"));
    } finally {
      setIsProcessing(false);
    }
  };

  // 市价平仓
  const handleMarketClose = (position: Position) => {
    if (!userWalletAddress) {
      message.error(t("trader.connectWalletToTrade"));
      return;
    }

    modal.confirm({
      title: t("futures.confirmMarketClose"),
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>
            {t("futures.marketCloseWarning", {
              symbol: position.symbol,
              size: position.size,
            })}
          </p>
          <p className="mt-2 text-sm text-gray-400">
            {t("futures.currentPnL")}:
            <span
              className={position.pnl >= 0 ? "text-green-500" : "text-red-500"}
            >
              {position.pnl >= 0 ? "+" : ""}${position.pnl.toFixed(2)}
            </span>
          </p>
        </div>
      ),
      okText: t("futures.confirm"),
      cancelText: t("common.cancel"),
      okButtonProps: { danger: true },
      onOk: async () => {
        if (isProcessing) {
          message.warning(t("common.processing"));
          return;
        }

        try {
          setIsProcessing(true);
          await marketCloseMutation.mutateAsync({
            api_key: userWalletAddress,
            order_params: [
              {
                type: "market",
                symbol: position.coin,
                is_buy: position.side === "long" ? false : true,
                size: 0,
                reduce_only: true,
              },
            ],
          });

          message.success(t("futures.marketCloseSuccess"));

          // 刷新持仓数据
          setTimeout(() => {
            refetchClearinghouse();
          }, 1000);
        } catch (error: any) {
          console.error("市价平仓失败:", error);
          message.error(error?.message || t("futures.marketCloseFailed"));
        } finally {
          setIsProcessing(false);
        }
      },
    });
  };

  // 反手
  const handleReverse = (position: Position) => {
    if (!userWalletAddress) {
      message.error(t("trader.connectWalletToTrade"));
      return;
    }

    modal.confirm({
      title: t("futures.confirmReverse"),
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>
            {t("futures.reverseWarning", {
              from:
                position.side === "long"
                  ? t("trading.long")
                  : t("trading.short"),
              to:
                position.side === "long"
                  ? t("trading.short")
                  : t("trading.long"),
              symbol: position.symbol,
            })}
          </p>
          <p className="mt-2 text-sm text-gray-400">
            {t("futures.reverseSize")}: {position.size} → {position.size}
          </p>
        </div>
      ),
      okText: t("futures.confirm"),
      cancelText: t("common.cancel"),
      okButtonProps: { danger: true },
      onOk: async () => {
        if (isProcessing) {
          message.warning(t("common.processing"));
          return;
        }

        try {
          setIsProcessing(true);
          await reversePositionMutation.mutateAsync({
            api_key: userWalletAddress,
            order_params: [
              {
                type: "market",
                symbol: position.coin,
                is_buy: position.side === "long" ? false : true,
                size: position.size * 2,
                reduce_only: false,
              },
            ],
          });

          message.success(t("futures.reverseSuccess"));

          // 刷新持仓数据
          setTimeout(() => {
            refetchClearinghouse();
          }, 1000);
        } catch (error: any) {
          message.error(error?.message || t("futures.reverseFailed"));
        } finally {
          setIsProcessing(false);
        }
      },
    });
  };

  // 计算账户统计数据
  const totalValue = parseFloat(
    clearinghouseState?.marginSummary?.accountValue || "0"
  );
  const availableBalance = parseFloat(clearinghouseState?.withdrawable || "0");
  const usedMargin = parseFloat(
    clearinghouseState?.marginSummary?.totalMarginUsed || "0"
  );
  const unrealizedPnL = positions.reduce((sum, p) => sum + p.pnl, 0);
  const unrealizedPnLPercent =
    usedMargin > 0 ? (unrealizedPnL / usedMargin) * 100 : 0;

  const accountStats = {
    totalValue,
    availableBalance,
    usedMargin,
    unrealizedPnL,
    unrealizedPnLPercent,
    totalPositions: positions.length,
    longPositions: positions.filter(p => p.type === "long").length,
    shortPositions: positions.filter(p => p.type === "short").length,
  };

  // 持仓列表列配置
  const positionColumns: ColumnsType<Position> = [
    {
      title: t("trading.symbol"),
      dataIndex: "symbol",
      key: "symbol",
      fixed: isMobile ? false : "left",
      width: isMobile ? 100 : 140,
      render: (symbol: string, record: Position) => (
        <div>
          <span className="font-medium text-white">{symbol}</span>
          <ShareAltOutlined
            className="ml-2 cursor-pointer text-sm text-gray-400 hover:text-gray-200"
            onClick={() => {
              setSharePositionData(record);
              setSharePositionVisible(true);
            }}
          />
        </div>
      ),
    },
    {
      title: t("trading.direction"),
      dataIndex: "type",
      key: "type",
      width: 80,
      render: (type: "long" | "short") => (
        <Tag color={type === "long" ? "green" : "red"}>
          {type === "long" ? t("trading.long") : t("trading.short")}
        </Tag>
      ),
    },
    {
      title: t("trading.leverage"),
      dataIndex: "leverage",
      key: "leverage",
      width: 80,
      render: (leverage: number) => `${leverage}x`,
    },
    {
      title: t("trading.size"),
      dataIndex: "size",
      key: "size",
      width: 100,
      render: (size: number, record: Position) => (
        <span>
          {size.toFixed(4)} {record.symbol.split("/")[0]}
        </span>
      ),
    },
    {
      title: t("trading.entryPrice"),
      dataIndex: "entryPrice",
      key: "entryPrice",
      width: 120,
      align: "right",
      render: (price: number) => `$${price.toLocaleString()}`,
    },
    {
      title: t("trading.markPrice"),
      dataIndex: "markPrice",
      key: "markPrice",
      width: 120,
      align: "right",
      render: (price: number) => `$${price.toLocaleString()}`,
    },
    {
      title: t("trading.liquidationPrice"),
      dataIndex: "liquidationPrice",
      key: "liquidationPrice",
      width: 140,
      align: "right",
      render: (price: number | null) =>
        price ? `$${price.toLocaleString()}` : "-",
    },
    {
      title: t("trading.unrealizedPnL"),
      dataIndex: "pnl",
      key: "pnl",
      width: 140,
      align: "right",
      render: (pnl: number, record: Position) => (
        <div className="text-right">
          <div className={pnl >= 0 ? "text-[#0ecb81]" : "text-[#f6465d]"}>
            {pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}
          </div>
          <div
            className={`text-xs ${pnl >= 0 ? "text-[#0ecb81]" : "text-[#f6465d]"}`}
          >
            {pnl >= 0 ? "+" : ""}
            {record.pnlPercent.toFixed(2)}%
          </div>
        </div>
      ),
    },
    {
      title: t("futures.actions"),
      key: "actions",
      width: 260,
      fixed: isMobile ? false : "right",
      render: (_, record) => (
        <div className="flex gap-1">
          <button
            className="cursor-pointer rounded bg-green-600 px-2 py-1 text-xs text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => handleLimitClose(record)}
            disabled={isProcessing}
          >
            {t("futures.limitClose")}
          </button>
          <button
            className="cursor-pointer rounded bg-orange-600 px-2 py-1 text-xs text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => handleMarketClose(record)}
            disabled={isProcessing}
          >
            {t("futures.marketClose")}
          </button>
          <button
            className="cursor-pointer rounded bg-purple-600 px-2 py-1 text-xs text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => handleReverse(record)}
            disabled={isProcessing}
          >
            {t("futures.reversePosition")}
          </button>
        </div>
      ),
    },
  ];

  // 充值记录列配置
  const depositColumns: ColumnsType<DepositRecord> = [
    {
      title: t("assets.amount"),
      dataIndex: "amount",
      key: "amount",
      render: (amount: number) => (
        <span className="font-medium">
          {formatAmount(amount, "en-US", 2)} USDC
        </span>
      ),
    },
    {
      title: t("assets.txHash"),
      dataIndex: "txHash",
      key: "txHash",
      render: (hash: string) => (
        <a
          href={`https://arbiscan.io/tx/${hash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#e8b36f] hover:underline"
        >
          {hash.slice(0, 10)}...{hash.slice(-8)}
        </a>
      ),
    },
    {
      title: t("assets.time"),
      dataIndex: "timestamp",
      key: "timestamp",
      render: (timestamp: number) => new Date(timestamp).toLocaleString(),
    },
    {
      title: t("assets.status"),
      dataIndex: "status",
      key: "status",
      render: (status: string) => {
        const colorMap = {
          pending: "orange",
          completed: "green",
          failed: "red",
        };
        return (
          <Tag color={colorMap[status as keyof typeof colorMap]}>
            {t(`assets.${status}`)}
          </Tag>
        );
      },
    },
  ];

  // 提现记录列配置
  const withdrawColumns: ColumnsType<WithdrawRecord> = [
    {
      title: t("assets.amount"),
      dataIndex: "amount",
      key: "amount",
      render: (amount: number) => (
        <span className="font-medium">
          {formatAmount(amount, "en-US", 2)} USDC
        </span>
      ),
    },
    {
      title: t("assets.fee"),
      dataIndex: "fee",
      key: "fee",
      render: (fee: number) => `${formatAmount(fee, "en-US", 2)} USDC`,
    },
    {
      title: t("assets.txHash"),
      dataIndex: "txHash",
      key: "txHash",
      render: (hash: string) => (
        <a
          href={`https://arbiscan.io/tx/${hash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#e8b36f] hover:underline"
        >
          {hash.slice(0, 10)}...{hash.slice(-8)}
        </a>
      ),
    },
    {
      title: t("assets.time"),
      dataIndex: "timestamp",
      key: "timestamp",
      render: (timestamp: number) => new Date(timestamp).toLocaleString(),
    },
    {
      title: t("assets.status"),
      dataIndex: "status",
      key: "status",
      render: (status: string) => {
        const colorMap = {
          pending: "orange",
          completed: "green",
          failed: "red",
        };
        return (
          <Tag color={colorMap[status as keyof typeof colorMap]}>
            {t(`assets.${status}`)}
          </Tag>
        );
      },
    },
  ];

  // 总览标签页内容
  const OverviewTab = () => (
    <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
      {/* 关键指标卡片 */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* 每日盈亏日历 */}
        <DailyPnLCalendar userAddress={userWalletAddress} />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Card
              size={isMobile ? "small" : "default"}
              className="mt-4！ border-blue-500/20 bg-gradient-to-br from-blue-500/10 to-blue-600/5"
            >
              <Statistic
                title={
                  <span className="phone:text-sm text-xs text-gray-400">
                    {t("wallet.totalAccountValue")}
                  </span>
                }
                value={accountStats.totalValue}
                prefix={<DollarOutlined />}
                precision={2}
                valueStyle={{
                  color: "#3b82f6",
                  fontSize: isMobile ? "20px" : "24px",
                  fontWeight: 600,
                }}
              />
            </Card>
          </div>
          <div>
            <Card
              size={isMobile ? "small" : "default"}
              className="border-green-500/20 bg-gradient-to-br from-green-500/10 to-green-600/5"
            >
              <Statistic
                title={
                  <span className="phone:text-sm text-xs text-gray-400">
                    {t("wallet.availableBalance")}
                  </span>
                }
                value={accountStats.availableBalance}
                prefix="$"
                precision={2}
                valueStyle={{
                  color: "#10b981",
                  fontSize: isMobile ? "20px" : "24px",
                  fontWeight: 600,
                }}
              />
            </Card>
          </div>
          <div>
            <Card
              size={isMobile ? "small" : "default"}
              className="border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 to-yellow-600/5"
            >
              <Statistic
                title={
                  <span className="phone:text-sm text-xs text-gray-400">
                    {t("wallet.usedMargin")}
                  </span>
                }
                value={accountStats.usedMargin}
                prefix="$"
                precision={2}
                valueStyle={{
                  color: "#f59e0b",
                  fontSize: isMobile ? "20px" : "24px",
                  fontWeight: 600,
                }}
              />
            </Card>
          </div>
          <div>
            <Card
              size={isMobile ? "small" : "default"}
              className={`bg-gradient-to-br ${
                accountStats.unrealizedPnL >= 0
                  ? "border-emerald-500/20 from-emerald-500/10 to-emerald-600/5"
                  : "border-red-500/20 from-red-500/10 to-red-600/5"
              }`}
            >
              <Statistic
                title={
                  <span className="phone:text-sm text-xs text-gray-400">
                    {t("wallet.unrealizedPnL")}
                  </span>
                }
                value={accountStats.unrealizedPnL}
                prefix={
                  accountStats.unrealizedPnL >= 0 ? (
                    <RiseOutlined />
                  ) : (
                    <FallOutlined />
                  )
                }
                suffix={`(${accountStats.unrealizedPnLPercent.toFixed(2)}%)`}
                precision={2}
                valueStyle={{
                  color:
                    accountStats.unrealizedPnL >= 0 ? "#0ecb81" : "#f6465d",
                  fontSize: isMobile ? "18px" : "22px",
                  fontWeight: 600,
                }}
              />
            </Card>
          </div>

          {/* 持仓统计 */}
          <div>
            <Card
              size={isMobile ? "small" : "default"}
              className={`bg-gradient-to-br ${
                accountStats.unrealizedPnL >= 0
                  ? "border-emerald-500/20 from-emerald-500/10 to-emerald-600/5"
                  : "border-red-500/20 from-red-500/10 to-red-600/5"
              }`}
            >
              <Statistic
                title={t("trading.longPositions")}
                value={accountStats.longPositions}
                valueStyle={{
                  color: "#0ecb81",
                  fontSize: isMobile ? "18px" : "20px",
                }}
              />
            </Card>
          </div>
          <div>
            <Card
              size={isMobile ? "small" : "default"}
              className={`bg-gradient-to-br ${
                accountStats.unrealizedPnL >= 0
                  ? "border-emerald-500/20 from-emerald-500/10 to-emerald-600/5"
                  : "border-red-500/20 from-red-500/10 to-red-600/5"
              }`}
            >
              <Statistic
                title={t("trading.shortPositions")}
                value={accountStats.shortPositions}
                valueStyle={{
                  color: "#f6465d",
                  fontSize: isMobile ? "18px" : "20px",
                }}
              />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="container mx-auto min-h-screen max-w-7xl px-4 py-4 sm:py-6">
      {/* 页面标题 */}
      <div className="mb-4 flex items-center justify-between sm:mb-6">
        <div>
          <div className="flex items-center gap-2 sm:gap-3">
            <WalletOutlined className="text-primary text-lg sm:text-2xl" />
            <h1 className="text-text-primary m-0 text-xl font-bold sm:text-2xl">
              {t("account.myAccount")}
            </h1>
          </div>
          {!isConnected && (
            <Tag color="warning" className="text-xs sm:text-sm">
              {t("wallet.pleaseConnect")}
            </Tag>
          )}
        </div>

        <div className="flex items-center">
          {/* 充值提币操作 */}
          <DepositWithdrawActions size={isMobile ? "small" : "middle"} />
        </div>
      </div>

      {/* 主内容区域 */}
      <div className="space-y-4 sm:space-y-6">
        {/* 关键指标卡片 */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Card
                size={isMobile ? "small" : "default"}
                className="border-blue-500/20 bg-gradient-to-br from-blue-500/10 to-blue-600/5"
              >
                <Statistic
                  title={
                    <span className="phone:text-sm text-xs text-gray-400">
                      {t("wallet.totalAccountValue")}
                    </span>
                  }
                  value={accountStats.totalValue}
                  prefix={<DollarOutlined />}
                  precision={2}
                  valueStyle={{
                    color: "#3b82f6",
                    fontSize: isMobile ? "20px" : "24px",
                    fontWeight: 600,
                  }}
                />
              </Card>
            </div>
            <div>
              <Card
                size={isMobile ? "small" : "default"}
                className="border-green-500/20 bg-gradient-to-br from-green-500/10 to-green-600/5"
              >
                <Statistic
                  title={
                    <span className="phone:text-sm text-xs text-gray-400">
                      {t("wallet.availableBalance")}
                    </span>
                  }
                  value={accountStats.availableBalance}
                  prefix="$"
                  precision={2}
                  valueStyle={{
                    color: "#10b981",
                    fontSize: isMobile ? "20px" : "24px",
                    fontWeight: 600,
                  }}
                />
              </Card>
            </div>
            <div>
              <Card
                size={isMobile ? "small" : "default"}
                className="border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 to-yellow-600/5"
              >
                <Statistic
                  title={
                    <span className="phone:text-sm text-xs text-gray-400">
                      {t("wallet.usedMargin")}
                    </span>
                  }
                  value={accountStats.usedMargin}
                  prefix="$"
                  precision={2}
                  valueStyle={{
                    color: "#f59e0b",
                    fontSize: isMobile ? "20px" : "24px",
                    fontWeight: 600,
                  }}
                />
              </Card>
            </div>
            <div>
              <Card
                size={isMobile ? "small" : "default"}
                className={`bg-gradient-to-br ${
                  accountStats.unrealizedPnL >= 0
                    ? "border-emerald-500/20 from-emerald-500/10 to-emerald-600/5"
                    : "border-red-500/20 from-red-500/10 to-red-600/5"
                }`}
              >
                <Statistic
                  title={
                    <span className="phone:text-sm text-xs text-gray-400">
                      {t("wallet.unrealizedPnL")}
                    </span>
                  }
                  value={accountStats.unrealizedPnL}
                  prefix="$"
                  precision={2}
                  valueStyle={{
                    color:
                      accountStats.unrealizedPnL >= 0 ? "#0ecb81" : "#f6465d",
                    fontSize: isMobile ? "18px" : "22px",
                    fontWeight: 600,
                  }}
                />
              </Card>
            </div>

            {/* 持仓统计 */}
            <div>
              <Card
                size={isMobile ? "small" : "default"}
                className={`bg-gradient-to-br ${
                  accountStats.unrealizedPnL >= 0
                    ? "border-emerald-500/20 from-emerald-500/10 to-emerald-600/5"
                    : "border-red-500/20 from-red-500/10 to-red-600/5"
                }`}
              >
                <Statistic
                  title={t("trading.longPositions")}
                  value={accountStats.longPositions}
                  valueStyle={{
                    color: "#0ecb81",
                    fontSize: isMobile ? "18px" : "20px",
                  }}
                />
              </Card>
            </div>
            <div>
              <Card
                size={isMobile ? "small" : "default"}
                className={`bg-gradient-to-br ${
                  accountStats.unrealizedPnL >= 0
                    ? "border-emerald-500/20 from-emerald-500/10 to-emerald-600/5"
                    : "border-red-500/20 from-red-500/10 to-red-600/5"
                }`}
              >
                <Statistic
                  title={t("trading.shortPositions")}
                  value={accountStats.shortPositions}
                  valueStyle={{
                    color: "#f6465d",
                    fontSize: isMobile ? "18px" : "20px",
                  }}
                />
              </Card>
            </div>
          </div>

          {/* 每日盈亏日历 */}
          <div>
            <DailyPnLCalendar userAddress={userWalletAddress} />
          </div>
        </div>

        {/* 我的持仓 */}
        <Card
          size={isMobile ? "small" : "default"}
          title={
            <div className="flex items-center gap-2">
              <WalletOutlined />
              <span>{t("wallet.myPositions")}</span>
            </div>
          }
          extra={
            <Button
              icon={<ReloadOutlined />}
              onClick={refetchClearinghouse}
              loading={clearinghouseLoading}
              size="small"
            >
              {t("common.refresh")}
            </Button>
          }
        >
          <Table
            columns={positionColumns}
            dataSource={positions}
            loading={clearinghouseLoading}
            scroll={{ x: isMobile ? 1000 : true }}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: total =>
                `${t("common.total")} ${total} ${t("common.items")}`,
            }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t("wallet.noPositions")}
                />
              ),
            }}
          />
        </Card>

        {/* 交易记录 */}
        <Card
          size={isMobile ? "small" : "default"}
          className="mt-4! sm:mt-6!"
          title={
            <div className="flex items-center gap-2">
              <DollarOutlined />
              <span>{t("assets.transactionHistory")}</span>
            </div>
          }
          extra={
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefreshAll}
              loading={balanceLoading || clearinghouseLoading}
              size={isMobile ? "small" : "middle"}
            >
              {t("common.refresh")}
            </Button>
          }
        >
          <Tabs
            activeKey={transactionTabKey}
            onChange={setTransactionTabKey}
            items={[
              {
                key: "deposit",
                label: t("assets.depositHistory"),
                children: (
                  <Table
                    columns={depositColumns}
                    dataSource={depositHistory}
                    rowKey="id"
                    loading={loadingHistory}
                    scroll={{ x: isMobile ? 600 : true }}
                    pagination={{ pageSize: 10 }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={t("assets.noDepositHistory")}
                        />
                      ),
                    }}
                  />
                ),
              },
              {
                key: "withdraw",
                label: t("assets.withdrawHistory"),
                children: (
                  <Table
                    columns={withdrawColumns}
                    dataSource={withdrawHistory}
                    rowKey="id"
                    loading={loadingHistory}
                    scroll={{ x: isMobile ? 700 : true }}
                    pagination={{ pageSize: 10 }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={t("assets.noWithdrawHistory")}
                        />
                      ),
                    }}
                  />
                ),
              },
            ]}
          />
        </Card>
      </div>

      {/* 分享持仓弹窗 */}
      {sharePositionData && (
        <SharePositionModal
          visible={sharePositionVisible}
          onClose={() => {
            setSharePositionVisible(false);
            setSharePositionData(null);
          }}
          userAddress={userWalletAddress || ""}
          positionData={{
            coin: sharePositionData.coin,
            side: sharePositionData.side,
            leverage: sharePositionData.leverage,
            leverageType: sharePositionData.leverageType,
            unrealizedPnl: sharePositionData.pnl,
            size: sharePositionData.size,
            entryPrice: sharePositionData.entryPrice,
            markPrice: sharePositionData.markPrice,
          }}
        />
      )}
    </div>
  );
}
