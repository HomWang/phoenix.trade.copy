import { Modal, Input, Button, App, Alert, Form } from "antd";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "@tanstack/react-query";
import { isAddress } from "viem";
import { useHyperliquidBalance } from "@/hooks/useHyperliquidBalance";
import { useSignTypedData, useAccount } from "wagmi";
import { arbitrum } from "wagmi/chains";
import { useAtomValue } from "jotai";
import { userWalletAddressAtom } from "@/stores";
import { isMobileDevice } from "@/utils";
import { useNetworkCheck } from "@/hooks/useNetworkCheck";

interface WithdrawModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess?: () => void;
}

export default function WithdrawModal({
  open,
  onCancel,
  onSuccess,
}: WithdrawModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [isProcessing, setIsProcessing] = useState(false);
  const { balance, loading, refetch: refetchBalance } = useHyperliquidBalance();
  const { ensureArbitrumNetwork } = useNetworkCheck();
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const { signTypedDataAsync } = useSignTypedData();
  const { chainId } = useAccount();
  const [isMobile, setIsMobile] = useState(isMobileDevice());

  // 创建提币 mutation
  const withdrawalMutation = useMutation({
    mutationFn: async (data: {
      action: any;
      nonce: number;
      signature: { r: string; s: string; v: number };
    }) => {
      const response = await fetch("https://api.hyperliquid.xyz/exchange", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (result.status !== "ok") {
        throw new Error(result.response?.data?.error || "Withdrawal failed");
      }

      return result;
    },
  });

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 监听表单 amount 字段的值
  const amount = Form.useWatch("amount", form);

  // 可用余额
  const availableBalance = balance?.withdrawable || 0;

  // 当弹窗打开时，自动填充用户钱包地址并刷新余额
  useEffect(() => {
    if (open && userWalletAddress) {
      form.setFieldsValue({
        address: userWalletAddress,
      });
      // 刷新可用余额
      refetchBalance();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userWalletAddress, form]);

  // 处理提币
  const handleWithdraw = async (values: {
    amount: string;
    address: string;
  }) => {
    if (!userWalletAddress) {
      message.error(t("wallet.pleaseConnect"));
      return;
    }

    // 检查是否在 Arbitrum 网络，如果不在则切换
    const isOnCorrectNetwork = await ensureArbitrumNetwork();
    if (!isOnCorrectNetwork) {
      return;
    }

    try {
      setIsProcessing(true);

      // 验证地址
      if (!isAddress(values.address)) {
        message.error(t("withdraw.invalidAddress"));
        setIsProcessing(false);
        return;
      }

      // 验证金额
      const amount = parseFloat(values.amount);
      if (amount < 1) {
        message.error(t("withdraw.minimumAmount"));
        setIsProcessing(false);
        return;
      }
      if (amount > availableBalance) {
        message.error(t("withdraw.insufficientBalance"));
        setIsProcessing(false);
        return;
      }

      // 构建 Hyperliquid withdraw3 action
      const timestamp = Date.now();
      const action = {
        type: "withdraw3",
        hyperliquidChain: "Mainnet",
        signatureChainId: "0xa4b1", // Arbitrum
        amount: values.amount,
        time: timestamp,
        destination: values.address,
      };

      // EIP-712 签名
      const domain = {
        name: "HyperliquidSignTransaction",
        version: "1",
        chainId: 42161, // Arbitrum
        verifyingContract:
          "0x0000000000000000000000000000000000000000" as `0x${string}`,
      };

      const types = {
        "HyperliquidTransaction:Withdraw": [
          { name: "hyperliquidChain", type: "string" },
          { name: "destination", type: "string" },
          { name: "amount", type: "string" },
          { name: "time", type: "uint64" },
        ],
      };

      const value = {
        hyperliquidChain: action.hyperliquidChain,
        destination: action.destination,
        amount: action.amount,
        time: BigInt(action.time),
      };

      const signature = await signTypedDataAsync({
        domain,
        types,
        primaryType: "HyperliquidTransaction:Withdraw",
        message: value,
      });

      // 解析签名
      const r = signature.slice(0, 66);
      const s = "0x" + signature.slice(66, 130);
      const v = parseInt(signature.slice(130, 132), 16);

      // 调用提币 mutation
      await withdrawalMutation.mutateAsync({
        action,
        nonce: timestamp,
        signature: { r, s, v },
      });

      message.success(t("withdraw.withdrawSuccess"));
      form.resetFields();
      // 刷新余额
      setTimeout(() => {
        refetchBalance();
      }, 2000);
      onSuccess?.();
      onCancel();
    } catch (error: any) {
      console.error("❌ Withdraw error:", error);

      // 处理用户拒绝签名
      if (
        error?.message?.includes("User rejected") ||
        error?.code === "ACTION_REJECTED"
      ) {
        message.warning(t("wallet.signatureRejected"));
      } else {
        message.error(error?.message || t("withdraw.withdrawFailed"));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // 快捷金额选择
  const quickAmounts = [10, 50, 100, 500];

  const handleQuickAmount = (value: number) => {
    form.setFieldValue("amount", value.toString());
  };

  // 最大金额
  const handleMax = () => {
    form.setFieldValue("amount", availableBalance.toString());
  };

  return (
    <Modal
      title={
        <div className="flex items-center gap-3">
          <span
            className={`font-semibold ${isMobile ? "text-base" : "text-lg"}`}
          >
            {t("withdraw.withdrawTitle")}
          </span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText={t("withdraw.confirmWithdraw")}
      cancelText={t("common.cancel")}
      confirmLoading={isProcessing}
      okButtonProps={{
        disabled: !amount || availableBalance <= 0 || isProcessing,
        style: {
          background: "#e8b36f",
          borderColor: "#e8b36f",
          color: "#181a20",
        },
      }}
      cancelButtonProps={{
        disabled: isProcessing,
      }}
      centered
      width={520}
      className="overflow-hidden rounded-2xl"
      styles={{
        body: {
          paddingTop: 8,
        },
      }}
    >
      <div className="space-y-4">
        {/* 余额卡片 */}
        <div className="border-btn-default rounded-lg border bg-gradient-to-br from-[#1e2329] to-[#252930] px-3 py-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-400">
                {t("withdraw.availableBalance")}
              </div>
            </div>
            <div
              className={`font-bold text-white ${isMobile ? "text-sm" : "text-xl"}`}
            >
              {loading ? "..." : availableBalance.toFixed(2)}
            </div>
          </div>
        </div>

        {/* 网络提示 */}
        {chainId !== arbitrum.id && (
          <Alert
            key="network-warning"
            message={t("withdraw.wrongNetwork")}
            description={t("withdraw.pleaseSwitch")}
            type="warning"
            showIcon
            className="rounded-lg !border-[#f0b90b] !bg-[#2b2817]"
          />
        )}

        {/* 提示信息 */}
        <Alert
          message={t("withdraw.withdrawNote")}
          description={
            <div className="space-y-1 text-xs">
              <div>• {t("withdraw.networkArbitrum")}</div>
              <div>• {t("withdraw.minimumAmount")}</div>
              <div>• {t("withdraw.withdrawFee")}</div>
              <div>• {t("withdraw.withdrawTime")}</div>
            </div>
          }
          type="warning"
          showIcon
          className="!border-btn-default rounded-lg !bg-[#1e2329] px-3! py-2!"
        />

        <Form form={form} onFinish={handleWithdraw} layout="vertical">
          {/* 提币地址（隐藏） */}
          <Form.Item
            name="address"
            hidden
            rules={[
              { required: true, message: t("withdraw.enterAddress") },
              {
                validator: (_, value) => {
                  if (!value || isAddress(value)) {
                    return Promise.resolve();
                  }
                  return Promise.reject(
                    new Error(t("withdraw.invalidAddress"))
                  );
                },
              },
            ]}
          >
            <Input type="hidden" />
          </Form.Item>

          {/* 提币金额 */}
          <Form.Item
            name="amount"
            label={
              <span
                className={`font-medium text-gray-300 ${isMobile ? "text-xs" : "text-sm"}`}
              >
                {t("withdraw.withdrawAmount")}
              </span>
            }
            rules={[
              { required: true, message: t("withdraw.enterAmount") },
              {
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  const amount = parseFloat(value);

                  if (amount < 1) {
                    return Promise.reject(
                      new Error(t("withdraw.minimumAmount"))
                    );
                  }
                  if (amount > availableBalance) {
                    return Promise.reject(
                      new Error(t("withdraw.insufficientBalance"))
                    );
                  }
                  if (amount > 0) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error(t("withdraw.invalidAmount")));
                },
              },
            ]}
            className="my-4!"
          >
            <Input
              size={isMobile ? "middle" : "large"}
              placeholder="0.00"
              type="number"
              suffix={
                <Button
                  type="text"
                  size="small"
                  onClick={handleMax}
                  className="!h-auto !p-0 !text-[#d4a050] hover:!text-[#e8b36f]"
                >
                  {t("withdraw.max")}
                </Button>
              }
              className={`!border-btn-default rounded-lg !bg-[#1e2329] transition-all hover:!border-[#d4a050] focus:!border-[#d4a050]`}
              styles={{
                input: {
                  color: "#fff",
                  fontSize: isMobile ? "12px" : "14px",
                },
              }}
            />
          </Form.Item>

          {/* 快捷金额 */}
          <div className="mb-6 grid grid-cols-4 gap-2">
            {quickAmounts.map(value => (
              <Button
                key={value}
                size="small"
                onClick={() => handleQuickAmount(value)}
                disabled={value > availableBalance}
                className={`!border-btn-default rounded-lg !bg-[#1e2329] !text-gray-300 transition-all hover:!border-[#d4a050] hover:!text-[#d4a050] disabled:!opacity-50`}
              >
                {value}
              </Button>
            ))}
          </div>
        </Form>
      </div>
    </Modal>
  );
}
