import {
  Card,
  Input,
  Button,
  Divider,
  Statistic,
  Row,
  Col,
  Table,
  Empty,
  App,
} from "antd";
import {
  GiftOutlined,
  CopyOutlined,
  ShareAltOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useAccount } from "wagmi";
import { useState, useEffect } from "react";
import type { ColumnsType } from "antd/es/table";
import { formatAddress } from "@/utils/format";
import { isMobileDevice } from "@/utils";

interface InviteRecord {
  key: string;
  invitee: string;
  joinDate: string;
  tradingVolume: number;
  commission: number;
  status: "active" | "inactive";
}

export default function InviteRewards() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { address } = useAccount();
  const [isMobile, setIsMobile] = useState(isMobileDevice());

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 生成邀请链接
  const inviteLink = address ? `${window.location.origin}/?ref=${address}` : "";

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      message.success(t("wallet.inviteLinkCopied"));
    } catch (error) {
      message.error(t("common.copyFailed"));
    }
  };

  // 模拟数据 - 实际应从 API 获取
  const stats = {
    totalInvites: 0,
    activeInvites: 0,
    totalCommission: 0,
    pendingCommission: 0,
  };

  const inviteRecords: InviteRecord[] = [];

  const columns: ColumnsType<InviteRecord> = [
    {
      title: t("wallet.invitee"),
      dataIndex: "invitee",
      key: "invitee",
      render: (address: string) => (
        <span className="text-text-primary">{formatAddress(address)}</span>
      ),
    },
    {
      title: t("wallet.joinDate"),
      dataIndex: "joinDate",
      key: "joinDate",
      render: (date: string) => (
        <span className="text-text-secondary phone:text-sm text-xs">
          {date}
        </span>
      ),
    },
    {
      title: t("wallet.tradingVolume"),
      dataIndex: "tradingVolume",
      key: "tradingVolume",
      align: "right",
      render: (volume: number) => (
        <span className="text-text-primary">${volume.toLocaleString()}</span>
      ),
    },
    {
      title: t("wallet.commission"),
      dataIndex: "commission",
      key: "commission",
      align: "right",
      render: (commission: number) => (
        <span className="text-[#0ecb81]">${commission.toFixed(2)}</span>
      ),
    },
    {
      title: t("wallet.status"),
      dataIndex: "status",
      key: "status",
      align: "center",
      render: (status: "active" | "inactive") => (
        <span
          className={
            status === "active" ? "text-[#0ecb81]" : "text-text-secondary"
          }
        >
          {status === "active" ? t("wallet.active") : t("wallet.inactive")}
        </span>
      ),
    },
  ];

  return (
    <div className="container mx-auto min-h-screen max-w-7xl px-4 py-4 sm:py-6">
      <div className="phone:mb-6 mb-4 flex items-center gap-3">
        <GiftOutlined className="text-primary text-xl sm:text-2xl" />
        <h1 className="text-text-primary m-0 text-xl font-bold sm:text-2xl">
          {t("wallet.inviteRewards")}
        </h1>
      </div>

      {/* 邀请链接卡片 */}
      <Card
        className="!border-btn-default mb-4! !bg-[#1e2329] sm:mb-6!"
        size={isMobile ? "small" : "default"}
        styles={{ body: { padding: isMobile ? "16px" : "32px" } }}
      >
        <div className="mb-4">
          <h3 className="text-text-primary mb-2 text-lg font-semibold">
            {t("wallet.yourInviteLink")}
          </h3>
          <p className="text-text-secondary text-sm">
            {t("wallet.inviteLinkDesc")}
          </p>
        </div>
        <div className="flex gap-2">
          <Input
            value={inviteLink}
            readOnly
            className="bg-bg-secondary text-text-primary border-border-primary"
          />
          <Button
            icon={<CopyOutlined />}
            onClick={handleCopyLink}
            style={{
              background: "#e8b36f",
              borderColor: "#e8b36f",
              color: "#181a20",
            }}
          >
            {t("wallet.copyLink")}
          </Button>
          <Button
            icon={<ShareAltOutlined />}
            style={{
              borderColor: "#e8b36f",
              color: "#e8b36f",
            }}
          >
            {t("wallet.share")}
          </Button>
        </div>

        <Divider className="bg-border-primary my-6" />

        {/* 统计数据 */}
        <Row gutter={[24, 8]}>
          <Col xs={24} sm={12} lg={6}>
            <Statistic
              title={
                <span className="text-text-secondary phone:text-sm text-xs">
                  {t("wallet.totalInvites")}
                </span>
              }
              value={stats.totalInvites}
              valueStyle={{ color: "#eaecef" }}
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Statistic
              title={
                <span className="text-text-secondary phone:text-sm text-xs">
                  {t("wallet.activeInvites")}
                </span>
              }
              value={stats.activeInvites}
              valueStyle={{ color: "#0ecb81" }}
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Statistic
              title={
                <span className="text-text-secondary phone:text-sm text-xs">
                  {t("wallet.totalCommission")}
                </span>
              }
              value={stats.totalCommission}
              prefix="$"
              precision={2}
              valueStyle={{ color: "#e8b36f" }}
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Statistic
              title={
                <span className="text-text-secondary phone:text-sm text-xs">
                  {t("wallet.pendingCommission")}
                </span>
              }
              value={stats.pendingCommission}
              prefix="$"
              precision={2}
              valueStyle={{ color: "#eaecef" }}
            />
          </Col>
        </Row>
      </Card>

      {/* 邀请记录表格 */}
      <Card
        className="!border-btn-default mb-4! !bg-[#1e2329] sm:mb-6!"
        size={isMobile ? "small" : "default"}
        title={
          <span className="text-text-primary">{t("wallet.inviteRecords")}</span>
        }
        styles={{ body: { padding: isMobile ? "16px" : "24px" } }}
      >
        {inviteRecords.length === 0 ? (
          <Empty
            description={
              <span className="text-text-secondary phone:text-sm text-xs">
                {t("wallet.noInviteRecords")}
              </span>
            }
            className="py-12"
          />
        ) : (
          <Table
            columns={columns}
            dataSource={inviteRecords}
            pagination={{ pageSize: 10 }}
            className="[&_.ant-table-thead_.ant-table-cell]:bg-bg-secondary [&_.ant-table-thead_.ant-table-cell]:text-text-secondary [&_.ant-table-tbody_.ant-table-cell]:bg-bg-tertiary [&_.ant-table-tbody_.ant-table-cell]:border-border-primary [&_.ant-table]:bg-transparent"
          />
        )}
      </Card>
    </div>
  );
}
