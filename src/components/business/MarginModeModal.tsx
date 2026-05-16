import { Modal, App, Button } from "antd";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircleFilled } from "@ant-design/icons";

interface MarginModeModalProps {
  open: boolean;
  onCancel: () => void;
  currentMode: "cross" | "isolated";
  onConfirm: (mode: "cross" | "isolated") => void;
}

export default function MarginModeModal({
  open,
  onCancel,
  currentMode,
  onConfirm,
}: MarginModeModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [selectedMode, setSelectedMode] = useState<"cross" | "isolated">(
    currentMode
  );

  // 当弹窗打开时，重置选择为当前模式
  useEffect(() => {
    if (open) {
      setSelectedMode(currentMode);
    }
  }, [open, currentMode]);

  const handleConfirm = () => {
    onConfirm(selectedMode);
    onCancel();
  };

  return (
    <Modal
      title={t("trading.selectMarginMode")}
      open={open}
      onCancel={onCancel}
      footer={null}
      width={480}
      centered
    >
      <div className="flex flex-col gap-3">
        {/* 全仓模式 */}
        <div
          onClick={() => setSelectedMode("cross")}
          className={`mt-4 cursor-pointer rounded-lg border p-3 transition-all ${
            selectedMode === "cross"
              ? "border-primary bg-primary/10"
              : "border-border hover:border-primary/50"
          }`}
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center">
                {selectedMode === "cross" && (
                  <CheckCircleFilled className="text-primary text-base" />
                )}
              </div>
              <div className="text-sm font-medium text-white">
                {t("trading.cross")}
              </div>
            </div>
            <div className="text-xs text-gray-400">
              {t("trading.crossModeDesc")}
            </div>
          </div>
        </div>

        {/* 逐仓模式 */}
        <div
          onClick={() => setSelectedMode("isolated")}
          className={`cursor-pointer rounded-lg border p-3 transition-all ${
            selectedMode === "isolated"
              ? "border-primary bg-primary/10"
              : "border-border hover:border-primary/50"
          }`}
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center">
                {selectedMode === "isolated" && (
                  <CheckCircleFilled className="text-primary text-base" />
                )}
              </div>
              <div className="text-sm font-medium text-white">
                {t("trading.isolated")}
              </div>
            </div>
            <div className="text-xs text-gray-400">
              {t("trading.isolatedModeDesc")}
            </div>
          </div>
        </div>

        {/* 按钮区域 */}
        <Button
          type="primary"
          onClick={handleConfirm}
          className="mt-6 w-full"
          disabled={selectedMode === currentMode}
          size="large"
        >
          {t("common.confirm")}
        </Button>
      </div>
    </Modal>
  );
}
