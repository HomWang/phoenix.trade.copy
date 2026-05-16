import { Modal, Input, Button, App, Alert, Form } from "antd";
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  useAccount,
  useWriteContract,
  useReadContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { arbitrum } from "wagmi/chains";
import { parseUnits, formatUnits } from "viem";
import {
  ARB_USDC_ADDRESS,
  HYPERLIQUID_DEPOSIT_ADDRESS,
  ERC20_ABI,
  USDC_DECIMALS,
} from "@/config/contracts";
import { formatAmount } from "@/utils/format";
import { isMobileDevice } from "@/utils";
import { useNetworkCheck } from "@/hooks/useNetworkCheck";

interface DepositModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess?: () => void;
}

export default function DepositModal({
  open,
  onCancel,
  onSuccess,
}: DepositModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { address, chainId } = useAccount();
  const [form] = Form.useForm();
  const [isProcessing, setIsProcessing] = useState(false);
  const { ensureArbitrumNetwork } = useNetworkCheck();
  const hasHandledSuccessRef = useRef(false);
  const [isMobile, setIsMobile] = useState(isMobileDevice());

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 读取 USDC 余额
  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: ARB_USDC_ADDRESS,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
  });

  // 写入合约（转账）
  const {
    data: hash,
    writeContract,
    isPending,
    error: writeError,
  } = useWriteContract();

  // 等待交易确认
  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({
      hash,
    });

  // 弹窗关闭时重置状态
  useEffect(() => {
    if (!open) {
      hasHandledSuccessRef.current = false;
      setIsProcessing(false);
    }
  }, [open]);

  // 监听签名状态变化，当用户取消签名时重置处理状态
  useEffect(() => {
    if (writeError) {
      // 用户取消签名或其他错误
      if (
        writeError.message?.includes("User rejected") ||
        writeError.message?.includes("User denied")
      ) {
        message.warning(t("wallet.signatureRejected"));
      }
      setIsProcessing(false);
    }
  }, [writeError, message, t]);

  // 监听交易确认
  useEffect(() => {
    if (isConfirmed && hash && !hasHandledSuccessRef.current) {
      hasHandledSuccessRef.current = true;
      message.success(t("deposit.depositSuccess"));
      setIsProcessing(false);
      form.resetFields();
      refetchBalance();
      onSuccess?.();
      onCancel();
    }
  }, [isConfirmed, hash]);

  // 处理充值
  const handleDeposit = async (values: { amount: string }) => {
    if (!address) {
      message.error(t("wallet.pleaseConnect"));
      return;
    }

    // 检查是否在 Arbitrum 网络，如果不在则切换
    const isOnCorrectNetwork = await ensureArbitrumNetwork();
    if (!isOnCorrectNetwork) {
      return;
    }

    // 验证金额
    const amount = parseFloat(values.amount);
    if (amount < 5) {
      message.error(t("deposit.minimumAmount"));
      return;
    }

    try {
      setIsProcessing(true);

      // 将数量转换为 wei（6位小数）
      const amountInWei = parseUnits(values.amount, USDC_DECIMALS);

      // 调用 transfer 方法
      writeContract(
        {
          address: ARB_USDC_ADDRESS,
          abi: ERC20_ABI,
          functionName: "transfer",
          args: [HYPERLIQUID_DEPOSIT_ADDRESS, amountInWei],
        },
        {
          onError: (error: any) => {
            console.error("Write contract error:", error);
            setIsProcessing(false);
          },
        }
      );
    } catch (error: any) {
      console.error("Deposit error:", error);
      message.error(error?.message || t("deposit.depositFailed"));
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
    if (balance) {
      const maxAmount = formatUnits(balance as bigint, USDC_DECIMALS);
      form.setFieldValue("amount", maxAmount);
    }
  };

  const usdcBalance = balance
    ? formatUnits(balance as bigint, USDC_DECIMALS)
    : "0";

  return (
    <Modal
      title={
        <div className="flex items-center gap-3">
          <span
            className={`font-semibold ${isMobile ? "text-base" : "text-lg"}`}
          >
            {t("deposit.depositTitle")}
          </span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText={
        isConfirming
          ? t("deposit.confirming")
          : isPending
            ? t("deposit.signing")
            : t("deposit.confirmDeposit")
      }
      cancelText={t("common.cancel")}
      confirmLoading={isProcessing || isPending || isConfirming}
      centered
      width={520}
      className="overflow-hidden rounded-2xl"
      styles={{
        body: {
          paddingTop: 8,
        },
      }}
      okButtonProps={{
        style: {
          background: "#e8b36f",
          borderColor: "#e8b36f",
          color: "#181a20",
        },
        disabled: isProcessing || isPending || isConfirming,
      }}
      cancelButtonProps={{
        disabled: isProcessing || isPending || isConfirming,
      }}
    >
      <div className="space-y-4">
        {/* 余额卡片 */}
        <div className="border-btn-default rounded-lg border bg-gradient-to-br from-[#1e2329] to-[#252930] px-3 py-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-400">
                {t("deposit.availableBalance")}
              </div>
            </div>
            <div
              className={`font-bold text-white ${isMobile ? "text-xl" : "text-2xl"}`}
            >
              {formatAmount(parseFloat(usdcBalance), "en-US", 2)}
            </div>
          </div>
        </div>

        {/* 网络提示 */}
        {chainId !== arbitrum.id && (
          <Alert
            key="network-warning"
            message={t("deposit.wrongNetwork")}
            description={t("deposit.pleaseSwitch")}
            type="warning"
            showIcon
            className="rounded-lg !border-[#f0b90b] !bg-[#2b2817] px-3! py-2!"
          />
        )}

        {/* 充值说明 */}
        <Alert
          message={t("deposit.depositNote")}
          description={
            <div className="space-y-1 text-xs">
              <div>• {t("deposit.networkArbitrum")}</div>
              <div>• {t("deposit.onlyUSDC")}</div>
              <div>• {t("deposit.minimumAmount")}</div>
              <div>• {t("deposit.confirmTime")}</div>
            </div>
          }
          type="warning"
          showIcon
          className="!border-btn-default rounded-lg !bg-[#1e2329]"
        />

        <Form form={form} onFinish={handleDeposit} layout="vertical">
          {/* 充值金额 */}
          <Form.Item
            name="amount"
            label={
              <span
                className={`font-medium text-gray-300 ${isMobile ? "text-xs" : "text-sm"}`}
              >
                {t("deposit.depositAmount")}
              </span>
            }
            rules={[
              { required: true, message: t("deposit.enterAmount") },
              {
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  const amount = parseFloat(value);
                  const maxAmount = balance
                    ? parseFloat(formatUnits(balance as bigint, USDC_DECIMALS))
                    : 0;

                  if (amount < 5) {
                    return Promise.reject(
                      new Error(t("deposit.minimumAmount"))
                    );
                  }
                  if (amount > maxAmount) {
                    return Promise.reject(
                      new Error(t("deposit.insufficientBalance"))
                    );
                  }
                  if (amount > 0) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error(t("deposit.invalidAmount")));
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
                  {t("deposit.max")}
                </Button>
              }
              className={`!border-btn-default rounded-lg !bg-[#1e2329] transition-all hover:!border-[#d4a050] focus:!border-[#d4a050] ${isMobile ? "!h-10" : "!h-12"}`}
              styles={{
                input: {
                  color: "#fff",
                  fontSize: isMobile ? "12px" : "14px",
                },
              }}
            />
          </Form.Item>

          {/* 快捷金额 */}
          <div className="grid grid-cols-4 gap-2">
            {quickAmounts.map(value => (
              <Button
                key={value}
                onClick={() => handleQuickAmount(value)}
                className={`!border-btn-default rounded-lg !bg-[#1e2329] !text-gray-300 transition-all hover:!border-[#d4a050] hover:!text-[#d4a050] ${isMobile ? "!h-8 !text-xs" : "!h-9"}`}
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
