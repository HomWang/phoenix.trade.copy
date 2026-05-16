import {
  Card,
  Input,
  InputNumber,
  Switch,
  Divider,
  Alert,
  Descriptions,
} from "antd";
import {
  SettingOutlined,
  KeyOutlined,
  ApiOutlined,
  BellOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useState, useEffect } from "react";
import { useAtomValue } from "jotai";
import CopyButton from "@/components/basic/CopyButton";
import { formatAddress } from "@/utils/format";
import { walletAddressAtom, userWalletAddressAtom } from "@/stores";
import { isMobileDevice } from "@/utils";

export default function Settings() {
  const { t } = useTranslation();
  const walletAddress = useAtomValue(walletAddressAtom); // Agent 钱包地址（用于交易）
  const userWalletAddress = useAtomValue(userWalletAddressAtom); // 用户钱包地址（来自 jotai）
  const [apiKey, setApiKey] = useState("");
  const [copyRatio, setCopyRatio] = useState(100);
  const [positionAlert, setPositionAlert] = useState(true);
  const [strategyAlert, setStrategyAlert] = useState(true);
  const [profitAlert, setProfitAlert] = useState(false);
  const [isMobile, setIsMobile] = useState(isMobileDevice());

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <div className="container mx-auto min-h-screen max-w-7xl px-4 py-4 sm:py-6">
      {/* 页面标题 */}
      <div className="mb-4 sm:mb-6">
        <div className="mb-2 flex items-center gap-2 sm:gap-3">
          <SettingOutlined className="text-primary text-lg sm:text-2xl" />
          <h1 className="text-text-primary m-0 text-xl font-bold sm:text-2xl">
            {t("settings.settings")}
          </h1>
        </div>
        <p className="text-text-secondary m-0 text-xs sm:text-sm">
          {t("settings.manageAccountSettings")}
        </p>
      </div>

      {/* 我的账户 */}
      <Card
        className="!border-btn-default mb-4! !bg-[#1e2329] sm:mb-6!"
        size={isMobile ? "small" : "default"}
        styles={{ body: { padding: isMobile ? "16px" : "32px" } }}
      >
        <div className="mb-4 flex items-center gap-2">
          <UserOutlined className="text-primary text-lg" />
          <h2 className="text-text-primary m-0 text-lg font-semibold">
            {t("wallet.myAccount")}
          </h2>
        </div>

        <div className="mb-6 flex items-center gap-4">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold"
            style={{
              backgroundColor: "#e8b36f",
              color: "#181a20",
            }}
          >
            {userWalletAddress?.slice(2, 4).toUpperCase()}
          </div>
          <div>
            <div className="text-text-secondary flex items-center gap-2 text-sm">
              {formatAddress(userWalletAddress || "")}
              <CopyButton text={userWalletAddress || ""} />
            </div>
          </div>
        </div>

        <Divider className="bg-border-primary my-4" />

        <Descriptions
          column={1}
          styles={{
            label: { color: "#848e9c", fontWeight: 500 },
            content: { color: "#eaecef" },
          }}
        >
          <Descriptions.Item label={t("wallet.walletAddress")}>
            <div className="flex items-center gap-2">
              {userWalletAddress}
              <CopyButton text={userWalletAddress || ""} />
            </div>
          </Descriptions.Item>
          <Descriptions.Item label="Agent 钱包地址">
            <div className="flex items-center gap-2">
              {walletAddress || "-"}
              {walletAddress && <CopyButton text={walletAddress} />}
            </div>
          </Descriptions.Item>
          <Descriptions.Item label={t("wallet.accountType")}>
            {t("wallet.web3Wallet")}
          </Descriptions.Item>
          <Descriptions.Item label={t("wallet.status")}>
            <span className="text-[#0ecb81]">{t("wallet.connected")}</span>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* API设置 */}
      <Card
        className="!border-btn-default mb-4! !bg-[#1e2329] sm:mb-6!"
        size={isMobile ? "small" : "default"}
        styles={{ body: { padding: isMobile ? "16px" : "24px" } }}
      >
        <div className="mb-4 flex items-center gap-2">
          <KeyOutlined className="text-primary text-base sm:text-lg" />
          <h2 className="text-text-primary m-0 text-base font-semibold sm:text-lg">
            {t("settings.apiSettings")}
          </h2>
        </div>

        <div className="mb-4">
          <label className="text-text-secondary mb-2 block text-sm font-medium">
            {t("settings.apiKey")}
          </label>
          <Input.Password
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder={t("settings.enterApiKey")}
            className="[&_.ant-input]:bg-bg-secondary [&_.ant-input]:text-text-primary [&_.ant-input]:border-border-primary"
            size={isMobile ? "middle" : "large"}
          />
        </div>

        <Alert
          message={t("settings.apiKeyWarning")}
          type="warning"
          showIcon
          className="[&_.ant-alert-message]:text-text-secondary bg-btn-default border-[#3a3f47]"
        />
      </Card>

      {/* 跟单设置 */}
      <Card
        className="bg-bg-tertiary border-border-primary mb-6!"
        styles={{ body: { padding: "24px" } }}
      >
        <div className="mb-4 flex items-center gap-2">
          <ApiOutlined className="text-primary text-lg" />
          <h2 className="text-text-primary m-0 text-lg font-semibold">
            {t("settings.copyTradingSettings")}
          </h2>
        </div>

        <div>
          <label className="text-text-secondary mb-2 block text-sm font-medium">
            {t("settings.defaultCopyRatio")}
          </label>
          <InputNumber
            value={copyRatio}
            onChange={value => setCopyRatio(value || 100)}
            min={1}
            max={200}
            addonAfter="%"
            className="[&_.ant-input-number-input]:bg-bg-secondary [&_.ant-input-number-input]:text-text-primary [&_.ant-input-number-group-addon]:bg-bg-secondary [&_.ant-input-number-group-addon]:text-text-secondary [&_.ant-input-number-group-addon]:border-border-primary w-full"
            size="large"
          />
          <p className="text-text-tertiary mt-2 text-xs">
            {t("settings.defaultCopyRatioDesc")}
          </p>
        </div>
      </Card>

      {/* 通知设置 */}
      <Card
        className="!border-btn-default mb-4! !bg-[#1e2329] sm:mb-6!"
        size={isMobile ? "small" : "default"}
        styles={{ body: { padding: isMobile ? "16px" : "24px" } }}
      >
        <div className="mb-4 flex items-center gap-2">
          <BellOutlined className="text-primary text-base sm:text-lg" />
          <h2 className="text-text-primary m-0 text-base font-semibold sm:text-lg">
            {t("settings.notificationSettings")}
          </h2>
        </div>

        <div className="space-y-4">
          {/* 仓位变化提醒 */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-text-primary mb-1 text-sm font-medium">
                {t("settings.positionChangeAlert")}
              </div>
              <div className="text-text-tertiary text-xs">
                {t("settings.positionChangeAlertDesc")}
              </div>
            </div>
            <Switch
              checked={positionAlert}
              onChange={setPositionAlert}
              className="[&.ant-switch-checked]:bg-primary"
            />
          </div>

          <Divider className="bg-border-primary my-3" />

          {/* 策略执行提醒 */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-text-primary mb-1 text-sm font-medium">
                {t("settings.strategyExecutionAlert")}
              </div>
              <div className="text-text-tertiary text-xs">
                {t("settings.strategyExecutionAlertDesc")}
              </div>
            </div>
            <Switch
              checked={strategyAlert}
              onChange={setStrategyAlert}
              className="[&.ant-switch-checked]:bg-primary"
            />
          </div>

          <Divider className="bg-border-primary my-3" />

          {/* 达到盈利目标提醒 */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-text-primary mb-1 text-sm font-medium">
                {t("settings.profitTargetAlert")}
              </div>
              <div className="text-text-tertiary text-xs">
                {t("settings.profitTargetAlertDesc")}
              </div>
            </div>
            <Switch
              checked={profitAlert}
              onChange={setProfitAlert}
              className="[&.ant-switch-checked]:bg-primary"
            />
          </div>
        </div>

        <Divider className="bg-border-primary my-4" />

        <Alert
          message={t("settings.importantNotice")}
          description={t("settings.importantNoticeDesc")}
          type="warning"
          showIcon
          className="[&_.ant-alert-message]:text-text-primary [&_.ant-alert-description]:text-text-secondary bg-bg-tertiary border-btn-default"
        />
      </Card>
    </div>
  );
}
