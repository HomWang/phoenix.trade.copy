import { useState, useEffect } from "react";
import { Modal, InputNumber, Button, App } from "antd";
import { useTranslation } from "react-i18next";
import { formatAmount, formatPrice } from "@/utils/format";

interface PositionData {
  coin: string;
  side: "long" | "short";
  size: number;
  entryPrice: number;
  markPrice: number;
}

interface TPSLModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (tpPrice: number | null, slPrice: number | null) => void;
  position: PositionData | null;
}

export default function TPSLModal({
  open,
  onCancel,
  onConfirm,
  position,
}: TPSLModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [tpPrice, setTpPrice] = useState<number | null>(null);
  const [tpPercent, setTpPercent] = useState<number | null>(null);
  const [slPrice, setSlPrice] = useState<number | null>(null);
  const [slPercent, setSlPercent] = useState<number | null>(null);

  // 重置表单
  useEffect(() => {
    if (open) {
      setTpPrice(null);
      setTpPercent(null);
      setSlPrice(null);
      setSlPercent(null);
    }
  }, [open]);

  // 从价格计算止盈百分比并更新
  const handleTpPriceChange = (value: number | null) => {
    setTpPrice(value);
    if (value && position) {
      const entryPrice = position.entryPrice;
      let percent: number;
      if (position.side === "long") {
        percent = ((value - entryPrice) / entryPrice) * 100;
      } else {
        percent = ((entryPrice - value) / entryPrice) * 100;
      }
      setTpPercent(Number(percent.toFixed(2)));
    } else {
      setTpPercent(null);
    }
  };

  // 从百分比计算止盈价格并更新
  const handleTpPercentChange = (value: number | null) => {
    setTpPercent(value);
    if (value !== null && position) {
      const entryPrice = position.entryPrice;
      let price: number;
      if (position.side === "long") {
        price = entryPrice * (1 + value / 100);
      } else {
        price = entryPrice * (1 - value / 100);
      }
      setTpPrice(Number(price.toFixed(2)));
    } else {
      setTpPrice(null);
    }
  };

  // 从价格计算止损百分比并更新
  const handleSlPriceChange = (value: number | null) => {
    setSlPrice(value);
    if (value && position) {
      const entryPrice = position.entryPrice;
      let percent: number;
      if (position.side === "long") {
        percent = ((value - entryPrice) / entryPrice) * 100;
      } else {
        percent = ((entryPrice - value) / entryPrice) * 100;
      }
      setSlPercent(Number(percent.toFixed(2)));
    } else {
      setSlPercent(null);
    }
  };

  // 从百分比计算止损价格并更新
  const handleSlPercentChange = (value: number | null) => {
    setSlPercent(value);
    if (value !== null && position) {
      const entryPrice = position.entryPrice;
      let price: number;
      if (position.side === "long") {
        price = entryPrice * (1 + value / 100);
      } else {
        price = entryPrice * (1 - value / 100);
      }
      setSlPrice(Number(price.toFixed(2)));
    } else {
      setSlPrice(null);
    }
  };

  // 计算止盈预期收益（USDC）
  const calculateTpProfitUSDC = () => {
    if (!position || !tpPrice) return null;

    if (position.side === "long") {
      // 做多：(止盈价 - 开仓价) * 仓位大小
      return (tpPrice - position.entryPrice) * position.size;
    } else {
      // 做空：(开仓价 - 止盈价) * 仓位大小
      return (position.entryPrice - tpPrice) * position.size;
    }
  };

  // 计算止损预期亏损（USDC）
  const calculateSlLossUSDC = () => {
    if (!position || !slPrice) return null;

    if (position.side === "long") {
      // 做多：(止损价 - 开仓价) * 仓位大小
      return (slPrice - position.entryPrice) * position.size;
    } else {
      // 做空：(开仓价 - 止损价) * 仓位大小
      return (position.entryPrice - slPrice) * position.size;
    }
  };

  // 验证价格
  const validatePrices = () => {
    if (!position) return false;

    if (!tpPrice && !slPrice) {
      message.warning(t("trading.pleaseEnterTPorSL"));
      return false;
    }

    // 验证止盈价格
    if (tpPrice) {
      if (position.side === "long" && tpPrice <= position.entryPrice) {
        message.warning(t("trading.tpPriceShouldBeHigherThanEntry"));
        return false;
      }
      if (position.side === "short" && tpPrice >= position.entryPrice) {
        message.warning(t("trading.tpPriceShouldBeLowerThanEntry"));
        return false;
      }
    }

    // 验证止损价格
    if (slPrice) {
      if (position.side === "long" && slPrice >= position.entryPrice) {
        message.warning(t("trading.slPriceShouldBeLowerThanEntry"));
        return false;
      }
      if (position.side === "short" && slPrice <= position.entryPrice) {
        message.warning(t("trading.slPriceShouldBeHigherThanEntry"));
        return false;
      }
    }

    return true;
  };

  const handleConfirm = () => {
    if (!validatePrices()) return;
    onConfirm(tpPrice, slPrice);
  };

  if (!position) return null;

  const tpProfitUSDC = calculateTpProfitUSDC();
  const slLossUSDC = calculateSlLossUSDC();

  return (
    <Modal
      title={t("trading.positionTPSL")}
      open={open}
      onCancel={onCancel}
      footer={null}
      width={480}
      centered
    >
      <div className="space-y-4">
        {/* 仓位信息 */}
        <div className="bg-bg-secondary mt-4 space-y-2 rounded-lg p-4">
          <div className="text-fs14 flex items-center justify-between">
            <span className="text-gray-400">{t("trading.coin")}</span>
            <span className="font-medium text-white">
              {position.coin}{" "}
              <span
                className={
                  position.side === "long" ? "text-green-500" : "text-red-500"
                }
              >
                {position.side === "long"
                  ? t("traderTabs.buy")
                  : t("traderTabs.sell")}
              </span>
            </span>
          </div>
          <div className="text-fs14 flex items-center justify-between">
            <span className="text-gray-400">{t("trading.positionSize")}</span>
            <span className="text-white">
              {formatAmount(position.size, "zh-Hans", 5)} {position.coin}
            </span>
          </div>
          <div className="text-fs14 flex items-center justify-between">
            <span className="text-gray-400">{t("trading.entryPrice")}</span>
            <span className="text-white">
              {formatPrice(position.entryPrice, "zh-Hans", 2)}
            </span>
          </div>
          <div className="text-fs14 flex items-center justify-between">
            <span className="text-gray-400">{t("trading.markPrice")}</span>
            <span className="text-white">
              {formatPrice(position.markPrice, "zh-Hans", 2)}
            </span>
          </div>
        </div>

        {/* 止盈设置 */}
        <div className="space-y-2">
          <div className="text-fs14 font-medium text-white">
            {t("trading.takeProfitPrice")}
          </div>
          <div className="flex gap-2">
            <InputNumber
              value={tpPrice}
              onChange={handleTpPriceChange}
              placeholder={t("trading.enterTakeProfitPrice")}
              controls={false}
              className="flex-1"
              size="large"
            />
            <InputNumber
              value={tpPercent}
              onChange={handleTpPercentChange}
              placeholder="%"
              controls={false}
              className="w-32"
              size="large"
              addonAfter="%"
            />
          </div>
          {tpProfitUSDC !== null && (
            <div className="text-fs12 text-gray-400">
              {t("trading.expectedProfit")}:
              <span
                className={`ml-1 font-medium ${
                  tpProfitUSDC >= 0 ? "text-green-500" : "text-red-500"
                }`}
              >
                {tpProfitUSDC >= 0 ? "+" : ""}
                {tpProfitUSDC.toFixed(2)} USDC
              </span>
            </div>
          )}
        </div>

        {/* 止损设置 */}
        <div className="space-y-2">
          <div className="text-fs14 font-medium text-white">
            {t("trading.stopLossPrice")}
          </div>
          <div className="flex gap-2">
            <InputNumber
              value={slPrice}
              onChange={handleSlPriceChange}
              placeholder={t("trading.enterStopLossPrice")}
              controls={false}
              className="flex-1"
              size="large"
            />
            <InputNumber
              value={slPercent}
              onChange={handleSlPercentChange}
              placeholder="%"
              controls={false}
              className="w-32"
              size="large"
              addonAfter="%"
            />
          </div>
          {slLossUSDC !== null && (
            <div className="text-fs12 text-gray-400">
              {t("trading.expectedLoss")}:
              <span
                className={`ml-1 font-medium ${
                  slLossUSDC >= 0 ? "text-green-500" : "text-red-500"
                }`}
              >
                {slLossUSDC >= 0 ? "+" : ""}
                {slLossUSDC.toFixed(2)} USDC
              </span>
            </div>
          )}
        </div>

        {/* 说明文字 */}
        <div className="rounded-lg border border-blue-500/20 bg-blue-500/10 p-3">
          <p className="text-fs12 leading-relaxed text-gray-400">
            {t("trading.tpslDescription")}
          </p>
        </div>

        {/* 确认按钮 */}
        <Button
          type="primary"
          size="large"
          block
          onClick={handleConfirm}
          className="mt-4"
        >
          {t("common.confirm")}
        </Button>
      </div>
    </Modal>
  );
}
