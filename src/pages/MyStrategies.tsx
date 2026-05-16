import { Button, Empty, Tag, Spin, Table, App, Popconfirm } from "antd";
import { useTranslation } from "react-i18next";
import type { ColumnsType } from "antd/es/table";
import {
  RobotOutlined,
  ReloadOutlined,
  PlusOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { useState, useEffect } from "react";
import CreateStrategyModal from "@/components/business/CreateStrategyModal";
import { isMobileDevice } from "@/utils";
import {
  useStrategyList,
  useCancelStrategy,
  type StrategyData,
} from "@/services/api";
import { formatAmount } from "@/utils/format";
import { PRICE_COLORS } from "@/utils/colors";

export default function MyStrategies() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(isMobileDevice());
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  // 获取策略列表数据
  const { data: strategiesData, isLoading, refetch } = useStrategyList();
  const cancelStrategyMutation = useCancelStrategy();
  const strategies = strategiesData ?? [];

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isMobileDevice());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 获取策略状态信息
  const getStrategyStatusInfo = (status: string) => {
    const statusMap: Record<
      string,
      { text: string; color: string; icon: React.ReactNode }
    > = {
      0: {
        text: t("strategy.statusCanceled"),
        color: PRICE_COLORS.down,
        icon: <CloseCircleOutlined />,
      },
      1: {
        text: t("strategy.statusInProgress"),
        color: PRICE_COLORS.up,
        icon: <SyncOutlined spin />,
      },
      2: {
        text: t("strategy.statusTriggered"),
        color: PRICE_COLORS.primary,
        icon: <ClockCircleOutlined />,
      },
      3: {
        text: t("strategy.statusCompleted"),
        color: PRICE_COLORS.up,
        icon: <CheckCircleOutlined />,
      },
    };
    return (
      statusMap[status] || {
        text: status,
        color: PRICE_COLORS.noChange,
        icon: <ClockCircleOutlined />,
      }
    );
  };

  // 获取交易状态信息
  const getTradeStatusInfo = (status: string) => {
    const statusMap: Record<
      string,
      { text: string; color: string; icon: React.ReactNode }
    > = {
      1: {
        text: t("strategy.tradeWaiting"),
        color: PRICE_COLORS.noChange,
        icon: <ClockCircleOutlined />,
      },
      2: {
        text: t("strategy.tradeSuccess"),
        color: PRICE_COLORS.up,
        icon: <CheckCircleOutlined />,
      },
      3: {
        text: t("strategy.tradeFailed"),
        color: PRICE_COLORS.down,
        icon: <CloseCircleOutlined />,
      },
    };
    return (
      statusMap[status] || {
        text: status,
        color: PRICE_COLORS.noChange,
        icon: <ClockCircleOutlined />,
      }
    );
  };

  // 获取交易方向信息
  const getTradeSideInfo = (side: string) => {
    return side == "1"
      ? { text: t("trading.buy"), color: PRICE_COLORS.up }
      : { text: t("trading.sell"), color: PRICE_COLORS.down };
  };

  const getTriggerActionColor = (action: string) => {
    // 开多/平空 -> 涨色，开空/平多 -> 跌色
    if (action == "1" || action == "4") {
      return PRICE_COLORS.up;
    }
    if (action == "2" || action == "3") {
      return PRICE_COLORS.down;
    }
    return "default";
  };

  // 获取监控行为描述
  const getTriggerActionText = (action: string) => {
    const actionMap: Record<string, string> = {
      "1": t("strategy.actionOpenLong"),
      "2": t("strategy.actionOpenShort"),
      "3": t("strategy.actionCloseLong"),
      "4": t("strategy.actionCloseShort"),
    };
    return actionMap[action] || action;
  };

  // 表格列定义
  const columns: ColumnsType<StrategyData> = [
    {
      title: t("strategy.strategyName"),
      dataIndex: "name",
      key: "name",
      width: 150,
      fixed: isMobile ? false : "left",
      render: (name: string, record) => (
        <div className="flex items-center gap-2">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: "#2b3139", color: "#e8b36f" }}
          >
            <RobotOutlined />
          </div>
          <div className="min-w-0">
            <div className="truncate font-medium text-white">{name}</div>
            <div className="text-xs text-gray-400">{record.coin}</div>
          </div>
        </div>
      ),
    },
    {
      title: t("strategy.monitorWallet"),
      dataIndex: "whale_address",
      key: "whale_address",
      width: 200,
      render: (address: string, record: any) => (
        <div>
          <a
            href={`/trader/${address}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary! font-mono text-sm underline! transition-colors"
          >
            {address.slice(0, 6)}...{address.slice(-4)}
          </a>
          {record.remark && (
            <div className="text-text-tertiary ms-2 text-xs">
              ({record.remark})
            </div>
          )}
        </div>
      ),
    },
    {
      title: t("strategy.triggerCondition"),
      dataIndex: "whale_trigger_action",
      key: "whale_trigger_action",
      width: 130,
      render: (action: string) => (
        <Tag color={getTriggerActionColor(action)}>
          {getTriggerActionText(action)}
        </Tag>
      ),
    },
    {
      title: t("strategy.tradeDirection"),
      dataIndex: "trade_side",
      key: "trade_side",
      width: 130,
      render: (side: string) => {
        const sideInfo = getTradeSideInfo(side);
        return <Tag color={sideInfo.color}>{sideInfo.text}</Tag>;
      },
    },
    {
      title: t("strategy.tradeAmount"),
      dataIndex: "trade_size",
      key: "trade_size",
      width: 120,
      render: (size: string) => formatAmount(parseFloat(size), "en-US", 4),
    },
    {
      title: t("strategy.tradeStatus"),
      dataIndex: "trade_status",
      key: "trade_status",
      width: 120,
      render: (status: string) => {
        const statusInfo = getTradeStatusInfo(status);
        return (
          <Tag icon={statusInfo.icon} color={statusInfo.color}>
            {statusInfo.text}
          </Tag>
        );
      },
    },
    {
      title: t("strategy.strategyStatus"),
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (status: string) => {
        const statusInfo = getStrategyStatusInfo(status);
        return (
          <Tag icon={statusInfo.icon} color={statusInfo.color}>
            {statusInfo.text}
          </Tag>
        );
      },
    },
    {
      title: t("strategy.createdTime"),
      dataIndex: "created",
      key: "created",
      width: 180,
      render: (created: string) => (
        <span className="text-sm text-gray-400">
          {new Date(created).toLocaleString()}
        </span>
      ),
    },
    {
      title: t("common.action"),
      key: "action",
      fixed: isMobile ? false : "right",
      width: 120,
      render: (_, record) =>
        record.status === 1 ? (
          <Popconfirm
            title={t("strategy.cancelConfirm")}
            okText={t("common.confirm")}
            cancelText={t("common.cancel")}
            onConfirm={async () => {
              try {
                const id = String(record.id);
                setCancelingId(id);
                await cancelStrategyMutation.mutateAsync({ id });
                message.success(t("strategy.cancelSuccess"));
                refetch();
              } catch (error) {
                // 错误已由 API 统一处理
              } finally {
                setCancelingId(null);
              }
            }}
          >
            <Button
              size="small"
              danger
              loading={cancelingId === String(record.id)}
            >
              {t("strategy.cancelStrategy")}
            </Button>
          </Popconfirm>
        ) : (
          <span className="text-xs text-gray-500">
            {t("strategy.noAction")}
          </span>
        ),
    },
  ];

  return (
    <div className="container mx-auto min-h-screen max-w-7xl px-4 py-4 sm:py-6">
      {/* 页面标题 */}
      <div className="mb-4 flex items-center justify-between gap-3 md:mb-6">
        <div className="flex items-center gap-2 md:gap-3">
          <RobotOutlined className="text-primary text-xl md:text-2xl" />
          <div>
            <h1 className="text-text-primary m-0 text-xl font-bold sm:text-2xl">
              {t("wallet.myStrategies")}
            </h1>
            <p className="m-0 text-xs text-gray-400 sm:text-sm">
              {t("strategy.manageDescription")}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsModalOpen(true)}
            size={isMobile ? "small" : "middle"}
          >
            {!isMobile && t("strategy.createStrategy")}
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => refetch()}
            loading={isLoading}
            size={isMobile ? "small" : "middle"}
          >
            {!isMobile && t("common.refresh")}
          </Button>
        </div>
      </div>

      {/* 创建策略弹窗 */}
      <CreateStrategyModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          refetch();
        }}
      />

      {/* 策略列表 */}
      <div className="border-btn-default rounded-lg border bg-[#1e2329]">
        <Spin spinning={isLoading}>
          <Table
            columns={columns}
            dataSource={Array.isArray(strategies) ? strategies : []}
            rowKey="id"
            scroll={{ x: isMobile ? 1200 : true }}
            rowClassName={() => "hover:bg-[#1f2a33] transition-colors"}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: total => t("wallet.totalRecords", { count: total }),
            }}
            locale={{
              emptyText: (
                <div className="py-12">
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      <span className="text-text-secondary">
                        {t("wallet.noStrategies")}
                      </span>
                    }
                  />
                </div>
              ),
            }}
          />
        </Spin>
      </div>
    </div>
  );
}
