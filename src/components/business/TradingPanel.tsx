import { useState, useEffect, useMemo } from "react";
import {
  Button,
  Tabs,
  InputNumber,
  Slider,
  Checkbox,
  App,
  SliderSingleProps,
  List,
  Empty,
  Popconfirm,
} from "antd";
import { useTranslation } from "react-i18next";
import { isMobileDevice } from "@/utils";
import {
  useStrategyList,
  useCancelStrategy,
  useSetLeverage,
  useCreateOrder,
} from "@/services/api";
import LeverageModal from "./LeverageModal";
import AgentWalletModal from "./AgentWalletModal";
import ConnectWallet from "./ConnectWallet";

import MarginModeModal from "./MarginModeModal";
import UnifiedAccountModal from "./UnifiedAccountModal";
import { useAtom, useAtomValue } from "jotai";
import createLeverageAtom from "@/stores/leverageAtom";
import {
  userWalletAddressAtom,
  selectedExchangeAtom,
  agentWalletReadyAtom,
  isLoggedInAtom,
} from "@/stores";

import { useAccount } from "wagmi";
import { useExchangeBalance } from "@/hooks/useExchangeBalance";
import { useActiveAssetData } from "@/services/hyperliquid";
import { useCurrentPosition } from "@/hooks/useCurrentPosition";
import { HyperliquidStateService } from "@/services/hyperliquidState";
import AgentWalletGuard from "./AgentWalletGuard";
import CreateStrategyModal from "./CreateStrategyModal";
import {
  PlusOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { PRICE_COLORS } from "@/utils/colors";
import { formatAmount } from "@/utils/format";

// 全局接口：从订单簿设置限价价格
declare global {
  interface Window {
    setTradingLimitPrice?: (price: number) => void;
  }
}

interface TradingPanelProps {
  symbol: string;
  markPrice: number;
  availableBalance?: number;
  maxLeverage?: number; // 添加maxLeverage属性
}

export default function TradingPanel({
  symbol,
  markPrice,
  availableBalance = 10000,
  maxLeverage: propMaxLeverage, // 从props接收maxLeverage
}: TradingPanelProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { isConnected } = useAccount();
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const selectedExchange = useAtomValue(selectedExchangeAtom);
  const [agentWalletReady, setAgentWalletReady] = useAtom(agentWalletReadyAtom);

  // 检查登录状态
  const isLoggedIn = useAtomValue(isLoggedInAtom);

  const { balance, loading: balanceLoading } = useExchangeBalance();
  const { position: currentPosition, loading: positionLoading } =
    useCurrentPosition(userWalletAddress, symbol);

  // 获取用户活跃资产数据（杠杆、保证金模式、账户模式）
  const {
    data: activeAssetData,
    isLoading: activeAssetLoading,
    error: activeAssetError,
    refetch: refetchActiveAsset,
  } = useActiveAssetData(userWalletAddress, symbol);

  const [tradeMode, setTradeMode] = useState<"manual" | "strategy">("manual");
  const [marginMode, setMarginMode] = useState<"cross" | "isolated">("cross");
  const [accountMode, setAccountMode] = useState<"classic" | "portfolio">(
    "classic"
  );

  // 使用 jotai 原子并持久化到 localStorage（包含范围校验）
  const leverageAtom = useMemo(() => createLeverageAtom(symbol), [symbol]);
  const [leverage, setLeverage] = useAtom(leverageAtom);

  const [leverageModalOpen, setLeverageModalOpen] = useState(false);
  const [marginModeModalOpen, setMarginModeModalOpen] = useState(false);
  const [unifiedAccountModalOpen, setUnifiedAccountModalOpen] = useState(false);
  const [agentWalletModalOpen, setAgentWalletModalOpen] = useState(false);

  const [orderType, setOrderType] = useState<"limit" | "market">("limit");
  const [limitPrice, setLimitPrice] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [percentage, setPercentage] = useState(0);

  const [strategyModalOpen, setStrategyModalOpen] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const {
    data: strategiesData,
    isLoading: strategiesLoading,
    refetch: refetchStrategies,
  } = useStrategyList();
  const cancelStrategyMutation = useCancelStrategy();
  const setLeverageMutation = useSetLeverage();
  const createOrderMutation = useCreateOrder();
  const strategies = Array.isArray(strategiesData)
    ? strategiesData
    : strategiesData?.data || [];
  const orderMessageKey = "orderSubmit";

  // 使用两个独立的布尔状态，但实现互斥逻辑
  const [reduceOnly, setReduceOnly] = useState(false);
  const [showTPSL, setShowTPSL] = useState(false);

  const [takeProfit, setTakeProfit] = useState<number | null>(null);
  const [stopLoss, setStopLoss] = useState<number | null>(null);
  const [takeProfitPercent, setTakeProfitPercent] = useState<number | null>(
    null
  );
  const [stopLossPercent, setStopLossPercent] = useState<number | null>(null);

  const ensureHyperliquidAgentReady = () => {
    if (selectedExchange !== "hyperliquid") return true;
    if (!agentWalletReady) {
      setAgentWalletModalOpen(true);
      return false;
    }
    return true;
  };

  // 移动端检测状态
  const [isMobile, setIsMobile] = useState(isMobileDevice());

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 互斥逻辑处理函数
  const handleReduceOnlyChange = (checked: boolean) => {
    setReduceOnly(checked);
    if (checked) {
      setShowTPSL(false); // 当选中仅减仓时，取消止盈止损
    }
  };

  const handleTPSLChange = (checked: boolean) => {
    setShowTPSL(checked);
    if (checked) {
      setReduceOnly(false); // 当选中止盈止损时，取消仅减仓
    }
  };

  // 同步API数据到本地状态
  useEffect(() => {
    if (activeAssetData && !activeAssetLoading) {
      // 更新杠杆（如果API返回的杠杆与本地不同）
      if (activeAssetData.leverage.value !== leverage) {
        setLeverage(activeAssetData.leverage.value);
      }

      // 更新保证金模式
      if (activeAssetData.marginMode !== marginMode) {
        setMarginMode(activeAssetData.marginMode);
      }

      // 更新账户模式
      if (
        activeAssetData.accountMode &&
        activeAssetData.accountMode !== accountMode
      ) {
        setAccountMode(activeAssetData.accountMode);
      }
    }
  }, [
    activeAssetData,
    activeAssetLoading,
    leverage,
    marginMode,
    accountMode,
    setLeverage,
  ]);

  // 注册全局函数：接收从订单簿传递的价格
  useEffect(() => {
    // 定义TradingPanel的处理逻辑
    const tradingPanelHandler = (price: number) => {
      // 只在限价模式下设置价格
      if (orderType === "limit") {
        setLimitPrice(price);
      } else {
        // 如果当前是市价模式，切换到限价模式并设置价格
        setOrderType("limit");
        setLimitPrice(price);
      }
    };

    // 保存到全局，供KLineChart调用
    (window as any).originalTradingPanelHandler = tradingPanelHandler;

    // 如果还没有setTradingLimitPrice，创建一个
    if (!(window as any).setTradingLimitPrice) {
      (window as any).setTradingLimitPrice = tradingPanelHandler;
    }

    return () => {
      delete (window as any).originalTradingPanelHandler;
      // 只在没有其他组件设置时才删除
      if ((window as any).setTradingLimitPrice === tradingPanelHandler) {
        delete (window as any).setTradingLimitPrice;
      }
    };
  }, [orderType]); // 只依赖 orderType，不需要同步逻辑

  // 使用传入的最大杠杆或默认值1
  const maxLeverage = propMaxLeverage || 1;

  // leverage 的持久化由 atomWithStorage 处理，这里无需额外 effect

  // 处理杠杆确认
  const handleLeverageConfirm = async (newLeverage: number) => {
    if (!ensureHyperliquidAgentReady()) return;

    if (!userWalletAddress) {
      message.error(t("wallet.pleaseConnect"));
      return;
    }

    try {
      // 调用设置杠杆API
      await setLeverageMutation.mutateAsync({
        api_key: userWalletAddress,
        symbol,
        leverage: newLeverage,
        is_cross: marginMode === "cross",
      });

      setLeverage(newLeverage);
      message.success(t("trading.leverageSetSuccess"));
    } catch (error) {
      console.error("Failed to set leverage:", error);
      // API错误消息会通过mutation自动显示
    }
  };

  // 处理保证金模式确认
  const handleMarginModeConfirm = async (mode: "cross" | "isolated") => {
    if (!ensureHyperliquidAgentReady()) return;

    if (!userWalletAddress) {
      message.error(t("wallet.pleaseConnect"));
      return;
    }

    try {
      // 调用设置杠杆API，同时设置保证金模式
      await setLeverageMutation.mutateAsync({
        api_key: userWalletAddress,
        symbol,
        leverage,
        is_cross: mode === "cross",
      });

      setMarginMode(mode);
      const modeText =
        mode === "cross" ? t("trading.cross") : t("trading.isolated");
      message.success(t("trading.marginModeUpdated", { mode: modeText }));
    } catch (error) {
      console.error("Failed to switch margin mode:", error);
      // API错误消息会通过mutation自动显示
    }
  };

  // 处理保证金模式点击
  const handleMarginModeClick = () => {
    if (!ensureHyperliquidAgentReady()) return;
    setMarginModeModalOpen(true);
  };

  // 处理杠杆点击
  const handleLeverageClick = () => {
    if (!ensureHyperliquidAgentReady()) return;
    setLeverageModalOpen(true);
  };

  // 根据百分比计算数量
  const handlePercentageChange = (pct: number) => {
    setPercentage(pct);
    const price = orderType === "limit" ? limitPrice || markPrice : markPrice;
    // 使用真实的可用余额而不是 props 的 availableBalance
    const realAvailableBalance = balance?.withdrawable || 0;

    // 与 OneClickCopyModal 保持一致的计算公式
    // 公式: (可用余额 * 杠杆 * 百分比 / 100) / 价格
    const maxQuantity =
      price > 0 ? (realAvailableBalance * leverage) / price : 0;
    const qty = (maxQuantity * pct) / 100;
    setAmount(qty > 0 ? Number(qty.toFixed(4)) : null);
  };

  // 根据数量计算百分比
  const handleAmountChange = (value: number | null) => {
    setAmount(value);
    if (value && value > 0) {
      const price = orderType === "limit" ? limitPrice || markPrice : markPrice;
      // 使用真实的可用余额而不是 props 的 availableBalance
      const realAvailableBalance = balance?.withdrawable || 0;

      // 与 OneClickCopyModal 保持一致的计算公式
      // 计算最大可购买数量，然后算百分比
      const maxQuantity =
        price > 0 ? (realAvailableBalance * leverage) / price : 0;
      const pct =
        maxQuantity > 0 ? Math.min(100, (value / maxQuantity) * 100) : 0;
      setPercentage(pct);
    } else {
      setPercentage(0);
    }
  };

  // 处理止盈价格变化
  const handleTakeProfitPriceChange = (value: number | null) => {
    setTakeProfit(value);
    if (value && markPrice) {
      // 计算价格差异的百分比（绝对值）
      const percent = Math.abs(((value - markPrice) / markPrice) * 100);
      setTakeProfitPercent(percent > 0 ? Number(percent.toFixed(2)) : null);
    } else {
      setTakeProfitPercent(null);
    }
  };

  // 处理止盈百分比变化
  const handleTakeProfitPercentChange = (value: number | null) => {
    setTakeProfitPercent(value);
    if (value && markPrice) {
      // 默认假设做多的情况（止盈价格高于现价）
      // 用户可以手动调整价格方向
      const price = markPrice * (1 + value / 100);
      setTakeProfit(Number(price.toFixed(2)));
    } else {
      setTakeProfit(null);
    }
  };

  // 处理止损价格变化
  const handleStopLossPriceChange = (value: number | null) => {
    setStopLoss(value);
    if (value && markPrice) {
      // 计算价格差异的百分比（绝对值）
      const percent = Math.abs(((value - markPrice) / markPrice) * 100);
      setStopLossPercent(percent > 0 ? Number(percent.toFixed(2)) : null);
    } else {
      setStopLossPercent(null);
    }
  };

  // 处理止损百分比变化
  const handleStopLossPercentChange = (value: number | null) => {
    setStopLossPercent(value);
    if (value && markPrice) {
      // 默认假设做多的情况（止损价格低于现价）
      // 用户可以手动调整价格方向
      const price = markPrice * (1 + value / 100);
      setStopLoss(Number(price.toFixed(2)));
    } else {
      setStopLoss(null);
    }
  };

  // 下单验证
  const validateOrder = () => {
    // 检查是否连接钱包
    if (!isConnected) {
      message.warning(t("wallet.pleaseConnect"));
      return false;
    }

    if (!amount || amount <= 0) {
      message.warning(t("trading.enterValidAmount"));
      return false;
    }
    if (orderType === "limit" && (!limitPrice || limitPrice <= 0)) {
      message.warning(t("trading.enterValidPrice"));
      return false;
    }
    return true;
  };

  // 买入
  const handleBuy = async () => {
    if (!ensureHyperliquidAgentReady()) return;
    if (!validateOrder()) return;

    try {
      message.loading({
        content: t("futures.submittingOrder"),
        key: orderMessageKey,
      });
      const order_params: any[] = [
        {
          type: orderType as "limit" | "market",
          symbol,
          is_buy: reduceOnly ? false : true, // 只减仓时卖出（平多仓）
          size: String(amount!),
          reduce_only: reduceOnly,
          price: orderType === "limit" ? String(limitPrice!) : undefined,
          tif: orderType === "limit" ? "Gtc" : undefined,
        },
      ];

      // 如果设置了止盈止损，作为独立订单添加到数组中
      if (showTPSL) {
        // 添加止盈订单
        if (takeProfit) {
          order_params.push({
            type: "tp" as const,
            symbol,
            is_buy: false, // 平多仓需要卖出
            size: "0",
            reduce_only: true,
            trigger_price: String(takeProfit),
            is_market: orderType === "market", // 跟随主订单类型
          });
        }
        // 添加止损订单
        if (stopLoss) {
          order_params.push({
            type: "sl" as const,
            symbol,
            is_buy: false, // 平多仓需要卖出
            size: "0",
            reduce_only: true,
            trigger_price: String(stopLoss),
            is_market: orderType === "market", // 跟随主订单类型
          });
        }
      }

      const orderData = {
        api_key: userWalletAddress!,
        order_params,
        close_position:
          showTPSL && (takeProfit || stopLoss) ? false : undefined, // 下单时附带止盈止损
      };

      await createOrderMutation.mutateAsync(orderData);

      message.success({
        content: t("futures.orderSuccess"),
        key: orderMessageKey,
      });

      // 手动刷新余额数据，确保余额及时更新
      if (userWalletAddress) {
        HyperliquidStateService.getClearinghouseState(
          userWalletAddress,
          true
        ).catch(err => console.error("Failed to refresh balance:", err));
      }

      // 清空表单
      setAmount(null);
      setPercentage(0);
      if (orderType === "limit") {
        setLimitPrice(null);
      }
      // 清空止盈止损
      if (showTPSL) {
        setTakeProfit(null);
        setStopLoss(null);
        setTakeProfitPercent(null);
        setStopLossPercent(null);
      }
    } catch (error) {
      console.error("Failed to create buy order:", error);
      message.error({
        content: t("futures.orderFailed"),
        key: orderMessageKey,
      });
    }
  };

  // 卖出
  const handleSell = async () => {
    if (!ensureHyperliquidAgentReady()) return;
    if (!validateOrder()) return;

    try {
      message.loading({
        content: t("futures.submittingOrder"),
        key: orderMessageKey,
      });
      const order_params: any[] = [
        {
          type: orderType as "limit" | "market",
          symbol,
          is_buy: reduceOnly ? true : false, // 只减仓时买入（平空仓）
          size: String(amount!),
          reduce_only: reduceOnly,
          price: orderType === "limit" ? String(limitPrice!) : undefined,
          tif: orderType === "limit" ? "Gtc" : undefined,
        },
      ];

      // 如果设置了止盈止损，作为独立订单添加到数组中
      if (showTPSL) {
        // 添加止盈订单
        if (takeProfit) {
          order_params.push({
            type: "tp" as const,
            symbol,
            is_buy: true, // 平空仓需要买入
            size: "0",
            reduce_only: true,
            trigger_price: String(takeProfit),
            is_market: orderType === "market", // 跟随主订单类型
          });
        }
        // 添加止损订单
        if (stopLoss) {
          order_params.push({
            type: "sl" as const,
            symbol,
            is_buy: true, // 平空仓需要买入
            size: "0",
            reduce_only: true,
            trigger_price: String(stopLoss),
            is_market: orderType === "market", // 跟随主订单类型
          });
        }
      }

      const orderData = {
        api_key: userWalletAddress!,
        order_params,
        close_position:
          showTPSL && (takeProfit || stopLoss) ? false : undefined, // 下单时附带止盈止损
      };

      await createOrderMutation.mutateAsync(orderData);

      message.success({
        content: t("futures.orderSuccess"),
        key: orderMessageKey,
      });

      // 手动刷新余额数据，确保余额及时更新
      if (userWalletAddress) {
        HyperliquidStateService.getClearinghouseState(
          userWalletAddress,
          true
        ).catch(err => console.error("Failed to refresh balance:", err));
      }

      // 清空表单
      setAmount(null);
      setPercentage(0);
      if (orderType === "limit") {
        setLimitPrice(null);
      }
      // 清空止盈止损
      if (showTPSL) {
        setTakeProfit(null);
        setStopLoss(null);
        setTakeProfitPercent(null);
        setStopLossPercent(null);
      }
    } catch (error) {
      console.error("Failed to create sell order:", error);
      message.error({
        content: t("futures.orderFailed"),
        key: orderMessageKey,
      });
    }
  };

  const tradeTypeItems = [
    {
      key: "manual",
      label: (
        <div className="phone:text-sm! text-fs12">
          {t("trading.manualTrade")}
        </div>
      ),
    },
    {
      key: "strategy",
      label: (
        <div className="phone:text-sm! text-fs12">
          {t("trading.strategyTrade")}
        </div>
      ),
    },
  ];

  const orderTypeItems = [
    {
      key: "limit",
      label: (
        <div className="phone:text-sm! text-fs12">
          {t("trading.limitOrder")}
        </div>
      ),
    },
    {
      key: "market",
      label: (
        <div className="phone:text-sm! text-fs12">
          {t("trading.marketOrder")}
        </div>
      ),
    },
  ];

  const marks: SliderSingleProps["marks"] = {
    0: {
      label: <span></span>,
    },
    25: {
      label: <span></span>,
    },
    50: {
      label: <span></span>,
    },
    75: {
      label: <span></span>,
    },
    100: {
      label: <span></span>,
    },
  };

  const getStrategyStatusInfo = (status: number | string) => {
    const statusKey = Number(status);
    const statusMap: Record<
      number,
      { text: string; color: string; icon: React.ReactNode }
    > = {
      0: {
        text: t("strategy.statusCanceled"),
        color: PRICE_COLORS.down,
        icon: <CloseCircleOutlined />,
      },
      1: {
        text: t("strategy.statusInProgress"),
        color: PRICE_COLORS.up,
        icon: <SyncOutlined spin />,
      },
      2: {
        text: t("strategy.statusTriggered"),
        color: PRICE_COLORS.primary,
        icon: <ClockCircleOutlined />,
      },
      3: {
        text: t("strategy.statusCompleted"),
        color: PRICE_COLORS.up,
        icon: <CheckCircleOutlined />,
      },
    };
    return (
      statusMap[statusKey] || {
        text: String(status),
        color: PRICE_COLORS.noChange,
        icon: <ClockCircleOutlined />,
      }
    );
  };

  const getTradeStatusInfo = (status: number | string) => {
    const statusKey = Number(status);
    const statusMap: Record<
      number,
      { text: string; color: string; icon: React.ReactNode }
    > = {
      1: {
        text: t("strategy.tradeWaiting"),
        color: PRICE_COLORS.noChange,
        icon: <ClockCircleOutlined />,
      },
      2: {
        text: t("strategy.tradeSuccess"),
        color: PRICE_COLORS.up,
        icon: <CheckCircleOutlined />,
      },
      3: {
        text: t("strategy.tradeFailed"),
        color: PRICE_COLORS.down,
        icon: <CloseCircleOutlined />,
      },
    };
    return (
      statusMap[statusKey] || {
        text: String(status),
        color: PRICE_COLORS.noChange,
        icon: <ClockCircleOutlined />,
      }
    );
  };

  const getTriggerActionText = (action: string) => {
    const actionMap: Record<string, string> = {
      "1": t("strategy.actionOpenLong"),
      "2": t("strategy.actionOpenShort"),
      "3": t("strategy.actionCloseLong"),
      "4": t("strategy.actionCloseShort"),
    };
    return actionMap[action] || action;
  };

  const getTradeSideLabel = (side: string) => {
    return side === "1" ? t("trading.buy") : t("trading.sell");
  };

  return (
    <div className="bg-bg-primary phone:rounded-lg h-full">
      <AgentWalletGuard
        onOpenAgentWalletModal={() => setAgentWalletModalOpen(true)}
      />

      {/* 交易模式切换 */}
      <Tabs
        activeKey={tradeMode}
        onChange={key => setTradeMode(key as "manual" | "strategy")}
        items={tradeTypeItems}
        className="custom-tabs-full-width"
      />

      {tradeMode === "manual" ? (
        <div className="flex flex-col gap-1.5 p-2 sm:gap-2 sm:p-2">
          {/* 保证金模式和杠杆 */}
          <div className="flex items-center justify-between gap-2">
            <Button
              size="small"
              onClick={handleMarginModeClick}
              className="phone:text-sm! text-fs12 flex-1"
              disabled={!isLoggedIn}
            >
              {marginMode === "cross"
                ? t("trading.cross")
                : t("trading.isolated")}
            </Button>

            <Button
              size="small"
              className="text-primary! bg-bg-tertiary! phone:text-sm! text-fs12 flex-1"
              onClick={handleLeverageClick}
              disabled={!isLoggedIn}
            >
              {leverage}x
            </Button>
            {/* Hyperliquid 账户统一模式按钮 */}
            {/* {selectedExchange === "hyperliquid" && (
              <Button
                size="small"
                onClick={() => setUnifiedAccountModalOpen(true)}
                className="flex-1 text-xs"
              >
                {accountMode === "classic"
                  ? t("trading.classicMode")
                  : t("trading.portfolioMarginMode")}
              </Button>
            )} */}
          </div>

          {/* 订单类型 */}
          <Tabs
            activeKey={orderType}
            onChange={key => setOrderType(key as "limit" | "market")}
            items={orderTypeItems}
            className="custom-tabs"
          />

          {/* 可用余额 */}
          {isLoggedIn ? (
            <div className="text-fs12 flex items-center justify-between text-gray-400">
              <span>{t("trading.available")}</span>
              <span className="text-white">
                {balanceLoading
                  ? "..."
                  : `${balance?.withdrawable.toFixed(2) || "0.00"}`}{" "}
                USDC
              </span>
            </div>
          ) : null}

          {/* 当前仓位 */}
          {isLoggedIn ? (
            <div className="text-fs12 flex items-center justify-between text-gray-400">
              <span>{t("trading.currentPosition")}</span>
              <span className="text-white">
                {positionLoading ? "..." : `${currentPosition.toFixed(5)}`}{" "}
                {symbol}
              </span>
            </div>
          ) : null}

          {/* 价格输入（限价单） */}
          {orderType === "limit" && (
            <div>
              <div className="text-fs12 mb-1 text-gray-400">
                {t("trading.price")}
              </div>
              <InputNumber
                value={limitPrice}
                onChange={setLimitPrice}
                placeholder={String(markPrice)}
                controls={false}
                className="w-full!"
                size={isMobile ? "middle" : "large"}
                disabled={!isLoggedIn}
              />
            </div>
          )}

          {/* 数量输入 */}
          <div>
            <div className="text-fs12 mb-1 text-gray-400">
              {t("trading.amount")}
            </div>
            <InputNumber
              value={amount}
              onChange={handleAmountChange}
              placeholder={t("trading.enterAmount")}
              controls={false}
              className="w-full!"
              size={isMobile ? "middle" : "large"}
              disabled={!isLoggedIn}
            />
          </div>

          {/* 百分比滑块 */}
          <div>
            <Slider
              marks={marks}
              value={percentage}
              onChange={handlePercentageChange}
              tooltip={{ formatter: value => `${value}%` }}
              styles={{
                track: { backgroundColor: "#eab308" },
                tracks: { backgroundColor: "#eab308" },
              }}
              disabled={!isLoggedIn}
            />
          </div>

          {/* 仅减仓 */}
          <Checkbox
            checked={reduceOnly}
            onChange={e => handleReduceOnlyChange(e.target.checked)}
            className="text-fs12 text-gray-400"
            disabled={!isLoggedIn}
          >
            {t("trading.reduceOnly")}
          </Checkbox>

          {/* 止盈止损 */}
          <div>
            <Checkbox
              checked={showTPSL}
              onChange={e => handleTPSLChange(e.target.checked)}
              className="text-fs12 text-gray-400"
              disabled={!isLoggedIn}
            >
              {t("trading.tpsl")}
            </Checkbox>
            {showTPSL && (
              <div className="mt-2 space-y-2">
                <div>
                  <div className="text-fs12 mb-1 text-gray-400">
                    {t("trading.takeProfitPrice")}
                  </div>
                  <div className="flex gap-2">
                    <InputNumber
                      value={takeProfit}
                      onChange={handleTakeProfitPriceChange}
                      placeholder={t("trading.takeProfitPrice")}
                      controls={false}
                      className="flex-1"
                      size={isMobile ? "middle" : "middle"}
                      disabled={!isLoggedIn}
                    />
                    <InputNumber
                      value={takeProfitPercent}
                      onChange={handleTakeProfitPercentChange}
                      placeholder="%"
                      controls={false}
                      className="w-25"
                      size={isMobile ? "middle" : "middle"}
                      addonAfter="%"
                      disabled={!isLoggedIn}
                    />
                  </div>
                </div>
                <div>
                  <div className="text-fs12 mb-1 text-gray-400">
                    {t("trading.stopLossPrice")}
                  </div>
                  <div className="flex gap-2">
                    <InputNumber
                      value={stopLoss}
                      onChange={handleStopLossPriceChange}
                      placeholder={t("trading.stopLossPrice")}
                      controls={false}
                      className="flex-1"
                      size={isMobile ? "middle" : "middle"}
                      disabled={!isLoggedIn}
                    />
                    <InputNumber
                      value={stopLossPercent}
                      onChange={handleStopLossPercentChange}
                      placeholder="%"
                      controls={false}
                      className="w-25"
                      size={isMobile ? "middle" : "middle"}
                      addonAfter="%"
                      disabled={!isLoggedIn}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 买入/卖出按钮 */}
          <div className="phone:mt-4 mt-1 flex gap-2">
            {!isLoggedIn ? (
              <div className="w-full [&>div>button]:w-full">
                <ConnectWallet />
              </div>
            ) : (
              <>
                <Button
                  onClick={handleBuy}
                  className="sm:text-fs14 text-fs12 flex-1 rounded bg-green-600! py-3 font-medium text-white transition-colors hover:bg-green-700"
                  size={isMobile ? "middle" : "large"}
                  loading={createOrderMutation.isPending}
                  disabled={createOrderMutation.isPending}
                  block
                >
                  {t("trading.buyLong")}
                </Button>
                <Button
                  onClick={handleSell}
                  className="sm:text-fs14 text-fs12 flex-1 rounded bg-red-600! py-3 font-medium text-white transition-colors hover:bg-red-700"
                  size={isMobile ? "middle" : "large"}
                  loading={createOrderMutation.isPending}
                  disabled={createOrderMutation.isPending}
                  block
                >
                  {t("trading.sellShort")}
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 p-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-gray-400 sm:text-sm">
              {t("wallet.myStrategies")}
            </span>
            {isLoggedIn ? (
              <div className="flex items-center gap-2">
                <Button
                  type="primary"
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    if (!ensureHyperliquidAgentReady()) return;
                    setStrategyModalOpen(true);
                  }}
                ></Button>
                <Button
                  size="small"
                  icon={<ReloadOutlined />}
                  onClick={() => refetchStrategies()}
                  loading={strategiesLoading}
                />
              </div>
            ) : null}
          </div>

          <div className="max-h-[390px] overflow-auto pr-1 md:max-h-[520px]">
            {strategies.length === 0 && !strategiesLoading ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("wallet.noStrategies")}
              />
            ) : (
              <List
                dataSource={strategies}
                loading={strategiesLoading}
                split={false}
                renderItem={(item: any) => {
                  const statusInfo = getStrategyStatusInfo(item.status);
                  const canCancel = Number(item.status) === 1;
                  const addr = item.whale_address
                    ? `${item.whale_address.slice(0, 6)}...${item.whale_address.slice(-4)}`
                    : "--";
                  return (
                    <List.Item className="border-btn-default mb-2 rounded-lg border bg-[#1e2329] p-2!">
                      <div className="flex w-full flex-col gap-2">
                        <div className="">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-center justify-between text-xs font-medium text-white">
                              <span>{t("strategy.strategyName")}</span>
                              <span>{item.name}</span>
                            </div>
                            <div className="text-text-tertiary flex items-center justify-between text-xs font-medium">
                              <span>{t("strategy.coin")}</span>
                              <span>{item.coin}</span>
                            </div>
                            <div className="text-text-tertiary text-xs font-medium">
                              <div>{t("strategy.traderAddress")}</div>
                              <div className="mt-1">
                                <a
                                  href={`/trader/${item.whale_address}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary! cursor-pointer underline! transition-colors"
                                >
                                  {item.remark || addr}
                                </a>
                              </div>
                            </div>
                            <div className="text-text-tertiary flex items-center justify-between text-xs font-medium">
                              <span>{t("strategy.status")}</span>
                              <span style={{ color: statusInfo.color }}>
                                {statusInfo.text}
                              </span>
                            </div>
                            <div className="text-text-tertiary flex items-center justify-between text-xs font-medium">
                              <span>{t("strategy.triggerCondition")}</span>
                              <span>
                                {getTriggerActionText(
                                  item.whale_trigger_action
                                )}
                              </span>
                            </div>
                            <div className="text-text-tertiary flex items-center justify-between text-xs font-medium">
                              <span>{t("strategy.tradeDirection")}</span>
                              <span>{getTradeSideLabel(item.trade_side)}</span>
                            </div>
                            <div className="text-text-tertiary flex items-center justify-between text-xs font-medium">
                              <span>{t("strategy.tradeAmount")}</span>
                              <span>
                                {formatAmount(
                                  parseFloat(item.trade_size || "0"),
                                  "en-US",
                                  4
                                )}
                              </span>
                            </div>
                            <div className="text-text-tertiary flex items-center justify-between text-xs font-medium">
                              <span>{t("strategy.createdTime")}</span>
                              <span>
                                {item.created
                                  ? new Date(item.created).toLocaleString()
                                  : "--"}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {canCancel ? (
                            <Popconfirm
                              title={t("strategy.cancelConfirm")}
                              okText={t("common.confirm")}
                              cancelText={t("common.cancel")}
                              onConfirm={async () => {
                                try {
                                  const id = String(item.id);
                                  setCancelingId(id);
                                  await cancelStrategyMutation.mutateAsync({
                                    id,
                                  });
                                  message.success(t("strategy.cancelSuccess"));
                                  refetchStrategies();
                                } catch (error) {
                                  // 错误已由 API 统一处理
                                } finally {
                                  setCancelingId(null);
                                }
                              }}
                            >
                              <Button
                                size="small"
                                danger
                                loading={cancelingId === String(item.id)}
                              >
                                {t("strategy.cancelStrategy")}
                              </Button>
                            </Popconfirm>
                          ) : null}
                        </div>
                      </div>
                    </List.Item>
                  );
                }}
              />
            )}
          </div>
        </div>
      )}

      <CreateStrategyModal
        open={strategyModalOpen}
        onClose={() => setStrategyModalOpen(false)}
        onSuccess={() => {
          setStrategyModalOpen(false);
          refetchStrategies();
        }}
      />

      {/* 杠杆调整弹窗 */}
      <LeverageModal
        open={leverageModalOpen}
        onCancel={() => setLeverageModalOpen(false)}
        onConfirm={handleLeverageConfirm}
        currentLeverage={leverage}
        maxLeverage={maxLeverage}
      />

      {/* 保证金模式弹窗 */}
      <MarginModeModal
        open={marginModeModalOpen}
        onCancel={() => setMarginModeModalOpen(false)}
        onConfirm={handleMarginModeConfirm}
        currentMode={marginMode}
      />

      {/* 统一账户模式弹窗 */}
      <UnifiedAccountModal
        open={unifiedAccountModalOpen}
        onCancel={() => setUnifiedAccountModalOpen(false)}
        onSuccess={mode => {
          setAccountMode(mode);
          message.success(t("trading.unifiedAccountEnabled"));
        }}
        currentMode={accountMode}
      />

      {/* Agent钱包授权弹窗 */}
      <AgentWalletModal
        open={agentWalletModalOpen}
        onCancel={() => setAgentWalletModalOpen(false)}
        onSuccess={() => {
          setAgentWalletModalOpen(false);
          setAgentWalletReady(true);
        }}
      />
    </div>
  );
}
