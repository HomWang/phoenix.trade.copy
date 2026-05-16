import { useState, useEffect, useRef } from "react";
import {
  Modal,
  Button,
  Steps,
  Typography,
  Space,
  Card,
  Alert,
  App,
} from "antd";
import { useTranslation } from "react-i18next";
import { useAccount, useSignTypedData } from "wagmi";
import { useGetAgentWallet, useImportApi } from "@/services/api";
import { CopyOutlined } from "@ant-design/icons";
import { BUILDER_FEE_TOKEN_ADDRESS } from "@/config/hyperliquid";
import { useSetAtom } from "jotai";
import { agentWalletReadyAtom } from "@/stores";
import {
  HyperliquidStateService,
  useClearinghouseState,
} from "@/services/hyperliquidState";
import { useAgentWalletList } from "@/hooks/useAgentWalletList";
import { useReferral } from "@/services/hyperliquid";

const { Text } = Typography;
const { Step } = Steps;

interface AgentWalletModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function AgentWalletModal({
  open,
  onCancel,
  onSuccess,
}: AgentWalletModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { address: userAddress } = useAccount();
  const { signTypedDataAsync } = useSignTypedData();
  const setAgentWalletReady = useSetAtom(agentWalletReadyAtom);
  const previousUserAddressRef = useRef<string | undefined>();

  // 使用 React Query 获取 Agent 钱包列表
  const { data: agentWalletList, refetch: refetchAgentWalletList } =
    useAgentWalletList(open && !!userAddress, userAddress);

  // 使用 React Query 获取邀请码信息（只在需要时启用）
  const { data: referralData, refetch: refetchReferral } = useReferral(
    userAddress || null,
    false // 默认不启用，需要时手动 refetch
  );

  // 监听钱包地址变化，清除 Agent 授权状态
  useEffect(() => {
    if (
      previousUserAddressRef.current &&
      userAddress &&
      previousUserAddressRef.current !== userAddress
    ) {
      // 清除 Agent 授权相关的状态
      localStorage.removeItem("hyperliquid_agent_approved");
      localStorage.removeItem("hyperliquid_agent_address");
      setAgentWalletReady(false);
    }
    previousUserAddressRef.current = userAddress;
  }, [userAddress, setAgentWalletReady]);

  // 使用统一的 clearinghouse state 服务
  const { data: clearinghouseData, refetch: refetchClearinghouseState } =
    useClearinghouseState(userAddress || null);

  // 检查 Hyperliquid 上的 Agent 授权状态（使用缓存数据）
  const checkHyperliquidAgentStatus = async (agentAddress: string) => {
    if (!userAddress) return false;

    try {
      // 优先使用已缓存的数据
      let data = clearinghouseData;

      // 如果没有缓存数据，则强制刷新
      if (!data) {
        data = await HyperliquidStateService.getClearinghouseState(
          userAddress,
          true
        );
      }

      return HyperliquidStateService.checkAgentAuthorization(
        data,
        agentAddress
      );
    } catch (error) {
      console.error("检查 Agent 授权状态失败:", error);
      return false;
    }
  };

  // 检查用户是否设置过邀请码
  const checkReferralCode = async () => {
    if (!userAddress) return false;

    try {
      // 使用 react-query 获取邀请码信息
      const data = await refetchReferral();

      if (!data.data) {
        return false;
      }

      // referredBy 为 null 表示用户没有使用过邀请码
      // referrerState 是用户作为推荐人的信息，与是否被邀请无关
      return data.data?.referredBy !== null && !!data.data?.referredBy?.code;
    } catch (error) {
      console.error("检查邀请码失败:", error);
      return false;
    }
  };

  // 设置邀请码（使用 L1 Action 签名方式）
  const setReferralCode = async (code: string = "BESTRADE") => {
    if (!userAddress) {
      message.error(t("trading.missingRequiredInfo"));
      return false;
    }

    try {
      const timestamp = Date.now();

      // 构建 setReferrer action
      const action = {
        type: "setReferrer",
        code: code,
      };

      // 根据 Hyperliquid Python SDK 的实现，L1 Action 需要：
      // 1. 计算 action_hash = keccak(msgpack(action) + nonce_bytes + vault_bytes)
      // 2. 构建 phantom_agent = {source: "a", connectionId: action_hash}
      // 3. 签名 phantom_agent 使用 EIP-712

      const { keccak256, concat, zeroPadValue, toBeHex } = await import(
        "ethers"
      );
      const { encode } = await import("@msgpack/msgpack");

      // 使用 msgpack 编码 action（与 Python SDK 一致）
      const actionBytes = encode(action);

      // 编码 nonce (8 bytes, big endian)
      const nonceBytes = zeroPadValue(toBeHex(timestamp), 8);

      // vault_address = null，所以添加一个 0x00 字节
      const vaultByte = new Uint8Array([0]);

      // 计算 hash
      const combinedBytes = concat([actionBytes, nonceBytes, vaultByte]);
      const hash = keccak256(combinedBytes);

      // 构建 phantom agent
      const phantomAgent = {
        source: "a", // mainnet
        connectionId: hash,
      };

      // 使用 EIP-712 签名 phantom agent
      const domain = {
        name: "Exchange",
        version: "1",
        chainId: 1337,
        verifyingContract:
          "0x0000000000000000000000000000000000000000" as `0x${string}`,
      };

      const types = {
        Agent: [
          { name: "source", type: "string" },
          { name: "connectionId", type: "bytes32" },
        ],
      };

      // 用户签名
      const signature = await signTypedDataAsync({
        domain,
        types,
        primaryType: "Agent",
        message: phantomAgent,
      });

      // 解析签名为 r, s, v 格式
      const r = signature.slice(0, 66);
      const s = "0x" + signature.slice(66, 130);
      const v = parseInt(signature.slice(130, 132), 16);

      // 调用Hyperliquid API
      const response = await fetch("https://api.hyperliquid.xyz/exchange", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          nonce: timestamp,
          signature: { r, s, v },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API Error ${response.status}: ${errorText}`);
      }

      const result = await response.json();

      if (result.status === "ok") {
        message.success(t("trading.referralCodeSet"));
        return true;
      } else {
        const errorMsg =
          result.response || result.error || "Set referral code failed";
        // 检查是否是账户不存在的错误（用户还没在 Hyperliquid 上存款）
        if (errorMsg.includes("does not exist")) {
          return true; // 静默处理，不阻塞流程
        }
        throw new Error(errorMsg);
      }
    } catch (error: any) {
      // 如果用户账户不存在，这是正常情况（用户还没在 Hyperliquid 上存款）
      // 静默处理，不显示错误
      if (error?.message?.includes("does not exist")) {
        return true; // 返回 true 表示不阻塞流程
      }

      console.error("设置邀请码失败:", error);

      // 处理用户拒绝签名
      if (
        error?.message?.includes("User rejected") ||
        error?.message?.includes("User denied") ||
        error?.code === "ACTION_REJECTED" ||
        error?.name === "UserRejectedRequestError"
      ) {
        message.warning(t("wallet.signatureRejected"));
        return false;
      }

      // 其他错误显示提示，但不阻塞流程
      message.warning(t("trading.referralCodeSetFailed"));
      return true; // 返回 true，让流程继续
    }
  };
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [agentWalletInfo, setAgentWalletInfo] = useState<{
    address: string;
    status: string;
  } | null>(null);

  // 初始化 mutation hooks
  const getAgentWalletMutation = useGetAgentWallet();
  const importApiMutation = useImportApi();

  // 获取后端Agent钱包地址
  const getAgentWallet = async () => {
    try {
      setLoading(true);
      const response = await getAgentWalletMutation.mutateAsync();
      if (response) {
        setAgentWalletInfo({
          address: response.wallet_address,
          status: "pending",
        });
        setCurrentStep(1);
      }
    } catch (error) {
      console.error("获取Agent钱包失败:", error);
      message.error(t("trading.getAgentWalletFailed"));
    } finally {
      setLoading(false);
    }
  };

  // 导入代理钱包到后端
  const importAgentWallet = async () => {
    if (!agentWalletInfo || !userAddress) {
      message.error(t("trading.missingRequiredInfo"));
      return;
    }

    // 等待 2 秒让 Hyperliquid 状态同步
    await new Promise(resolve => setTimeout(resolve, 2000));

    try {
      const response = await importApiMutation.mutateAsync({
        api_key: userAddress,
        agent_address: agentWalletInfo.address,
        remark: "BestradeAgent",
      });

      // mutation 返回的是 res.data.data,如果 API 成功(code=200),即使 data 为 null 也不会抛错
      // 如果执行到这里，说明 API 调用成功
      message.success(t("trading.agentWalletImported"));

      // 检查用户是否设置过邀请码（非阻塞操作）
      try {
        const hasReferralCode = await checkReferralCode();
        if (!hasReferralCode) {
          message.info(t("trading.settingReferralCode"));
          await setReferralCode("BESTRADE");
        }
      } catch (error) {
        // 设置邀请码失败不影响整体流程，静默处理
      }

      setCurrentStep(2);

      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch (error: any) {
      console.error("导入代理钱包失败:", error);

      // 检查是否是 builder fee 未授权的错误
      if (error?.message?.includes("please approve builder first")) {
        message.error(t("trading.builderFeeNotApproved"));
      } else {
        message.error(
          t("trading.agentWalletImportFailed") + ": " + (error.message || error)
        );
      }

      // 即使导入失败，也标记为已完成授权流程
      setCurrentStep(2);
    }
  };

  // 设置 Builder Fee
  const approveBuilderFee = async () => {
    if (!agentWalletInfo || !userAddress) {
      message.error(t("trading.missingRequiredInfo"));
      return;
    }

    try {
      setLoading(true);

      // 构建EIP-712签名数据
      const domain = {
        name: "HyperliquidSignTransaction",
        version: "1",
        chainId: 42161,
        verifyingContract:
          "0x0000000000000000000000000000000000000000" as `0x${string}`,
      };

      const types = {
        "HyperliquidTransaction:ApproveBuilderFee": [
          { name: "hyperliquidChain", type: "string" },
          { name: "maxFeeRate", type: "string" },
          { name: "builder", type: "address" },
          { name: "nonce", type: "uint64" },
        ],
      };

      const nonce = Date.now();

      const value = {
        hyperliquidChain: "Mainnet",
        maxFeeRate: "0.1%",
        builder: BUILDER_FEE_TOKEN_ADDRESS,
        nonce,
      };

      // 用户签名
      const signature = await signTypedDataAsync({
        domain,
        types,
        primaryType: "HyperliquidTransaction:ApproveBuilderFee",
        message: value,
      });

      // 解析签名为 r, s, v 格式
      const r = signature.slice(0, 66);
      const s = "0x" + signature.slice(66, 130);
      const v = parseInt(signature.slice(130, 132), 16);

      // 调用Hyperliquid API
      const response = await fetch("https://api.hyperliquid.xyz/exchange", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: {
            type: "approveBuilderFee",
            hyperliquidChain: "Mainnet",
            signatureChainId: "0xa4b1",
            maxFeeRate: "0.1%",
            builder: BUILDER_FEE_TOKEN_ADDRESS,
            nonce,
          },
          nonce,
          signature: { r, s, v },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API Error ${response.status}: ${errorText}`);
      }

      const result = await response.json();

      if (result.status === "ok") {
        message.success(t("trading.builderFeeApproved"));

        // 调用后端 API 导入代理钱包
        await importAgentWallet();
      } else {
        throw new Error(
          result.response || result.error || "Builder fee approval failed"
        );
      }
    } catch (error: any) {
      console.error("Builder fee授权失败:", error);

      // 处理用户拒绝签名
      if (
        error?.message?.includes("User rejected") ||
        error?.message?.includes("User denied") ||
        error?.code === "ACTION_REJECTED" ||
        error?.name === "UserRejectedRequestError"
      ) {
        message.warning(t("wallet.signatureRejected"));
      } else {
        message.error(
          t("trading.builderFeeApprovalFailed") +
            ": " +
            (error.message || error)
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // 用户授权Agent钱包（在Hyperliquid上）
  const approveAgentOnHyperliquid = async () => {
    if (!agentWalletInfo || !userAddress) {
      message.error(t("trading.missingRequiredInfo"));
      return;
    }

    setLoading(true);
    try {
      // 先检查 Agent 是否已经授权
      const isAlreadyApproved = await checkHyperliquidAgentStatus(
        agentWalletInfo.address
      );

      if (isAlreadyApproved) {
        message.success(t("trading.agentAlreadyAuthorized"));

        // 标记已授权
        localStorage.setItem("hyperliquid_agent_approved", "true");
        localStorage.setItem(
          "hyperliquid_agent_address",
          agentWalletInfo.address
        );
        setAgentWalletReady(true);

        // 继续设置 builder fee
        setLoading(false);
        await approveBuilderFee();
        return;
      }
      // 构建EIP-712签名数据
      const domain = {
        name: "HyperliquidSignTransaction",
        version: "1",
        chainId: 42161,
        verifyingContract:
          "0x0000000000000000000000000000000000000000" as `0x${string}`,
      };

      const types = {
        "HyperliquidTransaction:ApproveAgent": [
          { name: "hyperliquidChain", type: "string" },
          { name: "agentAddress", type: "address" },
          { name: "agentName", type: "string" },
          { name: "nonce", type: "uint64" },
        ],
      };

      const nonce = Date.now();

      const value = {
        hyperliquidChain: "Mainnet",
        agentAddress: agentWalletInfo.address,
        agentName: "BestradeAgent",
        nonce,
      };

      // 用户签名授权
      const signature = await signTypedDataAsync({
        domain,
        types,
        primaryType: "HyperliquidTransaction:ApproveAgent",
        message: value,
      });

      // 解析签名为 r, s, v 格式（Hyperliquid 要求的格式）
      const r = signature.slice(0, 66);
      const s = "0x" + signature.slice(66, 130);
      const v = parseInt(signature.slice(130, 132), 16);

      // 调用Hyperliquid API授权代理
      const response = await fetch("https://api.hyperliquid.xyz/exchange", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: {
            type: "approveAgent",
            hyperliquidChain: "Mainnet",
            signatureChainId: "0xa4b1",
            agentAddress: agentWalletInfo.address,
            agentName: "BestradeAgent",
            nonce,
          },
          nonce,
          signature: { r, s, v },
          vaultAddress: null,
        }),
      });

      // 检查响应状态
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API Error ${response.status}: ${errorText}`);
      }

      const result = await response.json();

      if (result.status === "ok") {
        message.success(t("trading.agentApproved"));

        // 继续设置 builder fee
        await approveBuilderFee();
      } else {
        // 检查是否是已经授权的错误
        const errorMsg =
          result.response || result.error || "Authorization failed";
        if (
          typeof errorMsg === "string" &&
          (errorMsg.includes("Extra agent already used") ||
            errorMsg.includes("already used"))
        ) {
          // Agent 已经授权，直接继续 builder fee 设置
          message.success(t("trading.agentAlreadyAuthorized"));

          // 标记已授权
          localStorage.setItem("hyperliquid_agent_approved", "true");
          localStorage.setItem(
            "hyperliquid_agent_address",
            agentWalletInfo.address
          );
          setAgentWalletReady(true);

          // 继续设置 builder fee
          await approveBuilderFee();
          return;
        }
        throw new Error(errorMsg);
      }
    } catch (error: any) {
      console.error("授权失败:", error);

      // 处理已经授权过的错误
      if (error?.message?.includes("Extra agent already used")) {
        message.success(t("trading.agentAlreadyAuthorized"));

        // 标记已授权
        localStorage.setItem("hyperliquid_agent_approved", "true");
        localStorage.setItem(
          "hyperliquid_agent_address",
          agentWalletInfo.address
        );
        setAgentWalletReady(true);

        // 继续设置 builder fee
        await approveBuilderFee();
        return;
      }

      // 处理用户拒绝签名
      if (
        error?.message?.includes("User rejected") ||
        error?.message?.includes("User denied") ||
        error?.code === "ACTION_REJECTED" ||
        error?.name === "UserRejectedRequestError"
      ) {
        message.warning(t("wallet.signatureRejected"));
      } else {
        message.error(
          t("trading.authorizationFailed") + ": " + (error.message || error)
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // 重置状态
  const handleCancel = () => {
    setCurrentStep(0);
    setAgentWalletInfo(null);
    onCancel();
  };

  // 复制地址
  const copyAddress = (address: string) => {
    navigator.clipboard.writeText(address);
    message.success(t("common.copySuccess"));
  };

  // 检查Agent钱包列表（使用 React Query 缓存数据）
  const checkAgentWalletList = async () => {
    try {
      setLoading(true);

      // 使用 React Query 缓存数据或重新获取
      const response = agentWalletList || (await refetchAgentWalletList()).data;

      if (response && Array.isArray(response)) {
        // 查找 hyperliquid 交易所的数据
        const hyperliquidAgent = response.find(
          (item: any) => item.exchange === "hyperliquid"
        );

        if (hyperliquidAgent && hyperliquidAgent.api_key) {
          // 检查是否过期
          const isExpired = hyperliquidAgent.expired
            ? Date.now() > hyperliquidAgent.expired
            : false;

          if (!isExpired) {
            // Agent钱包存在且未过期，直接标记为已授权
            localStorage.setItem("hyperliquid_agent_approved", "true");
            localStorage.setItem(
              "hyperliquid_agent_address",
              hyperliquidAgent.api_key
            );
            setAgentWalletReady(true);
            message.success(t("trading.agentAlreadyAuthorized"));
            onSuccess();
            return true;
          }
        }
      }

      // 不存在或已过期，继续授权流程
      return false;
    } catch (error) {
      console.error("检查Agent钱包列表失败:", error);
      // 出错时继续授权流程
      return false;
    } finally {
      setLoading(false);
    }
  };

  // 检查是否已授权
  useEffect(() => {
    if (open) {
      const approved = localStorage.getItem("hyperliquid_agent_approved");
      const agentAddress = localStorage.getItem("hyperliquid_agent_address");

      if (approved === "true" && agentAddress) {
        onSuccess();
        return;
      }

      // 检查后端Agent钱包列表
      checkAgentWalletList().then(hasValidAgent => {
        if (!hasValidAgent) {
          // 没有有效的Agent钱包，自动获取Agent钱包地址开始授权流程
          getAgentWallet();
        }
      });
    }
  }, [open]);

  const steps = [
    {
      title: t("trading.getAgentAddress"),
      content: (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Alert
            message={t("trading.agentWalletDescription")}
            description={t("trading.agentWalletDescriptionText")}
            type="info"
            showIcon
          />

          {agentWalletInfo ? (
            <Card>
              <Space
                direction="vertical"
                size="middle"
                style={{ width: "100%" }}
              >
                <div>
                  <Text strong>{t("trading.agentWalletAddress")}:</Text>
                  <br />
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      marginTop: "8px",
                    }}
                  >
                    <Text code style={{ flex: 1 }}>
                      {agentWalletInfo.address}
                    </Text>
                    <Button
                      icon={<CopyOutlined />}
                      size="small"
                      onClick={() => copyAddress(agentWalletInfo.address)}
                    >
                      {t("trading.copy")}
                    </Button>
                  </div>
                  <div style={{ marginTop: "8px" }}>
                    <Text type="secondary">
                      {t("trading.status")}: {agentWalletInfo.status}
                    </Text>
                  </div>
                </div>
              </Space>
            </Card>
          ) : (
            <Button
              type="primary"
              size="large"
              block
              loading={loading}
              onClick={getAgentWallet}
            >
              {t("trading.getAgentWalletAddress")}
            </Button>
          )}
        </Space>
      ),
    },
    {
      title: t("trading.authorizationConfirmation"),
      content: (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          {agentWalletInfo && (
            <>
              <Alert
                message={t("trading.authorizationNote")}
                description={
                  <div>
                    <p>{t("trading.confirmAuthorizeAgent")}</p>
                    <p>{t("trading.agentCapabilities")}</p>
                    <p style={{ marginTop: "12px", fontWeight: "bold" }}>
                      {t("trading.signatureRequired")}
                    </p>
                  </div>
                }
                type="warning"
                showIcon
              />

              <Card>
                <div>
                  <Text strong>{t("trading.agentWalletAddress")}:</Text>
                  <br />
                  <Text code>{agentWalletInfo.address}</Text>
                </div>
              </Card>
            </>
          )}

          <Button
            type="primary"
            size="large"
            block
            loading={loading}
            onClick={approveAgentOnHyperliquid}
          >
            {t("trading.authorizeAgentWallet")}
          </Button>
        </Space>
      ),
    },
    {
      title: t("trading.completed"),
      content: (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Alert
            message={t("trading.authorizationSuccess")}
            description={t("trading.authorizationSuccessDesc")}
            type="success"
            showIcon
          />
        </Space>
      ),
    },
  ];

  return (
    <Modal
      title={t("trading.enableTradingConnection")}
      open={open}
      onCancel={handleCancel}
      footer={null}
      width={600}
      destroyOnHidden
    >
      <div style={{ padding: "20px 0" }}>
        <Steps current={currentStep} style={{ marginBottom: "30px" }}>
          {steps.map(item => (
            <Step key={item.title} title={item.title} />
          ))}
        </Steps>

        <div style={{ marginTop: "30px" }}>{steps[currentStep].content}</div>
      </div>
    </Modal>
  );
}
