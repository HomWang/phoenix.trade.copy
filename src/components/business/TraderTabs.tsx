import { Tabs, Table, Radio, Spin } from "antd";
import {
  TableOutlined,
  AppstoreOutlined,
  ArrowUpOutlined,
} from "@ant-design/icons";
import type { ColumnsType, TableProps } from "antd/es/table";
import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useState } from "react";
import { COLORS } from "@/constants";
import { usePositions } from "@/services/trader";
import { formatAmount, formatPrice } from "@/utils";
import { SpotCards } from "./TraderTabs/SpotCards";
import { PerpetualCards } from "./TraderTabs/PerpetualCards";
import { UserFillCards } from "./TraderTabs/UserFillCards";
import { LedgerCards } from "./TraderTabs/LedgerCards";
import { OpenOrderCards } from "./TraderTabs/OpenOrderCards";
import { OrderHistoryCards } from "./TraderTabs/OrderHistoryCards";
import { CompletedCards } from "./TraderTabs/CompletedCards";
import { FundingCards } from "./TraderTabs/FundingCards";
import { TwapSliceCards } from "./TraderTabs/TwapSliceCards";
import OneClickCopyButton from "./OneClickCopyButton";
import CreateStrategyButton from "./CreateStrategyButton";
import {
  useUserFills,
  useUserNonFundingLedger,
  useHistoricalOrders,
  useUserTwapSliceFills,
} from "@/services/hyperliquid";

interface TraderTabsProps {
  userAddress: string;
  webData2?: any;
  twapSliceFills?: any;
  userFundings?: any;
}

interface PositionData {
  key: string;
  coin: string;
  side: "long" | "short"; // 持仓方向
  positionValue: number;
  unrealizedPnl: number;
  entryPrice: number;
  markPrice: number;
  liquidationPrice: number | null;
  margin: number;
  funding: number;
  stopLoss: string;
  leverage: number; // 杠杆倍数
  leverageType: "cross" | "isolated"; // 全仓或逐仓
}

interface SpotBalanceData {
  key: string;
  coin: string;
  total: number; // 总余额
  hold: number; // 冻结金额
  available: number; // 可用余额
  entryNtl: number; // 入场价值
}

interface OpenOrderData {
  key: string;
  time: number; // 时间戳
  coin: string;
  side: "long" | "short"; // 持仓方向
  value: number; // 价值
  quantity: number; // 数量
  price: number; // 价格
  triggerCondition: string; // 触发条件
  status: string; // 状态
  orderId: string; // 订单ID
  orderIds?: string[]; // 子订单ID列表（用于展开）
  rawData?: any; // 原始数据
}

interface UserFillData {
  key: string;
  time: number; // 时间戳
  coin: string;
  action: string; // 行为（买入/卖出/开多/开空等）
  quantity: number; // 数量
  startPosition: number; // 起始仓位
  price: number; // 价格
  closedPnl: number; // 已平盈亏
  fee: number; // 费用
  tid: string; // 交易ID
  hash?: string; // 交易哈希
}

interface LedgerUpdateData {
  key: string;
  time: number; // 时间戳
  type: string; // 类型
  value: number; // 价值
  amount: string; // 金额
  hash: string; // 交易哈希
  rawData?: any; // 原始数据
}

interface OrderHistoryData {
  key: string;
  time: number; // 时间戳
  coin: string;
  side: "long" | "short"; // 持仓方向
  orderType: string; // 订单类型
  quantity: number; // 数量
  price: number; // 价格
  filledQuantity: number; // 已成交数量
  status: string; // 状态
  orderId: string; // 订单ID
  rawData?: any; // 原始数据
}

interface TwapSliceFillData {
  key: string;
  time: number; // 时间戳
  coin: string;
  side: "long" | "short"; // 持仓方向
  value: number; // 价值
  quantity: number; // 数量
  price: number; // 价格
  closedPnl: number; // 已平盈亏
  fee: number; // 费用
  orderId: string; // 订单ID
  twapId: number; // TWAP ID
  rawData?: any; // 原始数据
}

interface FundingData {
  key: string;
  time: number; // 时间戳
  coin: string;
  direction: "long" | "short"; // 持仓方向
  positionSize: number; // 持仓大小
  fundingFee: number; // 资金费用
  fundingRate: number; // 资金费率
}

// 已完成订单数据接口(来自API)
interface CompletedPositionData {
  key: string;
  symbol: string; // 交易对
  direction: "long" | "short"; // 方向
  size: string; // 持仓量
  open_price: string; // 开仓价格
  close_price: string; // 平仓价格
  start_time: number; // 开仓时间
  end_time: number; // 平仓时间
  total_fee: string; // 手续费
  profit: string; // 收益
}

/**
 * 交易者详情标签页组件
 * 包含持仓、订单、交易历史等信息
 */
export default function TraderTabs({
  userAddress,
  webData2,
  twapSliceFills,
  userFundings,
}: TraderTabsProps) {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language.startsWith("zh") ? i18n.language : "en-US";

  // 视图模式状态 - 从本地存储读取
  const [viewMode, setViewMode] = useState<"table" | "card">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("traderTabsViewMode");
      return (saved as "table" | "card") || "table";
    }
    return "table";
  });

  // 返回顶部按钮显示状态
  const [showBackTop, setShowBackTop] = useState(false);

  // 保存视图模式到本地存储
  const handleViewModeChange = (mode: "table" | "card") => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      localStorage.setItem("traderTabsViewMode", mode);
    }
  };

  // 监听滚动显示/隐藏返回顶部按钮
  useEffect(() => {
    const handleScroll = () => {
      // 当滚动超过 300px 时显示按钮
      setShowBackTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // 返回顶部函数
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // 从 webData2 中提取数据
  const spotBalances = webData2?.spotState?.balances ?? [];
  const perpetualPositions = webData2?.clearinghouseState?.assetPositions ?? [];
  const openOrders = webData2?.openOrders ?? [];

  // 移动端检测状态
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 使用 react-query hooks 获取数据
  const { data: userFills = [], isLoading: isLoadingFills } = useUserFills(
    userAddress
  ) as { data: any[]; isLoading: boolean };

  const { data: ledgerUpdates = [], isLoading: isLoadingLedger } =
    useUserNonFundingLedger(userAddress) as {
      data: any[];
      isLoading: boolean;
    };

  const { data: orderHistory = [], isLoading: isLoadingOrderHistory } =
    useHistoricalOrders(userAddress) as { data: any[]; isLoading: boolean };

  const { data: twapSliceFillsData = [], isLoading: isLoadingTwap } =
    useUserTwapSliceFills(userAddress) as { data: any[]; isLoading: boolean };

  // 资金费率历史状态
  const [fundingHistoryData, setFundingHistoryData] = useState<any[]>([]);

  // 使用 react-query 优化的持仓数据查询
  const { data: completedPositions = [], isLoading: isLoadingCompleted } =
    usePositions(userAddress);

  // 分页状态
  const [spotPageSize, setSpotPageSize] = useState(10);
  const [perpetualPageSize, setPerpetualPageSize] = useState(10);
  const [openOrdersPageSize, setOpenOrdersPageSize] = useState(10);
  const [recentTradesPageSize, setRecentTradesPageSize] = useState(10);
  const [completedOrdersPageSize, setCompletedOrdersPageSize] = useState(10);
  const [fundingPageSize, setFundingPageSize] = useState(10);
  const [orderHistoryPageSize, setOrderHistoryPageSize] = useState(10);
  const [twapPageSize, setTwapPageSize] = useState(10);
  const [depositsPageSize, setDepositsPageSize] = useState(10);

  // 处理 WebSocket 接收到的资金费率历史数据
  useEffect(() => {
    if (!userFundings?.fundings) return;

    // 直接使用 WebSocket 返回的数据
    setFundingHistoryData(userFundings.fundings || []);
  }, [userFundings]);

  // 转换现货余额数据为表格格式
  const spotTableData: SpotBalanceData[] = useMemo(() => {
    return spotBalances.map((balance: any, index: number) => {
      const total = parseFloat(balance.total);
      const hold = parseFloat(balance.hold);

      return {
        key: `${balance.coin}-${index}`,
        coin: balance.coin,
        total: total,
        hold: hold,
        available: total - hold,
        entryNtl: parseFloat(balance.entryNtl || "0"),
      };
    });
  }, [spotBalances]);

  // 获取唯一的币种列表用于筛选（现货）
  const spotUniqueCoins = useMemo(() => {
    const coins = [...new Set(spotTableData.map(item => item.coin))];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [spotTableData]);

  // 转换挂单数据为表格格式
  const openOrderTableData: OpenOrderData[] = useMemo(() => {
    return openOrders.map((order: any) => {
      const sz = parseFloat(order.sz);
      const limitPx = parseFloat(order.limitPx);

      return {
        key: String(order.oid),
        time: order.timestamp,
        coin: order.coin,
        side: order.side === "A" ? "long" : "short",
        value: Math.abs(sz * limitPx),
        quantity: Math.abs(sz),
        price: limitPx,
        triggerCondition: order.isTrigger
          ? `${order.triggerCondition} @ $${formatPrice(parseFloat(order.triggerPx), i18n.language, 2)}`
          : order.orderType || "-",
        status: order.reduceOnly ? "reduce-only" : "open",
        orderId: String(order.oid),
        orderIds:
          order.children && order.children.length > 0
            ? order.children.map((child: any) => String(child.oid || child))
            : undefined,
        rawData: order,
      };
    });
  }, [openOrders]);

  // 获取唯一的币种列表用于筛选（挂单）
  const openOrderUniqueCoins = useMemo(() => {
    const coins = [...new Set(openOrderTableData.map(item => item.coin))];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [openOrderTableData]);

  // 转换永续合约持仓数据为表格格式
  const perpetualTableData: PositionData[] = useMemo(() => {
    // 获取标记价映射
    const assetCtxs = webData2?.assetCtxs ?? [];
    const markPriceMap = new Map<string, number>();

    assetCtxs.forEach((ctx: any, index: number) => {
      const coin = webData2?.meta?.universe?.[index]?.name;
      if (coin && ctx.markPx) {
        markPriceMap.set(coin, parseFloat(ctx.markPx));
      }
    });

    return perpetualPositions.map((position: any, index: number) => {
      const pos = position.position;
      const szi = parseFloat(pos.szi);
      const positionValue = parseFloat(pos.positionValue);
      const margin = parseFloat(pos.marginUsed);
      // 计算杠杆倍数 = 持仓价值 / 保证金
      const leverage = margin > 0 ? positionValue / margin : 0;
      // 获取杠杆类型，默认为全仓
      const leverageType = pos.leverageType || "cross";

      return {
        key: `${pos.coin}-${index}`,
        coin: pos.coin,
        side: szi > 0 ? "long" : "short", // 根据 szi 判断方向：正数为多，负数为空
        positionValue,
        unrealizedPnl: parseFloat(pos.unrealizedPnl),
        entryPrice: parseFloat(pos.entryPx),
        markPrice: markPriceMap.get(pos.coin) ?? 0,
        liquidationPrice: pos.liquidationPx
          ? parseFloat(pos.liquidationPx)
          : null,
        margin,
        funding: parseFloat(pos.cumFunding?.sinceOpen ?? "0"),
        stopLoss: "-", // 止盈止损需要从其他数据源获取
        leverage, // 杠杆倍数
        leverageType, // 全仓或逐仓
      };
    });
  }, [perpetualPositions, webData2]);

  // 获取唯一的币种列表用于筛选（永续合约）
  const perpetualUniqueCoins = useMemo(() => {
    const coins = [...new Set(perpetualTableData.map(item => item.coin))];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [perpetualTableData]);

  // 定义现货余额表格列
  const spotColumns: ColumnsType<SpotBalanceData> = [
    {
      title: t("traderTabs.coin"),
      dataIndex: "coin",
      key: "coin",
      filters: spotUniqueCoins,
      onFilter: (value, record) => record.coin === value,
      filterSearch: true,
      width: 100,
      render: text => <span className="font-semibold">{text}</span>,
    },
    {
      title: t("traderTabs.total"),
      dataIndex: "total",
      key: "total",
      sorter: (a, b) => a.total - b.total,
      defaultSortOrder: "descend",
      width: 140,
      render: value => <span>{formatAmount(value, i18n.language, 8)}</span>,
    },
    {
      title: t("traderTabs.available"),
      dataIndex: "available",
      key: "available",
      sorter: (a, b) => a.available - b.available,
      width: 140,
      render: value => (
        <span style={{ color: COLORS.POSITIVE }}>
          {formatAmount(value, i18n.language, 8)}
        </span>
      ),
    },
    {
      title: t("traderTabs.hold"),
      dataIndex: "hold",
      key: "hold",
      sorter: (a, b) => a.hold - b.hold,
      width: 140,
      render: value => <span>{formatAmount(value, i18n.language, 8)}</span>,
    },
    {
      title: t("traderTabs.entryValue"),
      dataIndex: "entryNtl",
      key: "entryNtl",
      sorter: (a, b) => a.entryNtl - b.entryNtl,
      width: 140,
      render: value =>
        value > 0 ? <span>${formatAmount(value, i18n.language, 2)}</span> : "-",
    },
  ];

  const handleSpotTableChange: TableProps<SpotBalanceData>["onChange"] = (
    pagination,
    filters,
    sorter
  ) => {
    if (pagination.pageSize) {
      setSpotPageSize(pagination.pageSize);
    }
  };

  // 定义永续合约持仓表格列
  const perpetualColumns: ColumnsType<PositionData> = [
    {
      title: t("traderTabs.coin"),
      dataIndex: "coin",
      key: "coin",
      filters: perpetualUniqueCoins,
      onFilter: (value, record) => record.coin === value,
      filterSearch: true,
      width: 180,
      render: (text, record) => (
        <span className="flex items-center gap-1 font-semibold">
          <span
            className="flex h-4 items-center rounded-sm px-1 text-white"
            style={{
              backgroundColor:
                record.side === "long" ? COLORS.BUY : COLORS.SELL,
            }}
          >
            {record.side === "long"
              ? t("traderTabs.buy")
              : t("traderTabs.sell")}
          </span>
          <span className="ms-1">{text}</span>
          <span className="text-xs text-gray-400">
            {record.leverage.toFixed(1)}x
          </span>
          <span className="rounded-sm bg-gray-700 px-1 text-[10px] text-gray-300">
            {t(`traderTabs.${record.leverageType}`)}
          </span>
        </span>
      ),
    },
    {
      title: t("traderTabs.positionValue"),
      dataIndex: "positionValue",
      key: "positionValue",
      sorter: (a, b) => a.positionValue - b.positionValue,
      defaultSortOrder: "descend",
      width: 140,
      render: value => (
        <span className={value >= 0 ? "text-green-600" : "text-red-600"}>
          ${formatAmount(Math.abs(value), i18n.language, 2)}
        </span>
      ),
    },
    {
      title: t("traderTabs.unrealizedPnl"),
      dataIndex: "unrealizedPnl",
      key: "unrealizedPnl",
      sorter: (a, b) => a.unrealizedPnl - b.unrealizedPnl,
      width: 140,
      render: value => (
        <span
          className="font-semibold"
          style={{ color: value >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE }}
        >
          {value >= 0 ? "+" : ""}${formatAmount(value, i18n.language, 2)}
        </span>
      ),
    },
    {
      title: t("traderTabs.entryPrice"),
      dataIndex: "entryPrice",
      key: "entryPrice",
      sorter: (a, b) => a.entryPrice - b.entryPrice,
      width: 120,
      render: value => `$${formatPrice(value, i18n.language, 2)}`,
    },
    {
      title: t("traderTabs.markPrice"),
      dataIndex: "markPrice",
      key: "markPrice",
      sorter: (a, b) => a.markPrice - b.markPrice,
      width: 120,
      render: value =>
        value > 0 ? `$${formatPrice(value, i18n.language, 2)}` : "-",
    },
    {
      title: t("traderTabs.liquidationPrice"),
      dataIndex: "liquidationPrice",
      key: "liquidationPrice",
      sorter: (a, b) => (a.liquidationPrice ?? 0) - (b.liquidationPrice ?? 0),
      width: 120,
      render: value =>
        value ? (
          <span className="text-red-500">
            ${formatPrice(value, i18n.language, 2)}
          </span>
        ) : (
          "-"
        ),
    },
    {
      title: t("traderTabs.margin"),
      dataIndex: "margin",
      key: "margin",
      sorter: (a, b) => a.margin - b.margin,
      width: 120,
      render: value => `$${formatAmount(value, i18n.language, 2)}`,
    },
    {
      title: t("traderTabs.funding"),
      dataIndex: "funding",
      key: "funding",
      sorter: (a, b) => a.funding - b.funding,
      width: 120,
      render: value => {
        // cumFunding 负号表示收到资金（盈利），正号表示支付资金（亏损）
        const displayValue = -value;
        return (
          <span
            style={{
              color: displayValue >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE,
            }}
          >
            {displayValue >= 0 ? "+" : ""}$
            {formatAmount(Math.abs(displayValue), i18n.language, 2)}
          </span>
        );
      },
    },
    {
      title: t("traderTabs.stopLoss"),
      dataIndex: "stopLoss",
      key: "stopLoss",
      width: 100,
      render: text => <span className="text-gray-400">{text}</span>,
    },
    {
      title: t("common.actions"),
      key: "actions",
      width: isMobile ? 100 : 280,
      render: (_, record) => (
        <div className="flex items-center gap-2">
          <OneClickCopyButton
            size="small"
            coin={record.coin}
            side={record.side}
            currentPrice={record.markPrice}
            onSuccess={() => {
              // 可选:刷新数据
            }}
          />
          <CreateStrategyButton
            size="small"
            variant="secondary"
            prefilledData={{
              type: "address",
              traderAddress: userAddress,
              symbol: record.coin,
              side: record.side,
              markPrice: record.markPrice,
            }}
          />
        </div>
      ),
    },
  ];

  const handlePerpetualTableChange: TableProps<PositionData>["onChange"] = (
    pagination,
    filters,
    sorter
  ) => {
    if (pagination.pageSize) {
      setPerpetualPageSize(pagination.pageSize);
    }
  };

  // 定义挂单表格列
  const openOrderColumns: ColumnsType<OpenOrderData> = [
    {
      title: t("traderTabs.time"),
      dataIndex: "time",
      key: "time",
      sorter: (a, b) => a.time - b.time,
      defaultSortOrder: "descend",
      width: 100,
      render: timestamp => {
        const date = new Date(timestamp);
        return date.toLocaleString(dateLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      },
    },
    {
      title: t("traderTabs.coin"),
      dataIndex: "coin",
      key: "coin",
      filters: openOrderUniqueCoins,
      onFilter: (value, record) => record.coin === value,
      filterSearch: true,
      width: 80,
      render: (text, record) => (
        <span className="flex items-center gap-1 font-semibold">
          <span
            className="flex h-4 items-center rounded-sm px-1 text-white"
            style={{
              backgroundColor:
                record.side === "long" ? COLORS.BUY : COLORS.SELL,
            }}
          >
            {record.side === "long"
              ? t("traderTabs.buy")
              : t("traderTabs.sell")}
          </span>
          <span className="ms-1">{text}</span>
        </span>
      ),
    },
    {
      title: t("traderTabs.value"),
      dataIndex: "value",
      key: "value",
      sorter: (a, b) => a.value - b.value,
      width: 100,
      render: value => <span>${formatAmount(value, i18n.language, 2)}</span>,
    },
    {
      title: t("traderTabs.quantity"),
      dataIndex: "quantity",
      key: "quantity",
      sorter: (a, b) => a.quantity - b.quantity,
      width: 100,
      render: value => formatAmount(value, i18n.language, 4),
    },
    {
      title: t("traderTabs.price"),
      dataIndex: "price",
      key: "price",
      sorter: (a, b) => a.price - b.price,
      width: 80,
      render: value => `$${formatPrice(value, i18n.language, 2)}`,
    },
    {
      title: t("traderTabs.triggerCondition"),
      dataIndex: "triggerCondition",
      key: "triggerCondition",
      width: 80,
      render: text => <span>{text}</span>,
    },
    {
      title: t("traderTabs.status"),
      dataIndex: "status",
      key: "status",
      width: 80,
      render: status => {
        // open: 开仓 - 绿色
        // reduce-only/close: 平仓 - 红色
        const isOpen = status === "open";
        const isClose = status === "reduce-only" || status === "close";

        // 获取显示文本
        let displayText = status;
        if (status === "open") {
          displayText = t("traderTabs.openStatus");
        } else if (status === "reduce-only" || status === "close") {
          displayText = t("traderTabs.closeStatus");
        }

        return (
          <span
            className={`rounded px-2 py-1 text-xs ${
              isOpen
                ? "bg-green-900 text-green-300"
                : isClose
                  ? "bg-red-900 text-red-300"
                  : "bg-gray-800 text-gray-300"
            }`}
          >
            {displayText}
          </span>
        );
      },
    },
    {
      title: t("traderTabs.orderId"),
      dataIndex: "orderId",
      key: "orderId",
      width: 100,
      render: id => <span className="text-fs12">{id}</span>,
    },
    {
      title: t("common.actions"),
      key: "actions",
      width: isMobile ? 70 : 220,
      render: (_, record) => (
        <div className="flex items-center gap-2">
          <OneClickCopyButton
            size="small"
            coin={record.coin}
            side={record.side}
            currentPrice={record.price}
            onSuccess={() => {
              // 可选:刷新数据
            }}
          />
          <CreateStrategyButton
            size="small"
            variant="secondary"
            prefilledData={{
              type: "address",
              traderAddress: userAddress,
              symbol: record.coin,
              side: record.side,
              markPrice: record.price,
            }}
          />
        </div>
      ),
    },
  ];

  const handleOpenOrderTableChange: TableProps<OpenOrderData>["onChange"] = (
    pagination,
    filters,
    sorter
  ) => {
    if (pagination.pageSize) {
      setOpenOrdersPageSize(pagination.pageSize);
    }
  };

  // 转换用户成交记录为表格格式
  const userFillTableData: UserFillData[] = useMemo(() => {
    return userFills.map((fill: any, index: number) => {
      const sz = parseFloat(fill.sz || "0");
      const px = parseFloat(fill.px || "0");
      const closedPnl = parseFloat(fill.closedPnl || "0");
      const fee = parseFloat(fill.fee || "0");
      const startPosition = parseFloat(fill.startPosition || "0");

      return {
        key: `${fill.tid}-${index}`,
        time: fill.time,
        coin: fill.coin,
        action: fill.dir || "Unknown", // 使用 dir 字段
        quantity: Math.abs(sz),
        startPosition: startPosition,
        price: px,
        closedPnl: closedPnl,
        fee: fee,
        tid: fill.tid,
        hash: fill.hash,
      };
    });
  }, [userFills]); // 获取唯一的币种列表用于筛选（成交记录）
  const fillUniqueCoins = useMemo(() => {
    const coins = [...new Set(userFillTableData.map(item => item.coin))];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [userFillTableData]);

  // 定义用户成交记录表格列
  const userFillColumns: ColumnsType<UserFillData> = [
    {
      title: t("traderTabs.time"),
      dataIndex: "time",
      key: "time",
      sorter: (a, b) => a.time - b.time,
      defaultSortOrder: "descend",
      width: 160,
      render: timestamp => {
        const date = new Date(timestamp);
        return date.toLocaleString(dateLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      },
    },
    {
      title: t("traderTabs.coin"),
      dataIndex: "coin",
      key: "coin",
      filters: fillUniqueCoins,
      onFilter: (value, record) => record.coin === value,
      filterSearch: true,
      width: 100,
      render: text => <span className="font-semibold">{text}</span>,
    },
    {
      title: t("traderTabs.action"),
      dataIndex: "action",
      key: "action",
      width: 100,
      render: action => {
        // 根据不同的 dir 类型显示不同的颜色和文本
        let bgColor: string = COLORS.BUY;
        let text = action;

        if (action === "Open Long" || action === "Buy") {
          bgColor = COLORS.BUY;
          text = t("traderTabs.openLong");
        } else if (action === "Close Long" || action === "Sell") {
          bgColor = COLORS.SELL;
          text =
            action === "Sell"
              ? t("traderTabs.sell")
              : t("traderTabs.closeLong");
        } else if (action === "Open Short") {
          bgColor = COLORS.SELL;
          text = t("traderTabs.openShort");
        } else if (action === "Close Short") {
          bgColor = COLORS.BUY;
          text = t("traderTabs.closeShort");
        }

        return (
          <span
            className="h-4 items-center justify-center rounded-sm px-1 text-xs text-white"
            style={{
              backgroundColor: bgColor,
            }}
          >
            {text}
          </span>
        );
      },
    },
    {
      title: t("traderTabs.quantity"),
      dataIndex: "quantity",
      key: "quantity",
      sorter: (a, b) => a.quantity - b.quantity,
      width: 120,
      render: value => formatAmount(value, i18n.language, 4),
    },
    {
      title: t("traderTabs.startPosition"),
      dataIndex: "startPosition",
      key: "startPosition",
      sorter: (a, b) => a.startPosition - b.startPosition,
      width: 120,
      render: value => (
        <span className={value >= 0 ? "text-green-600" : "text-red-600"}>
          {formatAmount(value, i18n.language, 4)}
        </span>
      ),
    },
    {
      title: t("traderTabs.price"),
      dataIndex: "price",
      key: "price",
      sorter: (a, b) => a.price - b.price,
      width: 120,
      render: value => `$${formatPrice(value, i18n.language, 2)}`,
    },
    {
      title: t("traderTabs.closedPnl"),
      dataIndex: "closedPnl",
      key: "closedPnl",
      sorter: (a, b) => a.closedPnl - b.closedPnl,
      width: 120,
      render: value => (
        <span
          className="font-semibold"
          style={{ color: value >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE }}
        >
          {value >= 0 ? "+" : ""}${formatAmount(value, i18n.language, 2)}
        </span>
      ),
    },
    {
      title: t("traderTabs.fee"),
      dataIndex: "fee",
      key: "fee",
      sorter: (a, b) => a.fee - b.fee,
      width: 100,
      render: value => <span>${formatAmount(value, i18n.language, 4)}</span>,
    },
    {
      title: t("traderTabs.tradeRecord"),
      dataIndex: "tid",
      key: "tid",
      width: 120,
      render: (tid, record) => (
        <a
          href={`https://app.hyperliquid.xyz/trade/${tid}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white! underline!"
        >
          {t("traderTabs.view")}
        </a>
      ),
    },
  ];

  const handleUserFillTableChange: TableProps<UserFillData>["onChange"] = (
    pagination,
    filters,
    sorter
  ) => {
    if (pagination.pageSize) {
      setRecentTradesPageSize(pagination.pageSize);
    }
  };

  // 转换存取款记录为表格格式
  const ledgerTableData: LedgerUpdateData[] = useMemo(() => {
    return ledgerUpdates.map((update: any, index: number) => {
      const delta = update.delta;
      let type = delta.type;
      let value = 0;
      let amount = "";

      // 根据不同类型提取数据
      if (delta.type === "deposit") {
        value = parseFloat(delta.usdc || "0");
        amount = `${value}`;
      } else if (delta.type === "withdraw") {
        value = parseFloat(delta.usdc || "0");
        amount = `${value} (Fee: ${delta.fee || "0"})`;
      } else if (delta.type === "spotTransfer") {
        value = parseFloat(delta.usdcValue || "0");
        amount = `${delta.amount} ${delta.token}`;
      } else if (delta.type === "accountClassTransfer") {
        value = parseFloat(delta.usdc || "0");
        amount = `${value} (${delta.toPerp ? "To Perp" : "To Spot"})`;
      }

      return {
        key: `${update.hash}-${index}`,
        time: update.time,
        type: type,
        value: value,
        amount: amount,
        hash: update.hash,
        rawData: update,
      };
    });
  }, [ledgerUpdates]);

  // 定义存取款记录表格列
  const ledgerColumns: ColumnsType<LedgerUpdateData> = [
    {
      title: t("traderTabs.time"),
      dataIndex: "time",
      key: "time",
      sorter: (a, b) => a.time - b.time,
      defaultSortOrder: "descend",
      width: 160,
      render: timestamp => {
        const date = new Date(timestamp);
        return date.toLocaleString(dateLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      },
    },
    {
      title: t("traderTabs.ledgerType"),
      dataIndex: "type",
      key: "type",
      width: 140,
      render: type => {
        let text = type;
        let bgColor = "#3b82f6"; // 默认蓝色

        if (type === "deposit") {
          text = t("traderTabs.deposit");
          bgColor = COLORS.POSITIVE;
        } else if (type === "withdraw") {
          text = t("traderTabs.withdraw");
          bgColor = COLORS.NEGATIVE;
        } else if (type === "spotTransfer") {
          text = t("traderTabs.spotTransfer");
          bgColor = "#f59e0b";
        } else if (type === "accountClassTransfer") {
          text = t("traderTabs.accountTransfer");
          bgColor = "#8b5cf6";
        }

        return (
          <span
            className="inline-flex h-5 items-center justify-center rounded-sm px-2 text-xs text-white"
            style={{
              backgroundColor: bgColor,
            }}
          >
            {text}
          </span>
        );
      },
    },
    {
      title: t("traderTabs.value"),
      dataIndex: "value",
      key: "value",
      sorter: (a, b) => a.value - b.value,
      width: 140,
      render: value => <span>${formatAmount(value, i18n.language, 2)}</span>,
    },
    {
      title: t("traderTabs.amount"),
      dataIndex: "amount",
      key: "amount",
      width: 200,
      render: text => <span>{text}</span>,
    },
    {
      title: t("traderTabs.tradeRecord"),
      dataIndex: "hash",
      key: "hash",
      width: 120,
      render: hash => (
        <a
          href={`https://arbiscan.io/tx/${hash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white! underline!"
        >
          {t("traderTabs.view")}
        </a>
      ),
    },
  ];

  const handleLedgerTableChange: TableProps<LedgerUpdateData>["onChange"] = (
    pagination,
    filters,
    sorter
  ) => {
    if (pagination.pageSize) {
      setDepositsPageSize(pagination.pageSize);
    }
  };

  // 转换历史委托数据为表格格式
  const orderHistoryTableData: OrderHistoryData[] = useMemo(() => {
    return orderHistory.map((item: any, index: number) => {
      const order = item.order;
      const sz = parseFloat(order.sz || order.origSz || "0");
      const limitPx = parseFloat(order.limitPx || "0");
      const origSz = parseFloat(order.origSz || "0");

      return {
        key: `${order.oid}-${index}`,
        time: order.timestamp,
        coin: order.coin,
        side: order.side === "B" ? "long" : "short",
        orderType: order.orderType || "Limit",
        quantity: origSz,
        price: limitPx,
        filledQuantity: origSz - sz,
        status: item.status || "unknown",
        orderId: String(order.oid),
        rawData: item,
      };
    });
  }, [orderHistory]);

  // 转换 TWAP 切片成交数据为表格格式
  const twapSliceFillTableData: TwapSliceFillData[] = useMemo(() => {
    return twapSliceFillsData.map((item: any, index: number) => {
      const fill = item.fill;
      const px = parseFloat(fill.px || "0");
      const sz = parseFloat(fill.sz || "0");

      return {
        key: `${fill.tid}-${index}`,
        time: fill.time,
        coin: fill.coin,
        side: fill.side === "B" ? "long" : "short",
        value: px * sz,
        quantity: sz,
        price: px,
        closedPnl: parseFloat(fill.closedPnl || "0"),
        fee: parseFloat(fill.fee || "0"),
        orderId: String(fill.oid),
        twapId: item.twapId,
        rawData: item,
      };
    });
  }, [twapSliceFillsData]);

  // 获取唯一的币种列表用于筛选（TWAP）
  const twapUniqueCoins = useMemo(() => {
    const coins = [...new Set(twapSliceFillTableData.map(item => item.coin))];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [twapSliceFillTableData]);

  // 转换资金费率历史数据为表格格式
  const fundingTableData: FundingData[] = useMemo(() => {
    return fundingHistoryData.map((item: any, index: number) => {
      const szi = parseFloat(item.szi || "0");
      const fundingFee = parseFloat(item.usdc || "0");
      const fundingRate = parseFloat(item.fundingRate || "0");

      return {
        key: `${item.coin}-${item.time}-${index}`,
        time: item.time,
        coin: item.coin,
        direction: szi > 0 ? "long" : "short",
        positionSize: Math.abs(szi),
        fundingFee: fundingFee,
        fundingRate: fundingRate,
      };
    });
  }, [fundingHistoryData]);

  // 获取唯一的币种列表用于筛选（资金费率）
  const fundingUniqueCoins = useMemo(() => {
    const coins = [...new Set(fundingTableData.map(item => item.coin))];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [fundingTableData]);

  // 获取唯一的币种列表用于筛选（历史委托）
  const orderHistoryUniqueCoins = useMemo(() => {
    const coins = [...new Set(orderHistoryTableData.map(item => item.coin))];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [orderHistoryTableData]);

  // 定义历史委托表格列
  const orderHistoryColumns: ColumnsType<OrderHistoryData> = [
    {
      title: t("traderTabs.time"),
      dataIndex: "time",
      key: "time",
      sorter: (a, b) => a.time - b.time,
      defaultSortOrder: "descend",
      width: 160,
      render: timestamp => {
        const date = new Date(timestamp);
        return date.toLocaleString(dateLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      },
    },
    {
      title: t("traderTabs.coin"),
      dataIndex: "coin",
      key: "coin",
      filters: orderHistoryUniqueCoins,
      onFilter: (value, record) => record.coin === value,
      filterSearch: true,
      width: 100,
      render: text => <span className="font-semibold">{text}</span>,
    },
    {
      title: t("traderTabs.orderType"),
      dataIndex: "orderType",
      key: "orderType",
      width: 100,
      render: type => <span>{type}</span>,
    },
    {
      title: t("traderTabs.side"),
      dataIndex: "side",
      key: "side",
      width: 80,
      render: side => (
        <span
          className="h-4 items-center justify-center rounded-sm px-1 text-xs text-white"
          style={{
            backgroundColor: side === "long" ? COLORS.BUY : COLORS.SELL,
          }}
        >
          {side === "long" ? t("traderTabs.buy") : t("traderTabs.sell")}
        </span>
      ),
    },
    {
      title: t("traderTabs.quantity"),
      dataIndex: "quantity",
      key: "quantity",
      sorter: (a, b) => a.quantity - b.quantity,
      width: 120,
      render: value => formatAmount(value, i18n.language, 4),
    },
    {
      title: t("traderTabs.price"),
      dataIndex: "price",
      key: "price",
      sorter: (a, b) => a.price - b.price,
      width: 120,
      render: value => `$${formatPrice(value, i18n.language, 2)}`,
    },
    {
      title: t("traderTabs.triggerCondition"),
      dataIndex: "rawData",
      key: "triggerCondition",
      width: 140,
      render: rawData => {
        const order = rawData.order;
        if (order.isTrigger && order.triggerPx) {
          return (
            <span>
              {order.triggerCondition} @ $
              {formatPrice(parseFloat(order.triggerPx), i18n.language, 2)}
            </span>
          );
        }
        return <span className="text-gray-500">-</span>;
      },
    },
    {
      title: t("traderTabs.status"),
      dataIndex: "status",
      key: "status",
      width: 120,
      render: status => {
        let bgColor = "#3b82f6";
        let text = status;

        if (status === "filled") {
          bgColor = COLORS.POSITIVE;
          text = t("traderTabs.filled");
        } else if (status === "open") {
          bgColor = "#3b82f6";
          text = t("traderTabs.open");
        } else if (status === "canceled" || status === "cancelled") {
          bgColor = "#6b7280";
          text = t("traderTabs.canceled");
        } else if (status.includes("Rejected") || status.includes("rejected")) {
          bgColor = COLORS.NEGATIVE;
          text = t("traderTabs.rejected");
        }

        return (
          <span
            className="inline-flex h-5 items-center justify-center rounded-sm px-2 text-xs text-white"
            style={{
              backgroundColor: bgColor,
            }}
          >
            {text}
          </span>
        );
      },
    },
    {
      title: t("traderTabs.orderId"),
      dataIndex: "orderId",
      key: "orderId",
      width: 140,
      render: id => <span className="text-fs12">{id}</span>,
    },
  ];

  const handleOrderHistoryTableChange: TableProps<OrderHistoryData>["onChange"] =
    (pagination, filters, sorter) => {
      if (pagination.pageSize) {
        setOrderHistoryPageSize(pagination.pageSize);
      }
    };

  // 定义 TWAP 切片成交表格列
  const twapSliceFillColumns: ColumnsType<TwapSliceFillData> = [
    {
      title: t("traderTabs.time"),
      dataIndex: "time",
      key: "time",
      sorter: (a, b) => a.time - b.time,
      defaultSortOrder: "descend",
      width: 160,
      render: timestamp => {
        const date = new Date(timestamp);
        return date.toLocaleString(dateLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      },
    },
    {
      title: t("traderTabs.coin"),
      dataIndex: "coin",
      key: "coin",
      filters: twapUniqueCoins,
      onFilter: (value, record) => record.coin === value,
      filterSearch: true,
      width: 100,
      render: text => <span className="font-semibold">{text}</span>,
    },
    {
      title: t("traderTabs.side"),
      dataIndex: "side",
      key: "side",
      width: 80,
      render: side => (
        <span
          className="h-4 items-center justify-center rounded-sm px-1 text-xs text-white"
          style={{
            backgroundColor: side === "long" ? COLORS.BUY : COLORS.SELL,
          }}
        >
          {side === "long" ? t("traderTabs.buy") : t("traderTabs.sell")}
        </span>
      ),
    },
    {
      title: t("traderTabs.value"),
      dataIndex: "value",
      key: "value",
      sorter: (a, b) => a.value - b.value,
      width: 120,
      render: value => `$${formatAmount(value, i18n.language, 2)}`,
    },
    {
      title: t("traderTabs.quantity"),
      dataIndex: "quantity",
      key: "quantity",
      sorter: (a, b) => a.quantity - b.quantity,
      width: 120,
      render: value => formatAmount(value, i18n.language, 4),
    },
    {
      title: t("traderTabs.price"),
      dataIndex: "price",
      key: "price",
      sorter: (a, b) => a.price - b.price,
      width: 120,
      render: value => `$${formatPrice(value, i18n.language, 2)}`,
    },
    {
      title: t("traderTabs.closedPnl"),
      dataIndex: "closedPnl",
      key: "closedPnl",
      sorter: (a, b) => a.closedPnl - b.closedPnl,
      width: 120,
      render: value => (
        <span style={{ color: value >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE }}>
          {value >= 0 ? "+" : ""}${formatAmount(value, i18n.language, 2)}
        </span>
      ),
    },
    {
      title: t("traderTabs.fee"),
      dataIndex: "fee",
      key: "fee",
      sorter: (a, b) => a.fee - b.fee,
      width: 100,
      render: value => `$${formatAmount(value, i18n.language, 4)}`,
    },
    {
      title: t("traderTabs.orderId"),
      dataIndex: "orderId",
      key: "orderId",
      width: 140,
      render: id => <span className="text-fs12">{id}</span>,
    },
  ];

  const handleTwapTableChange: TableProps<TwapSliceFillData>["onChange"] = (
    pagination,
    filters,
    sorter
  ) => {
    if (pagination.pageSize) {
      setTwapPageSize(pagination.pageSize);
    }
  };

  // 资金费率历史表格列配置
  const fundingColumns: ColumnsType<FundingData> = [
    {
      title: t("traderTabs.time"),
      dataIndex: "time",
      key: "time",
      sorter: (a, b) => a.time - b.time,
      defaultSortOrder: "descend",
      width: 160,
      render: timestamp => {
        const date = new Date(timestamp);
        return date.toLocaleString(dateLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      },
    },
    {
      title: t("traderTabs.coin"),
      dataIndex: "coin",
      key: "coin",
      filters: fundingUniqueCoins,
      onFilter: (value, record) => record.coin === value,
      filterSearch: true,
      width: 100,
      render: text => <span className="font-semibold">{text}</span>,
    },
    {
      title: t("traderTabs.direction"),
      dataIndex: "direction",
      key: "direction",
      width: 80,
      render: direction => (
        <span
          className="h-4 items-center justify-center rounded-sm px-1 text-xs text-white"
          style={{
            backgroundColor: direction === "long" ? COLORS.BUY : COLORS.SELL,
          }}
        >
          {direction === "long" ? t("traderTabs.buy") : t("traderTabs.sell")}
        </span>
      ),
    },
    {
      title: t("traderTabs.positionSize"),
      dataIndex: "positionSize",
      key: "positionSize",
      sorter: (a, b) => a.positionSize - b.positionSize,
      width: 120,
      render: value => formatAmount(value, i18n.language, 2),
    },
    {
      title: t("traderTabs.fundingFee"),
      dataIndex: "fundingFee",
      key: "fundingFee",
      sorter: (a, b) => a.fundingFee - b.fundingFee,
      width: 120,
      render: value => (
        <span style={{ color: value >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE }}>
          {value >= 0 ? "+" : ""}${formatAmount(value, i18n.language, 4)}
        </span>
      ),
    },
    {
      title: t("traderTabs.fundingRate"),
      dataIndex: "fundingRate",
      key: "fundingRate",
      sorter: (a, b) => a.fundingRate - b.fundingRate,
      width: 120,
      render: value => (
        <span style={{ color: value >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE }}>
          {value >= 0 ? "+" : ""}
          {formatAmount(value * 100, i18n.language, 4)}%
        </span>
      ),
    },
  ];

  const handleFundingTableChange: TableProps<FundingData>["onChange"] = (
    pagination,
    filters,
    sorter
  ) => {
    if (pagination.pageSize) {
      setFundingPageSize(pagination.pageSize);
    }
  };

  // 转换已完成订单数据为表格格式
  const completedPositionTableData: CompletedPositionData[] = useMemo(() => {
    return completedPositions.map((position, index) => ({
      key: `${position.symbol}-${position.start_time}-${index}`,
      ...position,
    }));
  }, [completedPositions]);

  // 获取唯一的币种列表用于筛选(已完成订单)
  const completedUniqueCoins = useMemo(() => {
    const coins = [
      ...new Set(completedPositionTableData.map(item => item.symbol)),
    ];
    return coins.map(coin => ({ text: coin, value: coin }));
  }, [completedPositionTableData]);

  // 定义已完成订单表格列
  const completedPositionColumns: ColumnsType<CompletedPositionData> = [
    {
      title: t("traderTabs.time"),
      dataIndex: "start_time",
      key: "start_time",
      sorter: (a, b) => a.start_time - b.start_time,
      defaultSortOrder: "descend",
      width: 160,
      render: timestamp => {
        const date = new Date(timestamp);
        return date.toLocaleString(dateLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      },
    },
    {
      title: t("traderTabs.coin"),
      dataIndex: "symbol",
      key: "symbol",
      filters: completedUniqueCoins,
      onFilter: (value, record) => record.symbol === value,
      filterSearch: true,
      width: 100,
      render: (text, record) => (
        <span className="flex items-center gap-1 font-semibold">
          <span
            className="flex h-4 items-center rounded-sm px-1 text-white"
            style={{
              backgroundColor:
                record.direction === "long" ? COLORS.BUY : COLORS.SELL,
            }}
          >
            {record.direction === "long"
              ? t("traderTabs.buy")
              : t("traderTabs.sell")}
          </span>
          <span className="ms-1">{text}</span>
        </span>
      ),
    },
    {
      title: t("traderTabs.quantity"),
      dataIndex: "size",
      key: "size",
      sorter: (a, b) => parseFloat(a.size) - parseFloat(b.size),
      width: 120,
      render: value => formatAmount(parseFloat(value), i18n.language, 4),
    },
    {
      title: t("traderTabs.entryPrice"),
      dataIndex: "open_price",
      key: "open_price",
      sorter: (a, b) => parseFloat(a.open_price) - parseFloat(b.open_price),
      width: 120,
      render: value => {
        const price = parseFloat(value);
        return price === 0 ? "-" : price.toFixed(2);
      },
    },
    {
      title: t("traderTabs.exitPrice"),
      dataIndex: "close_price",
      key: "close_price",
      sorter: (a, b) => parseFloat(a.close_price) - parseFloat(b.close_price),
      width: 120,
      render: value => {
        const price = parseFloat(value);
        return price === 0 ? "-" : price.toFixed(2);
      },
    },
    {
      title: t("traderTabs.closedPnl"),
      dataIndex: "profit",
      key: "profit",
      sorter: (a, b) => parseFloat(a.profit) - parseFloat(b.profit),
      width: 140,
      render: value => {
        const profit = parseFloat(value);
        return (
          <span
            className="font-semibold"
            style={{ color: profit >= 0 ? COLORS.POSITIVE : COLORS.NEGATIVE }}
          >
            {profit >= 0 ? "+" : ""}${formatAmount(profit, i18n.language, 2)}
          </span>
        );
      },
    },
    {
      title: t("traderTabs.fee"),
      dataIndex: "total_fee",
      key: "total_fee",
      sorter: (a, b) => parseFloat(a.total_fee) - parseFloat(b.total_fee),
      width: 100,
      render: value => (
        <span>${formatAmount(parseFloat(value), i18n.language, 4)}</span>
      ),
    },
    {
      title: t("traderTabs.duration"),
      key: "duration",
      width: 140,
      render: (_, record) => {
        if (record.end_time == 0) {
          return <span className="text-gray-500">-</span>;
        }
        const duration = record.end_time - record.start_time;
        // 使用 Math.abs 确保时长为正数
        const seconds = Math.abs(Math.floor(duration / 1000));
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        let durationText = "";
        if (days > 0) {
          durationText = `${days}${t("traderTabs.days")} ${hours % 24}${t("traderTabs.hours")}`;
        } else if (hours > 0) {
          durationText = `${hours}${t("traderTabs.hours")} ${minutes % 60}${t("traderTabs.minutes")}`;
        } else if (minutes > 0) {
          durationText = `${minutes}${t("traderTabs.minutes")} ${seconds % 60}${t("traderTabs.seconds")}`;
        } else {
          durationText = `${seconds}${t("traderTabs.seconds")}`;
        }

        return <span>{durationText}</span>;
      },
    },
  ];

  const handleCompletedPositionTableChange: TableProps<CompletedPositionData>["onChange"] =
    (pagination, filters, sorter) => {
      if (pagination.pageSize) {
        setCompletedOrdersPageSize(pagination.pageSize);
      }
    };

  const items = useMemo(
    () => [
      {
        key: "perpetualPositions",
        label: `${t("traderTabs.perpetualPositions")} (${perpetualPositions.length})`,
        children: (
          <div>
            {!webData2 ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              perpetualPositions.length > 0 ? (
                <Table<PositionData>
                  columns={perpetualColumns}
                  dataSource={perpetualTableData}
                  onChange={handlePerpetualTableChange}
                  scroll={{ x: 1200 }}
                  pagination={{
                    pageSize: perpetualPageSize,
                    showSizeChanger: true,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("traderTabs.positions")}`,
                  }}
                  size="middle"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <PerpetualCards data={perpetualTableData} />
            )}
          </div>
        ),
      },
      {
        key: "spotPositions",
        label: `${t("traderTabs.spotPositions")} (${spotBalances.length})`,
        children: (
          <div>
            {viewMode === "table" ? (
              spotBalances.length > 0 ? (
                <Table<SpotBalanceData>
                  columns={spotColumns}
                  dataSource={spotTableData}
                  onChange={handleSpotTableChange}
                  scroll={{ x: 800 }}
                  pagination={{
                    pageSize: spotPageSize,
                    showSizeChanger: true,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("traderTabs.balances")}`,
                  }}
                  size="middle"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <SpotCards data={spotTableData} />
            )}
          </div>
        ),
      },
      {
        key: "openOrders",
        label: `${t("traderTabs.openOrders")} (${openOrders.length})`,
        children: (
          <div>
            {!webData2 ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              openOrders.length > 0 ? (
                <Table<OpenOrderData>
                  columns={openOrderColumns}
                  dataSource={openOrderTableData}
                  onChange={handleOpenOrderTableChange}
                  scroll={{ x: 1200 }}
                  pagination={{
                    pageSize: openOrdersPageSize,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showSizeChanger: true,
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("traderTabs.orders")}`,
                  }}
                  size="middle"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <OpenOrderCards data={openOrderTableData} />
            )}
          </div>
        ),
      },
      {
        key: "completedOrders",
        label: `${t("traderTabs.completedOrders")} (${completedPositions.length})`,
        children: (
          <div>
            {isLoadingCompleted ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              completedPositionTableData.length > 0 ? (
                <Table<CompletedPositionData>
                  columns={completedPositionColumns}
                  dataSource={completedPositionTableData}
                  onChange={handleCompletedPositionTableChange}
                  scroll={{ x: 1200 }}
                  pagination={{
                    pageSize: completedOrdersPageSize,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showSizeChanger: true,
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("traderTabs.positions")}`,
                  }}
                  size="middle"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <CompletedCards data={completedPositionTableData} />
            )}
          </div>
        ),
      },
      {
        key: "recentTrades",
        label: `${t("traderTabs.recentTrades")} (${userFills.length})`,
        children: (
          <div>
            {isLoadingFills ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              userFills.length > 0 ? (
                <Table<UserFillData>
                  columns={userFillColumns}
                  dataSource={userFillTableData}
                  onChange={handleUserFillTableChange}
                  scroll={{ x: 1200 }}
                  pagination={{
                    pageSize: recentTradesPageSize,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showSizeChanger: true,
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("traderTabs.trades")}`,
                  }}
                  size="middle"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <UserFillCards data={userFillTableData} />
            )}
          </div>
        ),
      },
      {
        key: "funding",
        label: `${t("traderTabs.fundingHistory")} (${fundingHistoryData.length})`,
        children: (
          <div>
            {!webData2 ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              fundingHistoryData.length > 0 ? (
                <Table<FundingData>
                  columns={fundingColumns}
                  dataSource={fundingTableData}
                  onChange={handleFundingTableChange}
                  pagination={{
                    pageSize: fundingPageSize,
                    showSizeChanger: true,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("common.items")}`,
                  }}
                  scroll={{ x: "max-content" }}
                  size="small"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <FundingCards data={fundingTableData} />
            )}
          </div>
        ),
      },
      {
        key: "orderHistory",
        label: `${t("traderTabs.orderHistory")} (${orderHistory.length})`,
        children: (
          <div>
            {isLoadingOrderHistory ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              orderHistory.length > 0 ? (
                <Table<OrderHistoryData>
                  columns={orderHistoryColumns}
                  dataSource={orderHistoryTableData}
                  onChange={handleOrderHistoryTableChange}
                  scroll={{ x: 1200 }}
                  pagination={{
                    pageSize: orderHistoryPageSize,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showSizeChanger: true,
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("traderTabs.orders")}`,
                  }}
                  size="middle"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <OrderHistoryCards data={orderHistoryTableData} />
            )}
          </div>
        ),
      },
      {
        key: "twap",
        label: `${t("traderTabs.twap")} (${twapSliceFillsData.length})`,
        children: (
          <div className="">
            {isLoadingTwap ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              twapSliceFillsData.length > 0 ? (
                <Table<TwapSliceFillData>
                  columns={twapSliceFillColumns}
                  dataSource={twapSliceFillTableData}
                  onChange={handleTwapTableChange}
                  pagination={{
                    pageSize: twapPageSize,
                    showSizeChanger: true,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("common.items")}`,
                  }}
                  scroll={{ x: "max-content" }}
                  size="small"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <TwapSliceCards data={twapSliceFillTableData} />
            )}
          </div>
        ),
      },
      {
        key: "deposits",
        label: `${t("traderTabs.deposits")} (${ledgerUpdates.length})`,
        children: (
          <div>
            {isLoadingLedger ? (
              <div className="py-20 text-center text-gray-500">
                <Spin />
              </div>
            ) : viewMode === "table" ? (
              ledgerUpdates.length > 0 ? (
                <Table<LedgerUpdateData>
                  columns={ledgerColumns}
                  dataSource={ledgerTableData}
                  onChange={handleLedgerTableChange}
                  scroll={{ x: 900 }}
                  pagination={{
                    pageSize: depositsPageSize,
                    pageSizeOptions: ["10", "20", "50", "100"],
                    showSizeChanger: true,
                    showTotal: total =>
                      `${t("common.total")} ${total} ${t("traderTabs.records")}`,
                  }}
                  size="middle"
                />
              ) : (
                <div className="py-20 text-center text-gray-500">
                  {t("common.noData")}
                </div>
              )
            ) : (
              <LedgerCards data={ledgerTableData} />
            )}
          </div>
        ),
      },
    ],
    [
      t,
      spotBalances,
      perpetualPositions,
      openOrders,
      userFills,
      isLoadingFills,
      ledgerUpdates,
      isLoadingLedger,
      orderHistory,
      isLoadingOrderHistory,
      webData2,
      twapSliceFills,
      fundingHistoryData,
      spotColumns,
      spotTableData,
      handleSpotTableChange,
      perpetualColumns,
      perpetualTableData,
      handlePerpetualTableChange,
      openOrderColumns,
      openOrderTableData,
      handleOpenOrderTableChange,
      userFillColumns,
      userFillTableData,
      handleUserFillTableChange,
      ledgerColumns,
      ledgerTableData,
      handleLedgerTableChange,
      orderHistoryColumns,
      orderHistoryTableData,
      handleOrderHistoryTableChange,
      fundingColumns,
      fundingTableData,
      handleFundingTableChange,
      viewMode,
    ]
  );

  // 视图切换按钮
  const tabBarExtraContent = (
    <Radio.Group
      value={viewMode}
      onChange={e => handleViewModeChange(e.target.value)}
      buttonStyle="solid"
      size="small"
    >
      <Radio.Button value="table">
        <TableOutlined />
      </Radio.Button>
      <Radio.Button value="card">
        <AppstoreOutlined />
      </Radio.Button>
    </Radio.Group>
  );

  return (
    <div className="w-full">
      <Tabs
        defaultActiveKey="perpetualPositions"
        items={items}
        type="card"
        style={{ fontSize: "14px" }}
        className="trader-tabs"
        tabBarExtraContent={tabBarExtraContent}
      />

      {/* 返回顶部按钮 */}
      {showBackTop && (
        <button
          onClick={scrollToTop}
          className="bg-primary hover:bg-primary/90 fixed right-8 bottom-20 z-50 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full shadow-lg transition-all hover:shadow-xl"
          title={t("common.backToTop") || "返回顶部"}
        >
          <ArrowUpOutlined className="text-lg text-white" />
        </button>
      )}
    </div>
  );
}
