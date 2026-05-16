import { Modal, Button, App } from "antd";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "@tanstack/react-query";
import { useSignTypedData } from "wagmi";
import { useAtomValue } from "jotai";
import { userWalletAddressAtom } from "@/stores";
import { CheckCircleFilled } from "@ant-design/icons";

interface UnifiedAccountModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess?: (mode: "classic" | "portfolio") => void;
  currentMode?: "classic" | "portfolio";
}

export default function UnifiedAccountModal({
  open,
  onCancel,
  onSuccess,
  currentMode = "classic",
}: UnifiedAccountModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedMode, setSelectedMode] = useState<"classic" | "portfolio">(
    currentMode
  );
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const { signTypedDataAsync } = useSignTypedData();
  // 创建启用统一账户 mutation
  const enableUnifiedAccountMutation = useMutation({
    mutationFn: async (data: {
      action: any;
      signature: { r: string; s: string; v: number };
      vaultAddress: null;
    }) => {
      const response = await fetch("https://api.hyperliquid.xyz/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (result.status !== "ok") {
        throw new Error(result.response || "Enable failed");
      }

      return result;
    },
  });
  // 当弹窗打开时，重置选择
  useEffect(() => {
    if (open) {
      setSelectedMode(currentMode);
    }
  }, [open, currentMode]);

  // 启用账户统一模式
  const handleEnable = async () => {
    if (!userWalletAddress) {
      message.error(t("wallet.pleaseConnect"));
      return;
    }

    try {
      setIsProcessing(true);

      // 构造 EIP-712 签名数据
      const timestamp = Date.now();
      const domain = {
        name: "HyperliquidSignTransaction",
        version: "1",
        chainId: 42161,
        verifyingContract:
          "0x0000000000000000000000000000000000000000" as `0x${string}`,
      };

      const types = {
        "HyperliquidTransaction:UserDexAbstraction": [
          { name: "hyperliquidChain", type: "string" },
          { name: "enable", type: "bool" },
          { name: "nonce", type: "uint64" },
        ],
      };

      const value = {
        hyperliquidChain: "Mainnet",
        enable: true,
        nonce: timestamp,
      };

      // 请求用户签名
      const signature = await signTypedDataAsync({
        domain,
        types,
        primaryType: "HyperliquidTransaction:UserDexAbstraction",
        message: value,
      });

      // 调用启用统一账户 mutation
      await enableUnifiedAccountMutation.mutateAsync({
        action: {
          type: "userDexAbstraction",
          hyperliquidChain: "Mainnet",
          enable: true,
          nonce: timestamp,
        },
        signature: {
          r: signature.slice(0, 66),
          s: "0x" + signature.slice(66, 130),
          v: parseInt(signature.slice(130, 132), 16),
        },
        vaultAddress: null,
      });

      message.success(t("trading.unifiedAccountEnabled"));
      onSuccess?.(selectedMode);
      onCancel();
    } catch (error: any) {
      console.error("Enable unified account error:", error);
      if (
        error?.message?.includes("User rejected") ||
        error?.code === "ACTION_REJECTED"
      ) {
        message.warning(t("wallet.signatureRejected"));
      } else {
        message.error(t("trading.unifiedAccountFailed"));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Modal
      title={t("trading.unifiedAccount")}
      open={open}
      onCancel={onCancel}
      footer={null}
      width={520}
      centered
    >
      <div className="mt-6 flex flex-col gap-3">
        {/* 经典模式 */}
        <div
          onClick={() => setSelectedMode("classic")}
          className={`cursor-pointer rounded-lg border p-3 transition-all ${
            selectedMode === "classic"
              ? "border-primary bg-primary/10"
              : "border-border hover:border-primary/50"
          }`}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center">
                {selectedMode === "classic" && (
                  <CheckCircleFilled className="text-primary text-base" />
                )}
              </div>
              <div className="text-sm font-medium text-white">
                {t("trading.classicMode")}
              </div>
            </div>
            <div className="text-xs text-gray-400">
              {t("trading.classicModeDesc")}
            </div>
          </div>
        </div>

        {/* 投资组合保证金模式 */}
        <div
          onClick={() => setSelectedMode("portfolio")}
          className={`cursor-pointer rounded-lg border p-3 transition-all ${
            selectedMode === "portfolio"
              ? "border-primary bg-primary/10"
              : "border-border hover:border-primary/50"
          }`}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center">
                {selectedMode === "portfolio" && (
                  <CheckCircleFilled className="text-primary text-base" />
                )}
              </div>
              <div className="text-sm font-medium text-white">
                {t("trading.portfolioMarginMode")}
              </div>
            </div>
            <div className="text-xs text-gray-400">
              {t("trading.portfolioMarginModeDesc")}
            </div>
          </div>
        </div>

        {/* 按钮区域 */}
        <div className="mt-2 flex gap-2">
          <Button onClick={onCancel} className="flex-1" size="large">
            {t("common.cancel")}
          </Button>
          <Button
            type="primary"
            onClick={handleEnable}
            loading={isProcessing}
            className="flex-1"
            disabled={selectedMode === currentMode}
            size="large"
          >
            {t("trading.enableUnifiedAccount")}
          </Button>
        </div>

        {/* 提示文案 */}
        <div className="text-xs font-medium text-red-500">
          {t("trading.portfolioMarginRequirement")}
        </div>
      </div>
    </Modal>
  );
}
