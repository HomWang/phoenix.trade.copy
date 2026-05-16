import { useState, useEffect, useRef } from "react";
import { Modal, Slider, Button, InputNumber } from "antd";
import { MinusOutlined, PlusOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

interface LeverageModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (leverage: number) => void;
  currentLeverage: number;
  maxLeverage?: number; // 最大杠杆倍数
  maxPositionSize?: number; // 最大持仓大小
}

export default function LeverageModal({
  open,
  onCancel,
  onConfirm,
  currentLeverage,
  maxLeverage = 125,
  maxPositionSize = 20000000,
}: LeverageModalProps) {
  const { t } = useTranslation();
  const [leverage, setLeverage] = useState(currentLeverage);
  const inputRef = useRef<any>(null);

  useEffect(() => {
    if (open) {
      setLeverage(currentLeverage);
    }
  }, [open, currentLeverage]);

  const handleDecrease = () => {
    setLeverage(prev => Math.max(1, prev - 1));
  };

  const handleIncrease = () => {
    setLeverage(prev => Math.min(125, prev + 1));
  };

  const handleSliderChange = (value: number) => {
    setLeverage(value);
  };

  const handleInputChange = (value: number | null, maxLeverage: number) => {
    // 如果为空，设置为 1 并将光标移到末尾
    if (value === null || value === undefined || isNaN(value)) {
      setLeverage(1);
      return;
    }

    // 只允许正整数，实时限制在 1-maxLeverage 之间
    const numValue = Math.floor(Math.abs(value));

    // 输入超过 maxLeverage，直接设置为 maxLeverage
    if (numValue > maxLeverage) {
      setLeverage(maxLeverage);
    } else if (numValue >= 1) {
      setLeverage(numValue);
    }
    // 如果 numValue < 1 (包括 0)，不做处理，等失焦时设置为 1
  };

  // 失焦时，如果值为空则设置为 1
  const handleInputBlur = () => {
    if (!leverage || leverage < 1) {
      setLeverage(1);
    }
  };

  const handleConfirm = () => {
    onConfirm(leverage);
    onCancel();
  };

  const marks = {
    1: "1x",
    [Math.floor(maxLeverage * 0.2)]: `${Math.floor(maxLeverage * 0.2)}x`,
    [Math.floor(maxLeverage * 0.4)]: `${Math.floor(maxLeverage * 0.4)}x`,
    [Math.floor(maxLeverage * 0.6)]: `${Math.floor(maxLeverage * 0.6)}x`,
    [Math.floor(maxLeverage * 0.8)]: `${Math.floor(maxLeverage * 0.8)}x`,
    [maxLeverage]: `${maxLeverage}x`,
  };

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      footer={null}
      width={480}
      centered
      title={
        <div className="text-fs18 font-semibold text-white">
          {t("trading.adjustLeverage")}
        </div>
      }
      className="leverage-modal"
    >
      <div className="flex flex-col py-4">
        {/* 杠杆标题 */}
        <div className="text-fs14 text-gray-300">{t("trading.leverage")}</div>

        {/* 杠杆控制器 */}
        <div className="bg-bg-tertiary mt-2 flex items-center justify-between rounded-lg px-2">
          <Button
            type="text"
            icon={<MinusOutlined />}
            onClick={handleDecrease}
            disabled={leverage <= 1}
            className="text-gray-400 hover:text-white!"
          />
          <InputNumber
            ref={inputRef}
            value={leverage}
            onChange={value => handleInputChange(value, maxLeverage)}
            onBlur={handleInputBlur}
            min={1}
            max={maxLeverage}
            precision={0}
            controls={false}
            keyboard
            parser={value => {
              // 只保留数字
              const parsed = value?.replace(/[^\d]/g, "") || "";
              // 如果为空，返回 undefined 而不是 0
              if (!parsed) return undefined as any;
              return parseInt(parsed, 10);
            }}
            formatter={value => `${value || ""}`}
            className="leverage-input text-xs"
            suffix="x"
            style={{
              textAlign: "center",
            }}
          />
          <Button
            type="text"
            icon={<PlusOutlined />}
            onClick={handleIncrease}
            disabled={leverage >= maxLeverage}
            className="text-gray-400 hover:text-white!"
          />
        </div>

        {/* 滑块 */}
        <div className="mt-4 px-2">
          <Slider
            min={1}
            max={maxLeverage}
            value={leverage}
            onChange={handleSliderChange}
            marks={marks}
            tooltip={{ formatter: value => `${value}x` }}
            styles={{
              track: { backgroundColor: "#eab308" },
              tracks: { backgroundColor: "#eab308" },
              rail: { backgroundColor: "#2b3139" },
            }}
          />
        </div>

        {/* 提示信息 */}
        <div className="mt-6 flex flex-col gap-3">
          <div className="text-fs12 text-gray-400">
            *{" "}
            {t("trading.maxPositionHint", {
              leverage,
              maxSize: maxPositionSize.toLocaleString(),
            })}
          </div>
          <div className="text-fs12 text-gray-400">
            {t("trading.leverageAdjustHint")}
          </div>
          {leverage > 10 && (
            <div className="text-fs12 text-red-500">
              * {t("trading.highLeverageWarning", { leverage: 10 })}
            </div>
          )}
        </div>

        <Button
          type="primary"
          size="large"
          onClick={handleConfirm}
          className="mt-6! w-full border-none bg-yellow-500! text-black hover:bg-yellow-600!"
        >
          {t("common.confirm")}
        </Button>
      </div>
    </Modal>
  );
}
