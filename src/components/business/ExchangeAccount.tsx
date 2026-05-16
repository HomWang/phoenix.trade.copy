import { Popover, Button, Modal, App } from "antd";
import { useAccount } from "wagmi";
import { useTranslation } from "react-i18next";
import { useAtom, useAtomValue } from "jotai";
import { ExchangeType, selectedExchangeAtom } from "@/stores/settings";
import {
  userWalletAddressAtom,
  hasNonZeroPositionsAtom,
  positionsAtom,
} from "@/stores";
import DepositWithdrawActions from "./DepositWithdrawActions";
import { useHyperliquidBalance } from "@/hooks/useHyperliquidBalance";
import { usePositionsSync } from "@/hooks/usePositionsSync";
import { useClearinghouseState } from "@/services/hyperliquidState";
import { tradeApi } from "@/services/api";
import { ReloadOutlined, ExclamationCircleOutlined } from "@ant-design/icons";
import { useState } from "react";

export default function ExchangeAccount() {
  const { t } = useTranslation();
  const [selectedExchange, setSelectedExchange] = useAtom(selectedExchangeAtom);
  const { isConnected } = useAccount();
  const { message, modal } = App.useApp();
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const hasNonZeroPositions = useAtomValue(hasNonZeroPositionsAtom);
  const positionsData = useAtomValue(positionsAtom);
  const [isClosingPositions, setIsClosingPositions] = useState(false);

  // 获取真实余额数据
  const { balance, loading, refetch: refetchBalance } = useHyperliquidBalance();

  // 获取所有仓位数据（保留用于一键平仓逻辑）
  const { data: clearinghouseData, refetch: refetchPositions } =
    useClearinghouseState(userWalletAddress);

  // 同步仓位数据到 atom（用于按钮状态控制）
  usePositionsSync(userWalletAddress);

  // 交易所配置列表
  const exchanges = [
    {
      id: "hyperliquid" as ExchangeType,
      name: "Hyperliquid",
      logo: (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M21.9993 12.4278C22.0175 14.0816 21.6739 15.6618 20.999 17.1717C20.0351 19.3216 17.7242 21.0796 15.614 19.2083C13.893 17.6831 13.5737 14.5869 10.9953 14.1336C7.58372 13.7171 7.50163 17.7015 5.27286 18.1517C2.78867 18.6601 1.96467 14.4521 2.00115 12.5411C2.03764 10.63 2.54238 7.94412 4.70122 7.94412C7.18541 7.94412 7.35264 11.7325 10.5058 11.5273C13.6285 11.313 13.6832 7.37142 15.7234 5.68394C17.484 4.22615 19.5546 5.29499 20.5915 7.04985C21.5523 8.67302 21.975 10.5779 21.9962 12.4278H21.9993Z"
            fill="#50D2C1"
          ></path>
        </svg>
      ),
    },
    {
      id: "aster" as ExchangeType,
      name: "Aster",
      logo: (
        <div className="flex h-5 w-5 items-center justify-center rounded text-xs font-bold text-black">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M7.68734 21.0256L8.15444 18.8676C8.6754 16.4609 6.84173 14.1875 4.37938 14.1875H2.23975C2.91451 17.2116 4.95859 19.7192 7.68734 21.0256Z"
              fill="#F7CFA8"
            ></path>
            <path
              d="M8.62598 21.4171C9.68003 21.7949 10.816 22.0007 11.9999 22.0007C16.7714 22.0007 20.7623 18.6586 21.76 14.1875H15.2327C12.2905 14.1875 9.74667 16.2397 9.12417 19.1156L8.62598 21.4171Z"
              fill="#F7CFA8"
            ></path>
            <path
              d="M21.9302 13.1864C21.9763 12.7969 22 12.4006 22 11.9988C22 6.75226 17.9604 2.44935 12.822 2.03125L11.4205 8.5063C10.8995 10.9131 12.7332 13.1864 15.1955 13.1864H21.9302Z"
              fill="#F7CFA8"
            ></path>
            <path
              d="M11.8057 2C6.3725 2.10357 2 6.54061 2 11.999C2 12.4008 2.0237 12.7971 2.06977 13.1866H4.34243C7.28463 13.1866 9.82846 11.1343 10.451 8.2585L11.8057 2Z"
              fill="#F7CFA8"
            ></path>
          </svg>
        </div>
      ),
      disabled: true,
    },
    {
      id: "binance" as ExchangeType,
      name: "Binance",
      logo: (
        <div className="flex h-5 w-5 items-center justify-center rounded text-xs font-bold text-black">
          <img src="/binance.png" alt="" />
        </div>
      ),
      disabled: true,
    },
  ];

  // 获取当前选中的交易所
  const currentExchange =
    exchanges.find(ex => ex.id === selectedExchange) || exchanges[0];

  // 一键平仓函数
  const handleCloseAllPositions = async () => {
    if (!userWalletAddress || !positionsData.assetPositions.length) {
      message.error(t("wallet.pleaseConnect"));
      return;
    }

    // 获取所有非零仓位（使用实时数据）
    const nonZeroPositions = positionsData.assetPositions.filter(
      (assetPos: any) => parseFloat(assetPos.position.szi) !== 0
    );

    if (nonZeroPositions.length === 0) {
      message.info(t("exchangeAccount.noPositionsToClose"));
      return;
    }

    // 显示确认对话框
    modal.confirm({
      title: t("exchangeAccount.confirmCloseAll"),
      icon: <ExclamationCircleOutlined />,
      content: (
        <div className="space-y-2">
          <p>{t("exchangeAccount.closeAllWarning")}</p>
          <div className="text-sm text-gray-400">
            {t("exchangeAccount.positionsToClose", {
              count: nonZeroPositions.length,
            })}
            <ul className="mt-2 space-y-1">
              {nonZeroPositions.map((assetPos: any) => {
                const size = parseFloat(assetPos.position.szi);
                const isLong = size > 0;
                const unrealizedPnl = parseFloat(
                  assetPos.position.unrealizedPnl || "0"
                );
                return (
                  <li
                    key={assetPos.position.coin}
                    className="flex items-center justify-between rounded border border-gray-700 bg-gray-800/50 p-2"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {assetPos.position.coin}
                      </span>
                      <span
                        className={`text-sm ${
                          isLong ? "text-green-500" : "text-red-500"
                        }`}
                      >
                        {isLong ? "+" : ""}
                        {Math.abs(size).toFixed(4)}
                      </span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-xs text-gray-400">
                        {t("trading.unrealizedPnL")}
                      </span>
                      <span
                        className={`text-sm font-medium ${
                          unrealizedPnl >= 0 ? "text-green-500" : "text-red-500"
                        }`}
                      >
                        {unrealizedPnl >= 0 ? "+" : ""}
                        {unrealizedPnl.toFixed(2)} USDC
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ),
      okText: t("exchangeAccount.confirmClose"),
      cancelText: t("common.cancel"),
      okButtonProps: { danger: true },
      onOk: () => executeCloseAllPositions(nonZeroPositions),
    });
  };

  // 执行平仓操作
  const executeCloseAllPositions = async (positions: any[]) => {
    setIsClosingPositions(true);

    try {
      // 构建所有平仓订单
      const orderParams = positions.map((assetPos: any) => {
        const size = parseFloat(assetPos.position.szi);
        const isLong = size > 0;

        return {
          type: "market" as const,
          symbol: assetPos.position.coin,
          is_buy: !isLong, // 多仓需要卖出，空仓需要买入
          size: 0, // 使用 0 表示全部平仓
          reduce_only: true, // 仅减仓
        };
      });

      // 批量提交订单
      const result = await tradeApi.createOrder({
        api_key: userWalletAddress,
        order_params: orderParams,
      });

      message.success(
        t("exchangeAccount.closeAllSuccess", { count: positions.length })
      );

      // 刷新数据
      setTimeout(() => {
        refetchPositions();
        refetchBalance();
      }, 1000);
    } catch (error: any) {
      console.error(t("exchangeAccount.closeAllFailed"), error);
      message.error(t("exchangeAccount.closeAllFailed"));
    } finally {
      setIsClosingPositions(false);
    }
  };

  // 整合的弹出内容：交易所选择 + 账户信息
  const exchangeAccountContent = (
    <div className="w-64 space-y-3">
      {/* 标题栏：交易所 + 一键平仓 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          {currentExchange.logo}
          <span className="text-xs font-medium">{currentExchange.name}</span>
        </div>
        {isConnected && (
          <Button
            type="primary"
            danger
            size="small"
            className="!text-xs"
            loading={isClosingPositions}
            onClick={handleCloseAllPositions}
            disabled={!hasNonZeroPositions}
          >
            {t("exchangeAccount.closeAll")}
          </Button>
        )}
      </div>

      {/* 分隔线 */}
      {isConnected && <div className="border-t border-gray-700" />}

      {/* 充值提币按钮 */}
      {isConnected && selectedExchange === "hyperliquid" && (
        <DepositWithdrawActions onSuccess={refetchBalance} />
      )}

      {/* 账户信息 - 仅登录后显示 */}
      {isConnected && (
        <>
          {/* 余额 */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">
              {t("exchangeAccount.balance")}
            </span>
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium">
                {loading
                  ? "..."
                  : `$${balance?.accountValue.toFixed(2) || "0.00"}`}
              </span>
              <ReloadOutlined
                className="cursor-pointer text-xs text-gray-400 transition-colors hover:text-[#e8b36f]"
                onClick={e => {
                  e.stopPropagation();
                  refetchBalance();
                }}
                spin={loading}
              />
            </div>
          </div>

          {/* 总收益 */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">
              {t("exchangeAccount.totalProfit")}
            </span>
            <span
              className={`text-xs font-medium ${(balance?.totalPnl || 0) >= 0 ? "text-green-500" : "text-red-500"}`}
            >
              {loading ? "..." : `$${balance?.totalPnl.toFixed(2) || "0.00"}`}
            </span>
          </div>

          {/* 未实现盈亏 */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">
              {t("exchangeAccount.unrealizedPnl")}
            </span>
            <span
              className={`text-xs font-medium ${(balance?.totalPnl || 0) >= 0 ? "text-green-500" : "text-red-500"}`}
            >
              {loading ? "..." : `$${balance?.totalPnl.toFixed(2) || "0.00"}`}
            </span>
          </div>

          {/* 保证金占用率 */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">
              {t("exchangeAccount.marginUsage")}
            </span>
            <span className="text-xs font-medium">
              {loading
                ? "..."
                : `${balance?.marginUsageRate.toFixed(2) || "0.00"}%`}
            </span>
          </div>

          {/* 分隔线 */}
          <div className="border-t border-gray-700" />
        </>
      )}

      {/* 交易所切换 */}
      <div className="space-y-1">
        <div className="mb-2 text-xs text-gray-400">
          {t("exchangeAccount.switchExchange")}
        </div>
        {exchanges.map(exchange => (
          <div
            key={exchange.id}
            onClick={() =>
              !exchange.disabled && setSelectedExchange(exchange.id)
            }
            className={`flex items-center justify-between rounded px-2 py-2 transition-all ${
              exchange.disabled
                ? "cursor-not-allowed opacity-40"
                : "hover:bg-btn-default cursor-pointer"
            } ${selectedExchange === exchange.id ? "bg-btn-default" : ""}`}
          >
            <div className="flex items-center gap-1">
              {exchange.logo}
              <span className="text-xs">{exchange.name}</span>
            </div>
            {exchange.disabled && (
              <span className="text-xs text-gray-500">
                {t("exchangeAccount.comingSoon")}
              </span>
            )}
            {selectedExchange === exchange.id && (
              <span className="text-primary text-xs">✓</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <Popover
        content={exchangeAccountContent}
        trigger={["click", "hover"]}
        placement="bottomRight"
      >
        <div className="bg-btn-default flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2 transition-all hover:bg-[#3a3f4a]">
          <div className="flex items-center gap-1">
            {currentExchange.logo}
            <span className="hidden text-xs md:block">
              {currentExchange.name}
            </span>
          </div>
          {isConnected && (
            <div className="hidden items-center gap-1 border-l border-gray-600 pl-2 md:flex">
              <span className="text-xs text-gray-400">
                {t("exchangeAccount.margin")}
              </span>
              <span className="text-primary text-xs font-medium">
                {loading
                  ? "..."
                  : `${balance?.marginUsageRate.toFixed(2) || "0.0"}%`}
              </span>
            </div>
          )}
        </div>
      </Popover>
    </>
  );
}
