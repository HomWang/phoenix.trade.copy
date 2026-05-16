import { Modal, Input, InputNumber, Radio, App, Slider, Select } from "antd";
import type { SliderSingleProps } from "antd";
import { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAtomValue, useAtom } from "jotai";
import { userWalletAddressAtom } from "@/stores";
import { useCreateStrategy } from "@/services/api";
import { useExchangeBalance } from "@/hooks/useExchangeBalance";
import createLeverageAtom from "@/stores/leverageAtom";
import { useAgentWalletList } from "@/hooks/useAgentWalletList";
import { useAllMids, useMeta } from "@/services/hyperliquid";

interface CreateStrategyModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  prefilledData?: {
    traderName?: string; // 交易者名称（直接显示）
    traderAddress: string; // 交易者地址（必填）
    symbol: string; // 交易对（必填）
    side?: "long" | "short"; // 买卖方向
    triggerCondition?: TriggerCondition; // 触发条件
    markPrice?: number; // 标记价格（用于计算）
  };
}

type TriggerCondition =
  | "open_long"
  | "open_short"
  | "close_long"
  | "close_short";

type TriggerType = "open_long" | "open_short" | "close_long" | "close_short";
type TradeDirection = "buy" | "sell";

interface FormData {
  title: string; // 策略标题
  traderName: string; // 交易者名称（显示用）
  traderAddress: string; // 监控钱包地址
  symbol: string; // 交易对
  triggerType: TriggerType; // 触发类型（开多/开空/平多/平空）
  tradeDirection: TradeDirection; // 交易方向（买入/卖出）
  triggerCondition: TriggerCondition; // 触发条件（兼容旧逻辑）
  amount: string; // 下单数量
  percentage: number; // 滑杆百分比
}

export default function CreateStrategyModal({
  open,
  onClose,
  onSuccess,
  prefilledData,
}: CreateStrategyModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const createStrategyMutation = useCreateStrategy();
  const { data: agentWalletList } = useAgentWalletList(true, userWalletAddress);
  const { balance } = useExchangeBalance();
  const { data: allMids } = useAllMids(open); // 只在弹窗打开时轮询
  const { data: meta } = useMeta();

  const [markPrice, setMarkPrice] = useState<number>(0);
  const [currentSymbol, setCurrentSymbol] = useState<string>("");
  const userChangedTriggerRef = useRef(false);
  const lastPrefillKeyRef = useRef<string | null>(null);
  const [forceManualTraderAddress, setForceManualTraderAddress] =
    useState(false);
  const wasOpenRef = useRef(false);

  const [formData, setFormData] = useState<FormData>({
    title: "",
    traderName: "",
    traderAddress: "",
    symbol: "",
    triggerType: "open_long",
    tradeDirection: "buy",
    triggerCondition: "open_long",
    amount: "",
    percentage: 0,
  });

  // 获取当前币种的杠杆
  const leverageAtom = useMemo(
    () => createLeverageAtom(currentSymbol || "BTC"),
    [currentSymbol]
  );
  const [leverage] = useAtom(leverageAtom);

  const symbolOptions = useMemo(() => {
    const universe = (meta as any)?.universe || [];
    return universe
      .filter((item: any) => !item?.isDelisted)
      .map((item: any) => ({
        label: item.name,
        value: item.name,
      }));
  }, [meta]);

  // 当有预填充数据时，更新表单
  useEffect(() => {
    if (prefilledData && open) {
      const prefillKey = `${prefilledData.traderAddress}|${prefilledData.symbol}|${prefilledData.side || ""}|${prefilledData.triggerCondition || ""}`;
      const isNewPrefill = lastPrefillKeyRef.current !== prefillKey;
      if (isNewPrefill) {
        userChangedTriggerRef.current = false;
        lastPrefillKeyRef.current = prefillKey;
      }

      // 根据 side 自动设置 triggerCondition
      let defaultTriggerCondition: TriggerCondition = "open_long";
      if (prefilledData.side === "long") {
        defaultTriggerCondition = "open_long";
      } else if (prefilledData.side === "short") {
        defaultTriggerCondition = "open_short";
      }

      const nextTriggerCondition =
        prefilledData.triggerCondition || defaultTriggerCondition;

      // 根据触发条件推导交易方向
      const nextTradeDirection: TradeDirection =
        nextTriggerCondition === "open_long" ||
        nextTriggerCondition === "close_short"
          ? "buy"
          : "sell";

      setFormData(prev => ({
        ...prev,
        traderName: prefilledData.traderName || "",
        traderAddress: prefilledData.traderAddress,
        symbol: prefilledData.symbol,
        triggerType:
          !userChangedTriggerRef.current || isNewPrefill
            ? nextTriggerCondition
            : prev.triggerType,
        tradeDirection:
          !userChangedTriggerRef.current || isNewPrefill
            ? nextTradeDirection
            : prev.tradeDirection,
        triggerCondition:
          !userChangedTriggerRef.current || isNewPrefill
            ? nextTriggerCondition
            : prev.triggerCondition,
      }));

      // 更新当前币种用于杠杆获取
      setCurrentSymbol(prefilledData.symbol);

      // 使用传入的标记价格
      if (prefilledData.markPrice) {
        setMarkPrice(prefilledData.markPrice);
      }
    }
  }, [prefilledData, open]);

  // 手动输入币种时，使用 allMids 更新标记价格
  useEffect(() => {
    if (!open || !currentSymbol) return;
    if (prefilledData?.markPrice) return;
    const mid = (allMids as Record<string, string> | undefined)?.[
      currentSymbol
    ];
    if (!mid) return;
    const midValue = parseFloat(mid);
    if (!Number.isNaN(midValue) && midValue > 0) {
      setMarkPrice(midValue);
    }
  }, [allMids, currentSymbol, open, prefilledData?.markPrice]);

  // 弹窗首次打开时，决定是否强制使用输入框
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setForceManualTraderAddress(!prefilledData?.traderAddress);
    }
    wasOpenRef.current = open;
  }, [open, prefilledData?.traderAddress, prefilledData?.symbol]);

  const handleSubmit = async () => {
    // 验证必填字段
    if (!formData.title.trim()) {
      message.error(t("strategy.validation.nameRequired"));
      return;
    }

    if (!formData.traderAddress) {
      message.error(t("strategy.validation.addressRequired"));
      return;
    }

    if (!formData.symbol) {
      message.error(t("strategy.validation.symbolRequired"));
      return;
    }

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      message.error(t("strategy.validation.amountError"));
      return;
    }

    if (!userWalletAddress) {
      message.error(t("trader.connectWalletToTrade"));
      return;
    }

    const agentWalletAddress = agentWalletList?.find(
      item => item.exchange === "hyperliquid"
    )?.api_key;
    if (!agentWalletAddress) {
      message.error(t("trading.agentWalletNotReady"));
      return;
    }

    // 映射触发类型到API格式
    const conditionMap: Record<TriggerType, string> = {
      open_long: "1", // 开多
      open_short: "2", // 开空
      close_long: "3", // 平多
      close_short: "4", // 平空
    };

    // 映射交易方向到API格式
    const tradeSideMap: Record<TradeDirection, string> = {
      buy: "1", // 买
      sell: "2", // 卖
    };

    try {
      // 调用API创建策略
      await createStrategyMutation.mutateAsync({
        title: formData.title.trim(),
        symbol: formData.symbol,
        whale_address: formData.traderAddress,
        condition: conditionMap[formData.triggerType],
        trade_address: agentWalletAddress,
        trade_side: tradeSideMap[formData.tradeDirection],
        amount: formData.amount,
      });

      message.success(t("strategy.createSuccess"));
      // 重置表单
      resetForm();
      onSuccess?.();
      onClose();
    } catch (error: any) {
      console.error("创建策略失败:", error);
      // API错误消息会通过strategyApi自动显示
    }
  };

  const resetForm = () => {
    userChangedTriggerRef.current = false;
    lastPrefillKeyRef.current = null;
    setFormData({
      title: "",
      traderName: "",
      traderAddress: "",
      symbol: "",
      triggerType: "open_long",
      tradeDirection: "buy",
      triggerCondition: "open_long",
      amount: "",
      percentage: 0,
    });
  };

  const handleCancel = () => {
    resetForm();
    onClose();
  };

  // 触发类型配置
  const triggerTypes: Array<{
    value: TriggerType;
    label: string;
    color: string;
  }> = [
    {
      value: "open_long",
      label: t("traderTabs.openLong"),
      color: "text-green-500",
    },
    {
      value: "open_short",
      label: t("traderTabs.openShort"),
      color: "text-red-500",
    },
    {
      value: "close_long",
      label: t("traderTabs.closeLong"),
      color: "text-orange-500",
    },
    {
      value: "close_short",
      label: t("traderTabs.closeShort"),
      color: "text-blue-500",
    },
  ];

  // 交易方向配置
  const tradeDirections: Array<{
    value: TradeDirection;
    label: string;
    color: string;
    bgColor: string;
  }> = [
    {
      value: "buy",
      label: t("trading.buy"),
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      value: "sell",
      label: t("trading.sell"),
      color: "text-red-500",
      bgColor: "bg-red-500/10",
    },
  ];

  // 根据百分比计算数量
  const handlePercentageChange = (pct: number) => {
    setFormData(prev => ({ ...prev, percentage: pct }));
    // 使用标记价格，如果没有则使用1作为默认值（避免除零错误）
    const price = markPrice || 1;
    // 使用真实的可用余额
    const realAvailableBalance = balance?.withdrawable || 0;

    // 与 TradingPanel 保持一致的计算公式
    // 公式: (可用余额 * 杠杆 / 价格) * (百分比 / 100)
    const maxQuantity =
      price > 0 ? (realAvailableBalance * leverage) / price : 0;
    const qty = (maxQuantity * pct) / 100;
    setFormData(prev => ({ ...prev, amount: qty > 0 ? qty.toFixed(4) : "" }));
  };

  // 根据数量计算百分比
  const handleAmountChange = (value: number | null) => {
    const amountStr = value?.toString() || "";
    setFormData(prev => ({ ...prev, amount: amountStr }));

    if (value && value > 0) {
      // 使用标记价格
      const price = markPrice || 1;
      // 使用真实的可用余额
      const realAvailableBalance = balance?.withdrawable || 0;

      // 与 TradingPanel 保持一致的计算公式
      // 计算最大可购买数量，然后算百分比
      const maxQuantity =
        price > 0 ? (realAvailableBalance * leverage) / price : 0;
      const pct =
        maxQuantity > 0 ? Math.min(100, (value / maxQuantity) * 100) : 0;
      setFormData(prev => ({ ...prev, percentage: pct }));
    } else {
      setFormData(prev => ({ ...prev, percentage: 0 }));
    }
  };

  // Slider marks
  const marks: SliderSingleProps["marks"] = {
    0: { label: <span></span> },
    25: { label: <span></span> },
    50: { label: <span></span> },
    75: { label: <span></span> },
    100: { label: <span></span> },
  };

  return (
    <Modal
      title={
        <div className="mb-1 sm:mb-2">
          <h2 className="text-text-primary m-0 text-base font-semibold sm:text-lg">
            {t("strategy.createStrategy")}
          </h2>
          <p className="text-text-secondary mt-0.5 text-xs sm:mt-1 sm:text-sm">
            {t("strategy.createDescription")}
          </p>
        </div>
      }
      open={open}
      onCancel={handleCancel}
      onOk={handleSubmit}
      okText={t("strategy.createStrategy")}
      cancelText={t("common.cancel")}
      width="95%"
      style={{ maxWidth: 600 }}
      confirmLoading={createStrategyMutation.isPending}
      maskClosable={false}
      styles={{
        body: {
          paddingTop: 8,
          maxHeight: "calc(100vh - 180px)",
          overflowY: "auto",
        },
      }}
      okButtonProps={{
        style: {
          background: "#e8b36f",
          borderColor: "#e8b36f",
          color: "#181a20",
        },
      }}
    >
      <div className="space-y-2.5 sm:space-y-3">
        {/* 策略名称 */}
        <div>
          <label className="text-text-primary mb-1 block text-xs font-medium sm:mb-1.5 sm:text-sm">
            {t("strategy.strategyName")}
            <span className="ml-1 text-red-500">*</span>
          </label>
          <Input
            value={formData.title}
            onChange={e => setFormData({ ...formData, title: e.target.value })}
            placeholder={t("strategy.enterStrategyName")}
            size="middle"
            maxLength={50}
            showCount
            className="[&_.ant-input]:bg-bg-secondary [&_.ant-input]:text-text-primary [&_.ant-input]:border-border-primary"
          />
        </div>

        {/* 监控交易者 */}
        <div className="bg-bg-secondary rounded-lg p-2.5 sm:p-3">
          <label className="text-text-primary mb-1.5 block text-xs font-medium sm:text-sm">
            {t("strategy.monitorTrader")}
            <span className="ml-1 text-red-500">*</span>
          </label>

          {formData.traderName && (
            <div className="mb-1.5">
              <span className="text-text-secondary text-[10px] sm:text-xs">
                {t("strategy.traderName")}:
              </span>
              <span className="text-text-primary ml-1.5 text-xs font-medium sm:text-sm">
                {formData.traderName}
              </span>
            </div>
          )}

          <div>
            <span className="text-text-secondary text-[10px] sm:text-xs">
              {t("strategy.walletAddress")}:
            </span>
            {!forceManualTraderAddress && formData.traderAddress ? (
              <div className="text-text-primary mt-0.5 font-mono text-[11px] break-all sm:text-xs">
                {formData.traderAddress}
              </div>
            ) : (
              <Input
                value={formData.traderAddress}
                onChange={e =>
                  setFormData({
                    ...formData,
                    traderAddress: e.target.value.trim(),
                  })
                }
                placeholder={t("strategy.enterWalletAddress")}
                size="middle"
                className="[&_.ant-input]:bg-bg-secondary [&_.ant-input]:text-text-primary [&_.ant-input]:border-border-primary mt-1"
              />
            )}
          </div>
        </div>

        {/* 交易币种 */}
        <div className="bg-bg-secondary rounded-lg p-2.5 sm:p-3">
          <label className="text-text-primary mb-1.5 block text-xs font-medium sm:text-sm">
            {t("strategy.tradingSymbol")}
            <span className="ml-1 text-red-500">*</span>
          </label>
          <Select
            value={formData.symbol || undefined}
            options={symbolOptions}
            placeholder={t("strategy.enterSymbol")}
            size="middle"
            showSearch
            allowClear
            optionFilterProp="label"
            onChange={value => {
              const nextSymbol = (value || "").toUpperCase();
              setFormData({ ...formData, symbol: nextSymbol });
              setCurrentSymbol(nextSymbol);
            }}
            className="w-full"
          />
        </div>

        {/* 触发条件 */}
        <div className="bg-bg-secondary rounded-lg p-2.5 sm:p-3">
          <label className="text-text-primary mb-2 block text-xs font-medium sm:mb-2.5 sm:text-sm">
            {t("strategy.triggerCondition")}
            <span className="ml-1 text-red-500">*</span>
          </label>
          <Radio.Group
            value={formData.triggerType}
            onChange={e => {
              userChangedTriggerRef.current = true;
              setFormData({ ...formData, triggerType: e.target.value });
            }}
            className="w-full"
          >
            <div className="grid grid-cols-2 gap-2">
              {triggerTypes.map(trigger => (
                <div
                  key={trigger.value}
                  className={`cursor-pointer rounded-lg border-2 p-2 transition-all ${
                    formData.triggerType === trigger.value
                      ? "border-primary bg-primary/10 shadow-md"
                      : "border-border-primary bg-bg-tertiary hover:border-primary/50"
                  }`}
                >
                  <Radio value={trigger.value} className="w-full">
                    <div className="ml-1">
                      <span
                        className={`text-xs font-semibold sm:text-sm ${trigger.color}`}
                      >
                        {trigger.label}
                      </span>
                    </div>
                  </Radio>
                </div>
              ))}
            </div>
          </Radio.Group>
        </div>

        {/* 交易方向 */}
        <div className="bg-bg-secondary rounded-lg p-2.5 sm:p-3">
          <label className="text-text-primary mb-2 block text-xs font-medium sm:mb-2.5 sm:text-sm">
            {t("strategy.tradeSide")}
            <span className="ml-1 text-red-500">*</span>
          </label>
          <Radio.Group
            value={formData.tradeDirection}
            onChange={e => {
              setFormData({ ...formData, tradeDirection: e.target.value });
            }}
            className="w-full"
          >
            <div className="grid grid-cols-2 gap-2">
              {tradeDirections.map(direction => (
                <div
                  key={direction.value}
                  className={`cursor-pointer rounded-lg border p-2 transition-all ${
                    formData.tradeDirection === direction.value
                      ? `border-primary ${direction.bgColor} shadow-md`
                      : "border-border-primary bg-bg-tertiary hover:border-primary/50"
                  }`}
                >
                  <Radio value={direction.value} className="w-full">
                    <div className="ml-1 sm:ml-1.5">
                      <div
                        className={`text-sm font-bold sm:text-base ${
                          formData.tradeDirection === direction.value
                            ? direction.color
                            : "text-text-secondary"
                        }`}
                      >
                        {direction.label}
                      </div>
                    </div>
                  </Radio>
                </div>
              ))}
            </div>
          </Radio.Group>

          {/* 条件说明 */}
          <div className="mt-2.5 rounded-lg border border-blue-500/30 bg-blue-500/10 p-2 sm:p-2.5">
            <p className="text-[10px] leading-relaxed text-blue-400 sm:text-xs">
              <span className="font-semibold">💡 {t("common.tip")}:</span>{" "}
              {t("strategy.conditionTip")}
            </p>
          </div>
        </div>

        {/* 下单数量 */}
        <div>
          <label className="text-text-primary mb-1 block text-xs font-medium sm:mb-1.5 sm:text-sm">
            {t("strategy.orderAmount")}
            <span className="ml-1 text-red-500">*</span>
          </label>
          <InputNumber
            value={formData.amount ? parseFloat(formData.amount) : null}
            onChange={handleAmountChange}
            step={0.01}
            precision={8}
            size="middle"
            placeholder={t("strategy.enterAmount")}
            className="w-full"
            stringMode
            addonAfter={formData.symbol || "USDT"}
            style={{ width: "100%" }}
          />

          {/* 百分比滑块 */}
          <div className="mt-2 px-2">
            <Slider
              marks={marks}
              value={formData.percentage}
              onChange={handlePercentageChange}
              tooltip={{ formatter: value => `${value}%` }}
              styles={{
                track: { backgroundColor: "#eab308" },
                tracks: { backgroundColor: "#eab308" },
              }}
            />
          </div>

          <div className="text-text-tertiary mt-1 flex items-center justify-between text-[10px] sm:text-xs">
            <span>
              {t("trading.available")}:{" "}
              {(balance?.withdrawable || 0).toFixed(2)}
            </span>
            <span>
              {t("trading.leverage")}: {leverage}x
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
