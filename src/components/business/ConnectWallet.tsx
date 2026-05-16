import { ConnectButton } from "@rainbow-me/rainbowkit";
import { App, Button, Dropdown, Drawer } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAccount, useSignMessage, useDisconnect } from "wagmi";
import { useAtom, useAtomValue } from "jotai";
import { useNetworkCheck } from "@/hooks/useNetworkCheck";
import { formatAddress } from "@/utils/format";
import { isBinanceApp, isOKXApp } from "@/config/wagmi";
import { useInAppWalletDetection } from "@/hooks/useInAppWalletDetection";
import {
  UserOutlined,
  WalletOutlined,
  StarOutlined,
  GiftOutlined,
  LogoutOutlined,
  CopyOutlined,
  RobotOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { TOKEN_KEY } from "@/config/api";
import {
  getSignMessage,
  verifySignature,
  getAgentWalletList,
  createAgentWallet,
  type AgentWallet,
} from "@/services/wallet";
import { setCookie, removeCookie } from "@/utils/cookie";
import { getStorage, setStorage, removeStorage } from "@/utils/storage";
import CopyButton from "@/components/basic/CopyButton";
import {
  walletAddressAtom,
  userWalletAddressAtom,
  agentWalletReadyAtom,
  authTokenAtom,
  isLoggedInAtom,
} from "@/stores";

// 全局认证锁，防止并发认证请求
let isAuthenticationInProgress = false;

export default function ConnectWallet() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { disconnect } = useDisconnect();
  const { ensureArbitrumNetwork } = useNetworkCheck();

  // 内置钱包检测
  const { detectedWallet, autoConnectInAppWallet } = useInAppWalletDetection();
  const [walletAddress, setWalletAddress] = useAtom(walletAddressAtom);
  const [userWalletAddress, setUserWalletAddress] = useAtom(
    userWalletAddressAtom
  );
  const [authToken, setAuthToken] = useAtom(authTokenAtom);
  const [, setAgentWalletReady] = useAtom(agentWalletReadyAtom);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const hasAuthenticatedRef = useRef(false);
  const lastProcessedAddressRef = useRef<string | undefined>();
  const lastApiListAddressRef = useRef<string | undefined>();

  // 检查登录状态
  const isLoggedIn = useAtomValue(isLoggedInAtom);

  // 检测移动端
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // 处理认证流程
  const handleAuthentication = useCallback(
    async (manualTrigger = false) => {
      if (!address) {
        return;
      }

      // 使用全局锁防止并发认证
      if (isAuthenticationInProgress) {
        console.log("Authentication already in progress");
        return;
      }

      if (isAuthenticating) {
        console.log("Already authenticating");
        return;
      }

      if (hasAuthenticatedRef.current && !manualTrigger) {
        console.log("Already authenticated");
        return;
      }

      // 检查是否已有有效 token
      const existingToken = localStorage.getItem(TOKEN_KEY);

      if (existingToken && !manualTrigger) {
        hasAuthenticatedRef.current = true;
        return;
      }

      // 立即设置全局锁和本地标志，防止重复调用
      isAuthenticationInProgress = true;
      hasAuthenticatedRef.current = true;
      setIsAuthenticating(true);

      try {
        // 0. 确保在 Arbitrum 网络上
        const isOnCorrectNetwork = await ensureArbitrumNetwork();
        if (!isOnCorrectNetwork) {
          // 用户拒绝切换网络或切换失败
          hasAuthenticatedRef.current = false;
          isAuthenticationInProgress = false;
          setIsAuthenticating(false);
          return;
        }

        // 1. 获取签名文本
        const { message: signMessage } = await getSignMessage(address);

        // 2. 请求用户签名
        const signature = await signMessageAsync({ message: signMessage });

        // 3. 验证签名并获取 token
        const { auth_token, expires_in } = await verifySignature(
          address,
          signature
        );

        // 4. 保存 token 到本地存储和 cookie
        setStorage(TOKEN_KEY, auth_token);
        setAuthToken(auth_token); // 同步更新 atom

        // 将过期时间从秒转换为天数存储到 cookie
        const expiresInDays = expires_in / (60 * 60 * 24);
        setCookie(TOKEN_KEY, auth_token, {
          expires: expiresInDays,
          path: "/",
          secure: window.location.protocol === "https:",
          sameSite: "Lax",
        });

        if (lastApiListAddressRef.current !== address) {
          lastApiListAddressRef.current = address;
          try {
            await getAgentWalletList();
          } catch (error) {
            console.error("获取 apiList 失败:", error);
          }
        }

        message.success(t("wallet.loginSuccess"));
      } catch (error: any) {
        // 关键：立即重置所有状态，确保用户可以重试
        hasAuthenticatedRef.current = false;
        isAuthenticationInProgress = false;
        lastProcessedAddressRef.current = undefined;

        // 如果连接器未连接（用户可能已退出登录），静默处理
        if (
          error?.message?.includes("Connector not connected") ||
          error?.name === "ConnectorNotConnectedError"
        ) {
          return; // 静默返回，不显示错误，不记录到控制台
        }

        // 记录错误到控制台
        console.error("认证失败:", error);

        // 如果用户拒绝签名，显示温和的提示
        if (
          error?.message?.includes("User rejected") ||
          error?.message?.includes("User denied") ||
          error?.name === "UserRejectedRequestError" ||
          error?.code === "ACTION_REJECTED" ||
          error?.code === 4001
        ) {
          message.warning(t("wallet.signatureRejected") || "用户取消了签名");
        } else if (
          error?.message?.includes("message_expired_or_invalid") ||
          error?.message?.includes("expired")
        ) {
          message.error(t("wallet.signatureExpired") || "签名已过期，请重试");
        } else {
          message.error(
            error?.message ||
              error?.response?.data?.message ||
              t("wallet.loginFailed")
          );
        }
      } finally {
        // 确保状态始终被重置（防御性编程）
        setIsAuthenticating(false);
        isAuthenticationInProgress = false;
      }
    },
    [
      address,
      isAuthenticating,
      signMessageAsync,
      message,
      t,
      setAuthToken,
      ensureArbitrumNetwork,
    ]
  );

  // 使用 ref 保存最新的 handleAuthentication 函数
  const handleAuthenticationRef = useRef(handleAuthentication);
  useEffect(() => {
    handleAuthenticationRef.current = handleAuthentication;
  }, [handleAuthentication]);

  // 监听钱包地址变化，切换钱包时清除登录和授权状态
  const previousAddressRef = useRef<string | undefined>();

  useEffect(() => {
    // 如果钱包地址发生变化（不是首次连接）
    if (
      previousAddressRef.current &&
      address &&
      previousAddressRef.current !== address
    ) {
      // 清除所有认证相关的状态（localStorage）
      removeStorage(TOKEN_KEY);
      setAuthToken(""); // 清除 atom 状态
      removeStorage("wallet_address");
      removeStorage("agent_wallet");
      localStorage.removeItem("hyperliquid_agent_approved");
      localStorage.removeItem("hyperliquid_agent_address");
      localStorage.removeItem("selectedExchange");
      localStorage.removeItem("apiKey");

      // 清除 Cookie
      removeCookie(TOKEN_KEY, { path: "/" });

      // 重置 Jotai 全局状态
      hasAuthenticatedRef.current = false;
      setWalletAddress("");
      setUserWalletAddress("");
      setAgentWalletReady(false);
      lastApiListAddressRef.current = undefined;

      message.info(t("wallet.walletSwitched"));
    }

    // 更新前一个地址
    previousAddressRef.current = address;
  }, [
    address,
    setWalletAddress,
    setUserWalletAddress,
    setAgentWalletReady,
    message,
    t,
  ]);

  // 兜底：若存在登录态但没有可用地址，自动回退到未登录状态，避免头像显示 ??
  useEffect(() => {
    const hasAddress = Boolean(address && address.trim());
    if (!isLoggedIn || hasAddress) return;

    hasAuthenticatedRef.current = false;
    lastProcessedAddressRef.current = undefined;
    lastApiListAddressRef.current = undefined;
    isAuthenticationInProgress = false;

    removeStorage(TOKEN_KEY);
    setAuthToken("");
    removeStorage("wallet_address");
    removeStorage("agent_wallet");
    localStorage.removeItem("hyperliquid_agent_approved");
    localStorage.removeItem("hyperliquid_agent_address");
    localStorage.removeItem("selectedExchange");
    localStorage.removeItem("apiKey");
    removeCookie(TOKEN_KEY, { path: "/" });

    setWalletAddress("");
    setUserWalletAddress("");
    setAgentWalletReady(false);
    setDrawerOpen(false);
  }, [
    isLoggedIn,
    address,
    setAuthToken,
    setWalletAddress,
    setUserWalletAddress,
    setAgentWalletReady,
  ]);

  // 当钱包连接后自动进行签名认证
  useEffect(() => {
    if (isConnected && address) {
      // 立即检查并设置标志，防止并发执行
      const isAlreadyProcessed = lastProcessedAddressRef.current === address;

      if (isAlreadyProcessed) {
        return;
      }

      // 立即标记为已处理（在任何异步操作之前）
      lastProcessedAddressRef.current = address;

      // 只在地址真正变化时才更新（避免不必要的 atom 更新）
      setUserWalletAddress(prev => {
        if (prev !== address) {
          return address;
        }
        return prev;
      });

      // 使用 ref 调用，避免因为函数引用变化导致重复执行
      handleAuthenticationRef.current();
    } else {
      // 钱包断开时重置认证状态
      hasAuthenticatedRef.current = false;
      lastProcessedAddressRef.current = undefined;
      setUserWalletAddress("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, address]);

  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        openAccountModal,
        openConnectModal,
        authenticationStatus,
        mounted,
      }: {
        account?: {
          address: string;
          displayName?: string;
          displayBalance?: string;
        };
        chain?: { id: number; name?: string; unsupported?: boolean };
        openAccountModal?: () => void;
        openConnectModal?: () => void;
        authenticationStatus?: "loading" | "unauthenticated" | "authenticated";
        mounted: boolean;
      }) => {
        const accountAddress =
          account?.address || address || userWalletAddress || walletAddress;
        const canShowAccountUI = Boolean(isLoggedIn && accountAddress);

        // 避免水合错误
        const ready = mounted && authenticationStatus !== "loading";
        const connected =
          ready &&
          account &&
          chain &&
          (!authenticationStatus || authenticationStatus === "authenticated");

        return (
          <div
            {...(!ready && {
              "aria-hidden": true,
              style: {
                opacity: 0,
                pointerEvents: "none",
                userSelect: "none",
              },
            })}
          >
            {(() => {
              if (!canShowAccountUI) {
                // 处理连接按钮点击
                const handleConnectClick = async () => {
                  // 如果钱包已经连接但未登录，直接触发认证
                  if (isConnected && address) {
                    console.log("手动触发认证");
                    await handleAuthenticationRef.current(true); // manualTrigger = true
                    return;
                  }

                  // 如果检测到内置钱包，尝试自动连接
                  if (detectedWallet && (isBinanceApp() || isOKXApp())) {
                    try {
                      const success = await autoConnectInAppWallet();
                      if (success) {
                        return; // 自动连接成功，直接返回
                      }
                    } catch (error) {
                      console.error(
                        "[ConnectWallet] Auto connect error:",
                        error
                      );
                    }
                  }

                  // 否则打开 RainbowKit 模态框
                  if (openConnectModal) {
                    openConnectModal();
                  }
                };

                return (
                  <Button
                    type="primary"
                    onClick={handleConnectClick}
                    loading={isAuthenticating}
                    className="h-9 rounded px-4 text-sm font-medium shadow-sm"
                    style={{
                      background: "#e8b36f",
                      borderColor: "#e8b36f",
                      color: "#181a20",
                    }}
                  >
                    {t("wallet.connect")}
                  </Button>
                );
              }

              // 退出登录处理
              const handleLogout = async () => {
                // 重置认证相关的 refs 和全局锁
                hasAuthenticatedRef.current = false;
                lastProcessedAddressRef.current = undefined;
                lastApiListAddressRef.current = undefined;
                isAuthenticationInProgress = false;

                // 清除所有认证相关的状态（localStorage）
                removeStorage(TOKEN_KEY);
                setAuthToken(""); // 清除 atom 状态
                removeStorage("wallet_address");
                removeStorage("agent_wallet");
                localStorage.removeItem("hyperliquid_agent_approved");
                localStorage.removeItem("hyperliquid_agent_address");
                localStorage.removeItem("selectedExchange");
                localStorage.removeItem("apiKey");

                // 清除 Cookie
                removeCookie(TOKEN_KEY, { path: "/" });

                // 清除 Jotai 全局状态
                setWalletAddress("");
                setUserWalletAddress("");
                setAgentWalletReady(false);

                // 断开钱包连接 - 用try-catch包裹以避免连接器未连接的错误
                try {
                  if (isConnected) {
                    disconnect();
                  }
                } catch (error) {
                  console.error("断开钱包连接时出错:", error);
                  // 即使断开失败也继续执行，因为状态已经清除
                }

                navigate("/");
                if (isMobile) {
                  setDrawerOpen(false);
                }
              };

              // 菜单项点击处理
              const handleMenuClick = (path: string) => {
                navigate(path);
                setDrawerOpen(false);
              };

              // 下拉菜单配置（桌面端）
              const menuItems = [
                {
                  key: "settings",
                  icon: <SettingOutlined />,
                  label: t("settings.settings"),
                  onClick: () => navigate("/settings"),
                },
                {
                  key: "account",
                  icon: <WalletOutlined />,
                  label: t("account.myAccount"),
                  onClick: () => navigate("/my-account"),
                },
                {
                  key: "strategies",
                  icon: <RobotOutlined />,
                  label: t("wallet.myStrategies"),
                  onClick: () => navigate("/my-strategies"),
                },
                {
                  key: "favorites",
                  icon: <StarOutlined />,
                  label: t("wallet.myFavorites"),
                  onClick: () => navigate("/my-favorites"),
                },
                {
                  key: "invite",
                  icon: <GiftOutlined />,
                  label: t("wallet.inviteRewards"),
                  onClick: () => navigate("/invite-rewards"),
                },
                {
                  type: "divider" as const,
                },
                {
                  key: "logout",
                  icon: <LogoutOutlined />,
                  label: t("wallet.logout"),
                  onClick: handleLogout,
                  danger: true,
                },
              ];

              const avatarButton = isLoggedIn ? (
                <div
                  className="text-fs12 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full font-bold transition-all hover:shadow-md"
                  style={{
                    backgroundColor: "#e8b36f",
                    color: "#181a20",
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.backgroundColor = "#f0b90b";
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.backgroundColor = "#e8b36f";
                  }}
                  onClick={() => isMobile && setDrawerOpen(true)}
                >
                  {accountAddress?.slice(2, 4).toUpperCase()}
                </div>
              ) : null;

              return (
                <>
                  {/* 桌面端下拉菜单 */}
                  {!isMobile ? (
                    <Dropdown
                      menu={{ items: menuItems }}
                      trigger={["hover", "click"]}
                      placement="bottomRight"
                      overlayClassName="user-dropdown"
                    >
                      {avatarButton}
                    </Dropdown>
                  ) : (
                    avatarButton
                  )}

                  {/* 移动端侧边栏 - Binance 风格 */}
                  <Drawer
                    placement="right"
                    open={drawerOpen}
                    onClose={() => setDrawerOpen(false)}
                    width={280}
                    styles={{
                      body: {
                        background: "#181a20",
                        padding: "24px 16px",
                      },
                      header: {
                        textAlign: "right",
                        background: "#181a20",
                        borderBottom: "0px",
                        padding: "16px 20px",
                      },
                    }}
                  >
                    <div className="flex flex-col gap-2">
                      {/* 用户信息区域 */}
                      <div className="pb-2">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold"
                            style={{
                              backgroundColor: "#e8b36f",
                              color: "#181a20",
                            }}
                          >
                            {accountAddress?.slice(2, 4).toUpperCase()}
                          </div>
                          <div className="flex-1">
                            <div className="text-text-primary text-sm font-semibold">
                              {t("wallet.myAccount")}
                            </div>
                            <div className="text-text-secondary flex items-center gap-2 text-xs">
                              {formatAddress(accountAddress || "")}
                              <CopyButton text={accountAddress || ""} />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 分隔线 */}
                      <div className="border-btn-default border-t" />

                      {/* 菜单项 */}
                      <div
                        onClick={() => handleMenuClick("/settings")}
                        className="text-fs12 text-text-secondary hover:bg-btn-default flex cursor-pointer items-center gap-2 rounded py-2 transition-colors hover:text-white"
                      >
                        <SettingOutlined className="text-base" />
                        <span>{t("settings.settings")}</span>
                      </div>

                      <div
                        onClick={() => handleMenuClick("/my-account")}
                        className="text-fs12 text-text-secondary hover:bg-btn-default flex cursor-pointer items-center gap-2 rounded py-2 transition-colors hover:text-white"
                      >
                        <WalletOutlined className="text-base" />
                        <span>{t("account.myAccount")}</span>
                      </div>

                      <div
                        onClick={() => handleMenuClick("/my-strategies")}
                        className="text-fs12 text-text-secondary hover:bg-btn-default flex cursor-pointer items-center gap-2 rounded py-2 transition-colors hover:text-white"
                      >
                        <RobotOutlined className="text-base" />
                        <span>{t("wallet.myStrategies")}</span>
                      </div>

                      <div
                        onClick={() => handleMenuClick("/my-favorites")}
                        className="text-fs12 text-text-secondary hover:bg-btn-default flex cursor-pointer items-center gap-2 rounded py-2 transition-colors hover:text-white"
                      >
                        <StarOutlined className="text-base" />
                        <span>{t("wallet.myFavorites")}</span>
                      </div>

                      <div
                        onClick={() => handleMenuClick("/invite-rewards")}
                        className="text-fs12 text-text-secondary hover:bg-btn-default flex cursor-pointer items-center gap-2 rounded py-2 transition-colors hover:text-white"
                      >
                        <GiftOutlined className="text-base" />
                        <span>{t("wallet.inviteRewards")}</span>
                      </div>

                      {/* 分隔线 */}
                      <div className="border-btn-default border-t" />

                      {/* 退出登录 */}
                      <div
                        onClick={handleLogout}
                        className="text-fs12 hover:bg-btn-default flex cursor-pointer items-center gap-2 rounded py-2 text-[#f6465d] transition-colors"
                      >
                        <LogoutOutlined className="text-base" />
                        <span>{t("wallet.logout")}</span>
                      </div>
                    </div>
                  </Drawer>
                </>
              );
            })()}
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}
