import { Modal, InputNumber, App, Slider } from "antd";
import { useTranslation } from "react-i18next";
import { useState, useMemo } from "react";
import { formatAmount } from "@/utils";
import { useCreateOrder } from "@/services/api";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { userWalletAddressAtom } from "@/stores";
import { useExchangeBalance } from "@/hooks/useExchangeBalance";
import createLeverageAtom from "@/stores/leverageAtom";
import type { SliderSingleProps } from "antd";
import {
  HyperliquidStateService,
  clearinghouseQueryKeys,
} from "@/services/hyperliquidState";
import { useQueryClient } from "@tanstack/react-query";
import { updatePositionsAtom } from "@/stores/positionsAtom";

interface OneClickCopyModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  coin: string; // 币种
  side: "long" | "short"; // 方向:做多/做空
  currentPrice: number; // 当前价格
}

export default function OneClickCopyModal({
  open,
  onClose,
  onSuccess,
  coin,
  side,
  currentPrice,
}: OneClickCopyModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const { balance } = useExchangeBalance();
  const queryClient = useQueryClient();
  const updatePositions = useSetAtom(updatePositionsAtom);
  const createOrderMutation = useCreateOrder();

  // 获取当前币种的杠杆倍数
  const leverageAtom = useMemo(() => createLeverageAtom(coin), [coin]);
  const [leverage] = useAtom(leverageAtom);

  const [quantity, setQuantity] = useState<number | null>(null);
  const [percentage, setPercentage] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  // 可用余额 - 使用 withdrawable 而不是 accountValue
  const availableBalance = balance?.withdrawable || 0;

  // 根据当前价格、可用余额和杠杆计算最大可购买数量
  // 公式: (可用余额 * 杠杆) / 当前价格
  const maxQuantity = useMemo(() => {
    if (currentPrice <= 0 || availableBalance <= 0) return 0;
    return (availableBalance * leverage) / currentPrice;
  }, [availableBalance, currentPrice, leverage]);

  // 处理百分比滑块变化
  const handlePercentageChange = (value: number) => {
    setPercentage(value);
    if (maxQuantity > 0) {
      const newQuantity = (maxQuantity * value) / 100;
      setQuantity(newQuantity > 0 ? newQuantity : null);
    }
  };

  // 处理数量输入变化
  const handleQuantityChange = (value: number | null) => {
    setQuantity(value);
    // 同步更新百分比
    if (value && maxQuantity > 0) {
      const newPercentage = (value / maxQuantity) * 100;
      setPercentage(Math.min(100, Math.max(0, newPercentage)));
    } else {
      setPercentage(0);
    }
  };

  // 滑块标记
  const marks: SliderSingleProps["marks"] = {
    0: { label: <span></span> },
    25: { label: <span></span> },
    50: { label: <span></span> },
    75: { label: <span></span> },
    100: { label: <span></span> },
  };

  const handleSubmit = async () => {
    // 验证
    if (!quantity || quantity <= 0) {
      message.error(t("oneClickCopy.quantityError"));
      return;
    }

    if (!userWalletAddress) {
      message.error(t("oneClickCopy.walletNotConnected"));
      return;
    }

    setLoading(true);
    try {
      // 调用下单 mutation
      await createOrderMutation.mutateAsync({
        api_key: userWalletAddress,
        order_params: [
          {
            type: "market",
            symbol: coin,
            is_buy: side === "long",
            size: quantity,
            reduce_only: false,
          },
        ],
      });

      message.success(t("oneClickCopy.orderSuccess"));

      // 手动刷新 clearinghouse state，确保仓位/一键平仓及时更新
      if (userWalletAddress) {
        const data =
          await HyperliquidStateService.fetchClearinghouseState(
            userWalletAddress
          );
        if (data) {
          queryClient.setQueryData(
            clearinghouseQueryKeys.user(userWalletAddress),
            data
          );
          const activePositions = data.assetPositions.filter(pos => {
            const szi = parseFloat(pos.position?.szi || "0");
            return szi !== 0;
          });
          updatePositions(activePositions);
        } else {
          queryClient.invalidateQueries({
            queryKey: clearinghouseQueryKeys.user(userWalletAddress),
          });
        }
      }

      onSuccess?.();
      handleCancel();
    } catch (error) {
      console.error("Order failed:", error);
      message.error(t("oneClickCopy.orderFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setQuantity(null);
    setPercentage(0);
    onClose();
  };

  return (
    <Modal
      title={
        <div className="mb-2">
          <h2 className="text-text-primary m-0 text-xl font-semibold">
            {t("oneClickCopy.title")}
          </h2>
          <p className="text-text-secondary mt-1 text-sm">
            {t("oneClickCopy.subtitle")}
          </p>
        </div>
      }
      open={open}
      onCancel={handleCancel}
      onOk={handleSubmit}
      okText={t("oneClickCopy.confirm")}
      cancelText={t("oneClickCopy.cancel")}
      width={500}
      confirmLoading={loading}
      maskClosable={false}
      styles={{
        body: {
          paddingTop: 12,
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
      <div className="space-y-4">
        {/* 币种和方向信息 */}
        <div className="bg-bg-secondary rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-text-secondary text-sm">
              {t("oneClickCopy.tradingPair")}
            </span>
            <div className="flex items-center gap-2">
              <span
                className="rounded-sm px-2 py-0.5 text-xs font-medium text-white"
                style={{
                  backgroundColor: side === "long" ? "#0ecb81" : "#f6465d",
                }}
              >
                {side === "long" ? t("trading.long") : t("trading.short")}
              </span>
              <span className="text-text-primary text-lg font-semibold">
                {coin}
              </span>
            </div>
          </div>
          <div className="mt-3 flex justify-between text-sm">
            <span className="text-text-tertiary">
              {t("oneClickCopy.currentPrice")}
            </span>
            <span className="text-text-primary font-medium">
              $
              {currentPrice.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 6,
              })}
            </span>
          </div>
        </div>

        {/* 可用余额 */}
        <div className="flex items-center justify-between">
          <span className="text-text-secondary text-sm">
            {t("oneClickCopy.availableBalance")}
          </span>
          <span className="text-text-primary font-semibold">
            ${formatAmount(availableBalance, "en-US", 2)}
          </span>
        </div>

        {/* 杠杆 */}
        <div className="flex items-center justify-between">
          <span className="text-text-secondary text-sm">
            {t("trading.leverage")}
          </span>
          <span className="text-text-primary font-semibold">{leverage}x</span>
        </div>

        {/* 数量输入 */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-text-secondary text-sm">
              {t("oneClickCopy.quantity")}
            </span>
          </div>
          <InputNumber
            className="w-full!"
            size="large"
            min={0}
            max={maxQuantity}
            step={0.001}
            precision={4}
            value={quantity}
            onChange={handleQuantityChange}
            placeholder={t("oneClickCopy.enterQuantity")}
          />
        </div>

        {/* 百分比滑块 */}
        <div className="px-1">
          <Slider
            marks={marks}
            value={percentage}
            onChange={handlePercentageChange}
            tooltip={{ formatter: value => `${value}%` }}
            styles={{
              track: { backgroundColor: "#eab308" },
              tracks: { backgroundColor: "#eab308" },
            }}
          />
        </div>

        {/* 市价单说明 - 使用警告样式 */}
        <div className="rounded border border-yellow-500/30 bg-yellow-500/10 p-3">
          <div className="flex items-start gap-2">
            <span className="text-yellow-500">⚠️</span>
            <p className="m-0.5 text-xs text-yellow-500">
              {t("oneClickCopy.marketOrderNote")}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
