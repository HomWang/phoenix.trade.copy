import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { App, Select, Modal } from "antd";
import { BarChartOutlined } from "@ant-design/icons";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import CopyButton from "@/components/basic/CopyButton";
import DailyPnLCalendar from "@/components/business/DailyPnLCalendar";
import EditNoteModal from "@/components/business/EditNoteModal";
import EditNoteButton from "@/components/business/EditNoteButton";
import FavoriteButton from "@/components/business/FavoriteButton";
import ShareModal from "@/components/business/ShareModal";
import ShareButton from "@/components/business/ShareButton";
import {
  GraphicComponent,
  GridComponent,
  TooltipComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { formatAmount, formatAddress } from "@/utils/format";
import { getTradeStats, type TradeStats } from "@/services/trader";
import { usePortfolio } from "@/services/hyperliquid";
import { useSaveRemark } from "@/services/kol";

echarts.use([
  LineChart,
  CanvasRenderer,
  TooltipComponent,
  GridComponent,
  GraphicComponent,
]);

type TimeRange =
  | "day"
  | "week"
  | "month"
  | "allTime"
  | "perpDay"
  | "perpWeek"
  | "perpMonth"
  | "perpAllTime";
type DataType = "perpetual" | "all";
type Metric = "accountValue" | "pnl";

interface PortfolioEntry {
  timeRange: TimeRange;
  accountValueHistory: [number, string][];
  pnlHistory: [number, string][];
}

interface Props {
  userAddress: string;
  webData2?: any;
}

export default function AccountValue({ userAddress, webData2 }: Props) {
  const { t, i18n } = useTranslation();
  const { message } = App.useApp();
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const resizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const calendarRef = useRef<HTMLDivElement>(null); // 日历容器引用

  const [timeRange, setTimeRange] = useState<TimeRange>("allTime");
  const [dataType, setDataType] = useState<DataType>("all");
  const [metric, setMetric] = useState<Metric>("accountValue");

  const [chartSize, setChartSize] = useState({ width: 0, height: 0 });
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false); // 交易统计弹窗状态
  const [statsTimeframe, setStatsTimeframe] = useState<"7d" | "30d" | "all">(
    "all"
  ); // 统计时间范围
  const [tradeStats, setTradeStats] = useState<TradeStats | null>(null); // 交易统计数据
  const [statsLoading, setStatsLoading] = useState(false); // 统计数据加载状态
  const [isEditNoteModalOpen, setIsEditNoteModalOpen] = useState(false); // 修改备注弹窗状态
  const [isShareModalOpen, setIsShareModalOpen] = useState(false); // 分享弹窗状态

  // 初始化保存备注的 mutation
  const saveRemarkMutation = useSaveRemark();

  // 加载交易统计数据
  const loadTradeStats = async () => {
    if (!userAddress) return;

    setStatsLoading(true);
    try {
      const data = await getTradeStats(userAddress, statsTimeframe);
      setTradeStats(data);
    } catch (error) {
      console.error("Failed to load trade stats:", error);
      message.error(t("accountValue.loadStatsFailed"));
    } finally {
      setStatsLoading(false);
    }
  };

  // 当弹窗打开或时间范围改变时加载数据
  useEffect(() => {
    if (isStatsModalOpen) {
      loadTradeStats();
    }
  }, [isStatsModalOpen, statsTimeframe, userAddress]);

  // 格式化持仓时间
  const formatDuration = (startTime: number, endTime: number): string => {
    const duration = endTime - startTime;
    // 使用 Math.abs 确保时长为正数
    const seconds = Math.abs(Math.floor(duration / 1000));
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}${t("traderTabs.days")} ${hours % 24}${t("traderTabs.hours")}`;
    } else if (hours > 0) {
      return `${hours}${t("traderTabs.hours")} ${minutes % 60}${t("traderTabs.minutes")}`;
    } else if (minutes > 0) {
      return `${minutes}${t("traderTabs.minutes")}`;
    } else {
      return `${seconds}${t("traderTabs.seconds")}`;
    }
  };

  // 格式化时间字符串 (如 "25h 30m" 或 "2d 5h")
  const formatTimeString = (timeStr: string): string => {
    if (!timeStr || timeStr === "--") return "--";

    // 解析时间字符串，可能的格式: "25h 30m", "30m 45s", "45s"
    const parts = timeStr.split(" ");
    let totalSeconds = 0;

    for (const part of parts) {
      const value = parseInt(part);
      if (part.includes("d")) {
        totalSeconds += value * 24 * 60 * 60;
      } else if (part.includes("h")) {
        totalSeconds += value * 60 * 60;
      } else if (part.includes("m")) {
        totalSeconds += value * 60;
      } else if (part.includes("s")) {
        totalSeconds += value;
      }
    }

    const seconds = totalSeconds;
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}${t("traderTabs.days")} ${hours % 24}${t("traderTabs.hours")}`;
    } else if (hours > 0) {
      return `${hours}${t("traderTabs.hours")} ${minutes % 60}${t("traderTabs.minutes")}`;
    } else if (minutes > 0) {
      return `${minutes}${t("traderTabs.minutes")} ${seconds % 60}${t("traderTabs.seconds")}`;
    } else {
      return `${seconds}${t("traderTabs.seconds")}`;
    }
  };

  // 格式化时间为"X天前"
  const formatTimeAgo = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return t("accountValue.today");
    } else if (days === 1) {
      return `1 ${t("accountValue.daysAgo")}`;
    } else {
      return `${days} ${t("accountValue.daysAgo")}`;
    }
  };

  // 监听日历高度变化
  useEffect(() => {
    if (!calendarRef.current) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const calendarHeight = entry.contentRect.height;

        // 示例：同步修改图表容器的高度
        if (chartRef.current) {
          chartRef.current.style.height = `${calendarHeight - 105}px`;

          // 通知 ECharts 实例重新调整大小
          if (chartInstance.current) {
            // 使用 setTimeout 确保 DOM 更新完成后再 resize
            setTimeout(() => {
              chartInstance.current?.resize();
            }, 50);
          }
        }
      }
    });

    resizeObserver.observe(calendarRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // 使用 react-query hook 获取投资组合数据
  const { data: portfolioData, isLoading: loading } = usePortfolio(userAddress);

  // 处理原始数据
  const rawData: PortfolioEntry[] = useMemo(() => {
    if (!portfolioData || !Array.isArray(portfolioData)) return [];
    return portfolioData.map((d: any) => ({
      timeRange: d[0],
      accountValueHistory: d[1]?.accountValueHistory || [],
      pnlHistory: d[1]?.pnlHistory || [],
    }));
  }, [portfolioData]);

  // 2. 实时计算当前数据
  const {
    labels,
    values,
    timestamps,
    latest,
    latestFormatted,
    hasData,
    perpetualAmount,
    perpetualAmountFormatted,
    spotAmount,
    spotAmountFormatted,
  } = useMemo(() => {
    // 根据 dataType 决定使用哪个 timeRange
    let targetTimeRange = timeRange;
    if (dataType === "perpetual") {
      // 映射到对应的永续合约时间范围
      const perpMap: Record<string, TimeRange> = {
        day: "perpDay",
        week: "perpWeek",
        month: "perpMonth",
        allTime: "perpAllTime",
      };
      targetTimeRange = perpMap[timeRange] || timeRange;
    }

    const entry = rawData.find(d => d.timeRange === targetTimeRange);
    if (!entry || loading) {
      return {
        labels: [],
        values: [],
        timestamps: [],
        latest: 0,
        latestFormatted: "0.00",
        hasData: false,
        perpetualAmount: 0,
        perpetualAmountFormatted: "0.00",
        spotAmount: 0,
        spotAmountFormatted: "0.00",
      };
    }

    const key =
      metric === "accountValue" ? "accountValueHistory" : "pnlHistory";
    let history = entry[key] || [];

    const lbs = history.map(p => {
      const d = new Date(p[0]);
      return `${d.getMonth() + 1}/${d.getDate()}`;
    });
    const vals = history.map(p => parseFloat(p[1]));
    const tss = history.map(p => p[0]);
    const latestValue = vals[vals.length - 1] || 0;

    // 获取永续合约金额
    const perpDayEntry = rawData.find(d => d.timeRange === "perpDay");
    let perpValue = 0;
    if (perpDayEntry && perpDayEntry.accountValueHistory.length > 0) {
      perpValue = parseFloat(
        perpDayEntry.accountValueHistory[
          perpDayEntry.accountValueHistory.length - 1
        ][1]
      );
    }

    // 计算现货金额
    const spotValue = latestValue - perpValue;

    return {
      labels: lbs,
      values: vals,
      timestamps: tss,
      latest: latestValue,
      latestFormatted: formatAmount(latestValue, i18n.language, 2),
      hasData: history.length > 0,
      perpetualAmount: perpValue,
      perpetualAmountFormatted: formatAmount(perpValue, i18n.language, 2),
      spotAmount: spotValue,
      spotAmountFormatted: formatAmount(spotValue, i18n.language, 2),
    };
  }, [rawData, timeRange, dataType, metric, loading, i18n.language]);

  // 获取实时账户总价值（用于卡片显示）
  const accountValueFromWebData = useMemo(() => {
    if (!webData2?.clearinghouseState?.marginSummary?.accountValue) {
      return { value: 0, formatted: "0.00" };
    }
    const value = parseFloat(
      webData2.clearinghouseState.marginSummary.accountValue
    );
    return {
      value,
      formatted: formatAmount(value, i18n.language, 2),
    };
  }, [webData2, i18n.language]);

  // 获取实时永续合约和现货金额（用于卡片显示，不受图表筛选影响）
  const { perpetualAmountForCard, spotAmountForCard } = useMemo(() => {
    // 获取永续合约金额
    const perpDayEntry = rawData.find(d => d.timeRange === "perpDay");
    let perpValue = 0;
    if (perpDayEntry && perpDayEntry.accountValueHistory.length > 0) {
      perpValue = parseFloat(
        perpDayEntry.accountValueHistory[
          perpDayEntry.accountValueHistory.length - 1
        ][1]
      );
    }

    // 获取总账户价值
    const allTimeEntry = rawData.find(d => d.timeRange === "allTime");
    let totalValue = 0;
    if (allTimeEntry && allTimeEntry.accountValueHistory.length > 0) {
      totalValue = parseFloat(
        allTimeEntry.accountValueHistory[
          allTimeEntry.accountValueHistory.length - 1
        ][1]
      );
    }

    // 计算现货金额
    const spotValue = totalValue - perpValue;

    return {
      perpetualAmountForCard: perpValue,
      spotAmountForCard: spotValue,
    };
  }, [rawData]);

  // 获取可用保证金
  const withdrawable = useMemo(() => {
    if (!webData2?.clearinghouseState?.withdrawable) {
      return { value: 0, formatted: "0.00" };
    }
    const value = parseFloat(webData2.clearinghouseState.withdrawable);
    return {
      value,
      formatted: formatAmount(value, i18n.language, 2),
    };
  }, [webData2, i18n.language]);

  // 获取总持仓价值
  const totalNtlPos = useMemo(() => {
    if (!webData2?.clearinghouseState?.marginSummary?.totalNtlPos) {
      return { value: 0, formatted: "0.00" };
    }
    const value = parseFloat(
      webData2.clearinghouseState.marginSummary.totalNtlPos
    );
    return {
      value,
      formatted: formatAmount(value, i18n.language, 2),
    };
  }, [webData2, i18n.language]);

  // 计算保证金使用情况（已使用的保证金金额）
  const marginUsed = useMemo(() => {
    if (
      !webData2?.clearinghouseState?.marginSummary?.accountValue ||
      !withdrawable.value
    ) {
      return { value: 0, formatted: "0.00" };
    }
    const accountValue = parseFloat(
      webData2.clearinghouseState.marginSummary.accountValue
    );
    const usedMargin = accountValue - withdrawable.value;
    return {
      value: usedMargin,
      formatted: formatAmount(usedMargin, i18n.language, 2),
    };
  }, [webData2, withdrawable.value, i18n.language]);

  // 计算总收益（全部时间）
  const totalProfit = useMemo(() => {
    const allTimeEntry = rawData.find(d => d.timeRange === "allTime");
    if (!allTimeEntry || allTimeEntry.pnlHistory.length === 0) {
      return { value: 0, formatted: "+0.00" };
    }
    const latestPnl = parseFloat(
      allTimeEntry.pnlHistory[allTimeEntry.pnlHistory.length - 1][1]
    );
    return {
      value: latestPnl,
      formatted: `${latestPnl >= 0 ? "+" : ""}${formatAmount(latestPnl, i18n.language, 2)}`,
    };
  }, [rawData, i18n.language]);

  // 计算1天收益
  const profit1d = useMemo(() => {
    const dayEntry = rawData.find(d => d.timeRange === "day");
    if (!dayEntry || dayEntry.pnlHistory.length < 2) {
      return { value: 0, formatted: "+0.00" };
    }
    const firstPnl = parseFloat(dayEntry.pnlHistory[0][1]);
    const latestPnl = parseFloat(
      dayEntry.pnlHistory[dayEntry.pnlHistory.length - 1][1]
    );
    const change = latestPnl - firstPnl;
    return {
      value: change,
      formatted: `${change >= 0 ? "+" : ""}${formatAmount(change, i18n.language, 2)}`,
    };
  }, [rawData, i18n.language]);

  // 计算7天收益
  const profit7d = useMemo(() => {
    const weekEntry = rawData.find(d => d.timeRange === "week");
    if (!weekEntry || weekEntry.pnlHistory.length < 2) {
      return { value: 0, formatted: "+0.00" };
    }
    const firstPnl = parseFloat(weekEntry.pnlHistory[0][1]);
    const latestPnl = parseFloat(
      weekEntry.pnlHistory[weekEntry.pnlHistory.length - 1][1]
    );
    const change = latestPnl - firstPnl;
    return {
      value: change,
      formatted: `${change >= 0 ? "+" : ""}${formatAmount(change, i18n.language, 2)}`,
    };
  }, [rawData, i18n.language]);

  // 计算30天收益
  const profit30d = useMemo(() => {
    const monthEntry = rawData.find(d => d.timeRange === "month");
    if (!monthEntry || monthEntry.pnlHistory.length < 2) {
      return { value: 0, formatted: "+0.00" };
    }
    const firstPnl = parseFloat(monthEntry.pnlHistory[0][1]);
    const latestPnl = parseFloat(
      monthEntry.pnlHistory[monthEntry.pnlHistory.length - 1][1]
    );
    const change = latestPnl - firstPnl;
    return {
      value: change,
      formatted: `${change >= 0 ? "+" : ""}${formatAmount(change, i18n.language, 2)}`,
    };
  }, [rawData, i18n.language]);

  // 从交易统计获取胜率和盈亏比（使用全部时间数据）
  const [statsData, setStatsData] = useState<{
    remark: string;
    is_watched: boolean;
    winRate: string;
    plRatio: number;
    max_drawdown_ratio: string;
  }>({
    remark: "",
    is_watched: false,
    winRate: "0.00%",
    plRatio: 0,
    max_drawdown_ratio: "0.00",
  });

  // 加载交易统计数据用于胜率和盈亏比
  const loadStats = async () => {
    if (!userAddress) return;

    try {
      const data = await getTradeStats(userAddress, "all");
      const winRate = data.trade_win_rate.toFixed(2) + "%";
      const plRatio = data.risk_reward_ratio;
      const max_drawdown_ratio = data.max_drawdown_ratio;
      setStatsData({
        remark: data.remark,
        is_watched: data.is_watched,
        winRate,
        plRatio,
        max_drawdown_ratio,
      });
    } catch (error) {
      console.error("Failed to load stats:", error);
    }
  };

  useEffect(() => {
    loadStats();
  }, [userAddress]);

  // 计算可提取比率
  const withdrawableRatio = useMemo(() => {
    if (!webData2?.clearinghouseState?.withdrawable) {
      return { value: 0, formatted: "0.00%" };
    }

    // 获取永续合约金额
    const perpDayEntry = rawData.find(d => d.timeRange === "perpDay");
    let perpValue = 0;
    if (perpDayEntry && perpDayEntry.accountValueHistory.length > 0) {
      perpValue = parseFloat(
        perpDayEntry.accountValueHistory[
          perpDayEntry.accountValueHistory.length - 1
        ][1]
      );
    }

    if (perpValue === 0) {
      return { value: 0, formatted: "0.00%" };
    }

    const withdrawableValue = parseFloat(
      webData2.clearinghouseState.withdrawable
    );
    const ratio = (withdrawableValue / perpValue) * 100;

    return {
      value: ratio,
      formatted: ratio.toFixed(2) + "%",
    };
  }, [webData2, rawData]);

  // 计算保证金使用率
  const marginUsageRate = useMemo(() => {
    if (!webData2?.clearinghouseState?.withdrawable) {
      return { value: 0, formatted: "0.00%" };
    }

    // 获取永续合约金额
    const perpDayEntry = rawData.find(d => d.timeRange === "perpDay");
    let perpValue = 0;
    if (perpDayEntry && perpDayEntry.accountValueHistory.length > 0) {
      perpValue = parseFloat(
        perpDayEntry.accountValueHistory[
          perpDayEntry.accountValueHistory.length - 1
        ][1]
      );
    }

    if (perpValue === 0) {
      return { value: 0, formatted: "0.00%" };
    }

    const withdrawableValue = parseFloat(
      webData2.clearinghouseState.withdrawable
    );
    const withdrawableRatio = (withdrawableValue / perpValue) * 100;
    const usageRate = 100 - withdrawableRatio;

    return {
      value: usageRate,
      formatted: usageRate.toFixed(2) + "%",
    };
  }, [webData2, rawData]);

  // 计算总未实现盈亏
  const totalUnrealizedPnl = useMemo(() => {
    if (!webData2?.clearinghouseState?.assetPositions) {
      return { value: 0, formatted: "0.00" };
    }

    const positions = webData2.clearinghouseState.assetPositions;
    const total = positions.reduce((sum: number, asset: any) => {
      if (asset.position && asset.position.unrealizedPnl) {
        return sum + parseFloat(asset.position.unrealizedPnl);
      }
      return sum;
    }, 0);

    return {
      value: total,
      formatted: formatAmount(total, i18n.language, 2),
    };
  }, [webData2, i18n.language]);

  // 计算投资回报率 (ROI)
  const roi = useMemo(() => {
    if (
      !webData2?.clearinghouseState?.assetPositions ||
      !webData2?.clearinghouseState?.marginSummary?.totalMarginUsed
    ) {
      return { value: 0, formatted: "0.00%" };
    }

    const positions = webData2.clearinghouseState.assetPositions;
    const totalUnrealizedPnl = positions.reduce((sum: number, asset: any) => {
      if (asset.position && asset.position.unrealizedPnl) {
        return sum + parseFloat(asset.position.unrealizedPnl);
      }
      return sum;
    }, 0);

    const totalMarginUsed = parseFloat(
      webData2.clearinghouseState.marginSummary.totalMarginUsed
    );

    if (totalMarginUsed === 0) {
      return { value: 0, formatted: "0.00%" };
    }

    const roiValue = (totalUnrealizedPnl / totalMarginUsed) * 100;

    return {
      value: roiValue,
      formatted: roiValue.toFixed(2) + "%",
    };
  }, [webData2]);

  // 计算多空仓数据
  const positionStats = useMemo(() => {
    if (!webData2?.clearinghouseState?.assetPositions) {
      return {
        longValue: 0,
        shortValue: 0,
        longValueFormatted: "0.00",
        shortValueFormatted: "0.00",
        ratio: "0:0",
        bias: "neutral",
        biasPercentage: "0.00%",
      };
    }

    const positions = webData2.clearinghouseState.assetPositions;
    let longValue = 0;
    let shortValue = 0;

    positions.forEach((asset: any) => {
      if (asset.position && asset.position.positionValue) {
        const szi = parseFloat(asset.position.szi || "0");
        const posValue = parseFloat(asset.position.positionValue);

        if (szi > 0) {
          // 多头
          longValue += posValue;
        } else if (szi < 0) {
          // 空头
          shortValue += posValue;
        }
      }
    });

    const totalValue = longValue + shortValue;
    let ratio = "0:0";
    let bias = "neutral";
    let biasPercentage = "0.00%";

    if (totalValue > 0) {
      const longRatio = (longValue / totalValue) * 100;
      const shortRatio = (shortValue / totalValue) * 100;

      // 计算比例（保留两位小数）
      ratio = `${longRatio.toFixed(2)}:${shortRatio.toFixed(2)}`;

      // 计算方向偏差
      const netValue = longValue - shortValue;
      const biasPercent = (netValue / totalValue) * 100;
      biasPercentage = biasPercent.toFixed(2) + "%";

      if (biasPercent > 10) {
        bias = "long";
      } else if (biasPercent < -10) {
        bias = "short";
      } else {
        bias = "neutral";
      }
    }

    return {
      longValue,
      shortValue,
      longValueFormatted: formatAmount(longValue, i18n.language, 2),
      shortValueFormatted: formatAmount(shortValue, i18n.language, 2),
      ratio,
      bias,
      biasPercentage,
    };
  }, [webData2, i18n.language]);

  // 3. ECharts 初始化和清理
  useEffect(() => {
    if (!chartRef.current) return;

    let myChart: echarts.ECharts | null = null;

    // 使用 requestAnimationFrame 确保 DOM 完全渲染
    const rafId = requestAnimationFrame(() => {
      if (chartRef.current) {
        try {
          // 获取容器尺寸
          const { clientWidth, clientHeight } = chartRef.current;
          setChartSize({ width: clientWidth, height: clientHeight });

          // 固定使用深色主题
          myChart = echarts.init(chartRef.current, "dark");
          chartInstance.current = myChart;

          // 在图表初始化后立即绑定 resize 监听
          const handleResize = () => {
            if (resizeTimerRef.current) {
              clearTimeout(resizeTimerRef.current);
            }

            resizeTimerRef.current = setTimeout(() => {
              if (chartInstance.current && chartRef.current) {
                // 调用 ECharts resize 方法
                chartInstance.current.resize();

                // 获取最新容器尺寸并更新状态
                const { clientWidth, clientHeight } = chartRef.current;
                setChartSize({ width: clientWidth, height: clientHeight });
              }
            }, 100);
          };

          window.addEventListener("resize", handleResize);

          // 添加 ResizeObserver 监听容器尺寸变化
          const resizeObserver = new ResizeObserver(() => {
            handleResize();
          });

          if (chartRef.current) {
            resizeObserver.observe(chartRef.current);
          }

          // 保存清理函数
          (myChart as any)._resizeHandler = handleResize;
          (myChart as any)._resizeObserver = resizeObserver;
        } catch (error) {
          console.error("ECharts init error:", error);
        }
      }
    });

    // 清理函数
    return () => {
      cancelAnimationFrame(rafId);
      if (myChart) {
        // 移除 resize 监听
        const handler = (myChart as any)._resizeHandler;
        if (handler) {
          window.removeEventListener("resize", handler);
        }
        // 断开 ResizeObserver
        const observer = (myChart as any)._resizeObserver;
        if (observer) {
          observer.disconnect();
        }
        myChart.dispose();
      }
      chartInstance.current = null;
      // 清理防抖定时器
      if (resizeTimerRef.current) {
        clearTimeout(resizeTimerRef.current);
      }
    };
  }, []);

  // 4. 更新图表数据(含"暂无数据")
  useEffect(() => {
    if (!chartInstance.current) return;

    const myChart = chartInstance.current;

    // 固定使用深色主题颜色
    const textColor = "#94a3b8";
    const splitLineColor = "#334155";

    // 根据屏幕宽度自适应网格边距
    const containerWidth = chartSize.width || 800;
    const isMobile = containerWidth < 640;
    const isTablet = containerWidth >= 640 && containerWidth < 1024;

    const baseOption: echarts.EChartsCoreOption = {
      backgroundColor: "transparent",
      tooltip: hasData
        ? {
            trigger: "axis",
            confine: true, // 限制在图表容器内
            axisPointer: {
              type: "none", // 去掉指引线
            },
            formatter: (params: any) => {
              const p = params[0];
              const date = new Date(timestamps[p.dataIndex]);
              const isChinese = i18n.language.startsWith("zh");

              let fmt: string;
              if (isChinese) {
                fmt = t("accountValue.tooltipDate", {
                  year: date.getFullYear(),
                  month: String(date.getMonth() + 1).padStart(2, "0"),
                  day: String(date.getDate()).padStart(2, "0"),
                  hour: String(date.getHours()).padStart(2, "0"),
                  minute: String(date.getMinutes()).padStart(2, "0"),
                });
              } else {
                fmt = t("accountValue.tooltipDate", {
                  year: date.getFullYear(),
                  month: String(date.getMonth() + 1).padStart(2, "0"),
                  day: String(date.getDate()).padStart(2, "0"),
                  hour: String(date.getHours()).padStart(2, "0"),
                  minute: String(date.getMinutes()).padStart(2, "0"),
                });
              }

              const label = t(`accountValue.metric.${metric}`);
              const formattedValue = formatAmount(p.value, i18n.language, 4);
              return `${fmt}<br/>${p.marker} ${label}: ${formattedValue}`;
            },
          }
        : { show: false },
      grid: {
        left: isMobile ? 40 : isTablet ? 45 : 50,
        right: isMobile ? 10 : isTablet ? 15 : 20,
        top: isMobile ? 30 : 40,
        bottom: 0, // 下间距设置为 0
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: {
          color: textColor,
          fontSize: 12,
          rotate: isMobile ? 45 : 0,
        },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          color: textColor,
          fontSize: 12,
          formatter: (value: number) => formatAmount(value, i18n.language, 0),
        },
        splitLine: { show: false },
      },
      series: [
        {
          type: "line",
          data: values,
          smooth: true,
          lineStyle: { color: "#10b981", width: isMobile ? 1.5 : 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(16, 185, 129, 0.3)" },
              { offset: 1, color: "rgba(16, 185, 129, 0)" },
            ]),
          },
          symbolSize: isMobile ? 4 : 6,
        },
      ],
    };

    if (!hasData) {
      // 在图表中显示"暂无数据"
      baseOption.graphic = {
        type: "text",
        left: "center",
        top: "middle",
        style: {
          text: loading ? t("accountValue.loading") : t("accountValue.noData"),
          fontSize: isMobile ? 14 : 16,
          fill: textColor,
        },
      };
      baseOption.series = [];
    } else {
      // 清除 graphic
      delete (baseOption as any).graphic;
    }

    myChart.setOption(baseOption, true);
  }, [
    labels,
    values,
    timestamps,
    hasData,
    loading,
    metric,
    i18n.language,
    t,
    chartSize,
  ]);

  return (
    <div className="space-y-4">
      {/* 用户地址信息 - Binance 风格 */}
      <div className="bg-bg-tertiary rounded-lg px-4 py-4 md:px-6 md:py-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center md:gap-6">
          <div className="flex items-center gap-3 md:gap-4">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: "rgba(252, 213, 53, 0.1)",
                boxShadow: "0 0 0 2px #2B3139",
              }}
            >
              <span
                className="text-lg font-semibold md:text-xl"
                style={{ color: "#e8b36f" }}
              >
                {userAddress.slice(2, 4).toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-text-primary truncate font-mono">
                  {formatAddress(userAddress)}
                </span>
                {statsData.remark && (
                  <span className="text-text-secondary text-sm">
                    ({statsData.remark})
                  </span>
                )}
              </div>
              <div className="flex items-center">
                <div className="flex items-center">
                  <CopyButton text={userAddress} />
                  <EditNoteButton
                    onClick={() => setIsEditNoteModalOpen(true)}
                  />
                  <ShareButton onClick={() => setIsShareModalOpen(true)} />
                </div>
              </div>
            </div>
          </div>
          {/* 右侧操作按钮 */}
          <div className="flex w-full gap-2 md:w-auto">
            <FavoriteButton
              address={userAddress}
              onToggle={() => {}}
              defaultFavorite={statsData.is_watched}
              compact={true}
            />
            <button
              className="text-text-secondary hover:text-text-primary bg-btn-default flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm transition-colors hover:bg-[#3a3f47]"
              onClick={() => setIsStatsModalOpen(true)}
            >
              <BarChartOutlined className="text-base" />
              <span className="hidden lg:inline">
                {t("accountValue.tradeStats")}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 修改备注弹窗 */}
      <EditNoteModal
        open={isEditNoteModalOpen}
        onClose={() => setIsEditNoteModalOpen(false)}
        onSave={async newNote => {
          try {
            await saveRemarkMutation.mutateAsync({
              address: userAddress,
              remark: newNote,
            });
            // 保存成功后重新加载统计数据以更新备注
            await loadStats();
          } catch (error: any) {
            message.error(error?.message || t("accountValue.noteSaveFailed"));
          }
        }}
        initialNote={statsData.remark}
      />

      {/* 分享弹窗 */}
      <ShareModal
        visible={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        positionId={userAddress}
        positionData={{
          username: userAddress,
          pnl1d: profit1d.value,
          pnl7d: profit7d.value,
          pnl30d: profit30d.value,
          pnlAll: totalProfit.value,
          accountValue: accountValueFromWebData.value,
          winRate: parseFloat(statsData.winRate),
          profitLossRatio: statsData.plRatio,
        }}
      />

      {/* 交易统计弹窗 */}
      <Modal
        title={null}
        open={isStatsModalOpen}
        onCancel={() => setIsStatsModalOpen(false)}
        footer={null}
        width="95%"
        style={{ maxWidth: "1200px" }}
        styles={{
          body: { padding: "0", maxHeight: "80vh", overflowY: "auto" },
        }}
        centered
      >
        <h1 className="text-fs18 pb-3 font-bold">
          {t("accountValue.tradeStats")}
        </h1>
        <div className="flex flex-col gap-4">
          {/* 用户信息和时间选择 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="bg-primary/10 flex h-7 w-7 items-center justify-center rounded-full">
                <span className="text-primary text-xs font-semibold">
                  {userAddress.slice(2, 4).toUpperCase()}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-white">
                  {formatAddress(userAddress)}
                </span>
                {statsData.remark && (
                  <span className="text-xs text-gray-400">
                    ({statsData.remark})
                  </span>
                )}
              </div>
              <CopyButton
                text={userAddress}
                showBackground={false}
                className="hover:bg-gray-700"
              />
            </div>
            <Select
              value={statsTimeframe}
              onChange={setStatsTimeframe}
              options={[
                { label: `7${t("accountValue.days")}`, value: "7d" },
                { label: `30${t("accountValue.days")}`, value: "30d" },
                { label: t("accountValue.allTime"), value: "all" },
              ]}
              className="w-32"
              size="small"
            />
          </div>

          {/* 统计卡片 */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* 胜率卡片 */}
            <div className="bg-bg-tertiary rounded-lg p-4">
              <div className="text-fs12 mb-2 text-gray-400">
                {t("accountValue.winRate")}
              </div>
              <div className="text-fs18 mb-3 font-bold text-white">
                {statsLoading
                  ? "--"
                  : `${tradeStats?.trade_win_rate.toFixed(2)}%`}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">
                    {t("accountValue.total")}
                  </span>
                  <span
                    className={`font-medium ${(tradeStats?.profit_total || 0) >= 0 ? "text-green-400" : "text-red-400"}`}
                  >
                    {statsLoading
                      ? "--"
                      : `${(tradeStats?.profit_total || 0) >= 0 ? "+" : ""}$${formatAmount(tradeStats?.profit_total || 0, i18n.language, 2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">
                    {t("accountValue.profitLossRatio")}
                  </span>
                  <span className="font-medium text-gray-300">
                    {statsLoading
                      ? "--"
                      : tradeStats?.risk_reward_ratio.toFixed(2) || "0.00"}
                  </span>
                </div>
              </div>
            </div>

            {/* 交易次数卡片 */}
            <div className="bg-bg-tertiary rounded-lg p-4">
              <div className="text-fs12 mb-2 text-gray-400">
                {t("accountValue.tradeCount")}
              </div>
              <div className="text-fs18 mb-3 font-bold text-white">
                {statsLoading ? "--" : tradeStats?.trade_count || 0}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-green-400"></span>
                    <span className="text-gray-400">
                      {t("accountValue.profit")}
                    </span>
                  </span>
                  <span className="font-medium text-gray-300">
                    {statsLoading ? "--" : tradeStats?.trade_win_count || 0}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-red-400"></span>
                    <span className="text-gray-400">
                      {t("accountValue.loss")}
                    </span>
                  </span>
                  <span className="font-medium text-gray-300">
                    {statsLoading ? "--" : tradeStats?.trade_lose_count || 0}
                  </span>
                </div>
              </div>
            </div>

            {/* 已实现盈亏卡片 */}
            <div className="bg-bg-tertiary rounded-lg p-4">
              <div className="text-fs12 mb-2 text-gray-400">
                {t("accountValue.realizedPnl")}
              </div>
              <div
                className={`text-fs18 mb-3 font-bold ${(tradeStats?.profit_total || 0) >= 0 ? "text-green-400" : "text-red-400"}`}
              >
                {statsLoading
                  ? "--"
                  : `${(tradeStats?.profit_total || 0) >= 0 ? "+" : ""}$${formatAmount(tradeStats?.profit_total || 0, i18n.language, 2)}`}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">
                    {t("accountValue.long")}
                  </span>
                  <span
                    className={`font-medium ${(tradeStats?.long_profit || 0) >= 0 ? "text-green-400" : "text-red-400"}`}
                  >
                    {statsLoading
                      ? "--"
                      : `${(tradeStats?.long_profit || 0) >= 0 ? "+" : ""}$${formatAmount(tradeStats?.long_profit || 0, i18n.language, 2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">
                    {t("accountValue.short")}
                  </span>
                  <span
                    className={`font-medium ${(tradeStats?.short_profit || 0) >= 0 ? "text-green-400" : "text-red-400"}`}
                  >
                    {statsLoading
                      ? "--"
                      : `${(tradeStats?.short_profit || 0) >= 0 ? "+" : ""}$${formatAmount(tradeStats?.short_profit || 0, i18n.language, 2)}`}
                  </span>
                </div>
              </div>
            </div>

            {/* 持仓时间卡片 */}
            <div className="bg-bg-tertiary rounded-lg p-4">
              <div className="text-fs12 mb-2 text-gray-400">
                {t("accountValue.avgHoldTime")}
              </div>
              <div className="text-fs18 mb-3 font-bold text-white">
                {statsLoading
                  ? "--"
                  : formatTimeString(tradeStats?.avg_hold_time || "--")}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">
                    {t("accountValue.shortest")}
                  </span>
                  <span className="font-medium text-gray-300">
                    {statsLoading
                      ? "--"
                      : formatTimeString(tradeStats?.min_hold_time || "--")}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">
                    {t("accountValue.longest")}
                  </span>
                  <span className="font-medium text-gray-300">
                    {statsLoading
                      ? "--"
                      : formatTimeString(tradeStats?.max_hold_time || "--")}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 十大最佳交易 */}
          <div className="mt-4">
            <h3 className="mb-4 text-base font-bold text-white">
              {t("accountValue.topTrades")}
            </h3>
            {statsLoading ? (
              <div className="py-8 text-center text-gray-400">
                {t("accountValue.loading")}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                {(tradeStats?.profit_ranks || [])
                  .slice(0, 8)
                  .map((trade, index) => (
                    <div key={index} className="bg-bg-tertiary rounded-lg p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-linear-to-br from-blue-400 to-purple-500 text-[10px] font-bold text-white">
                            {trade.symbol.slice(0, 2)}
                          </div>
                          <span className="text-sm font-medium text-gray-200">
                            {trade.symbol}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              trade.direction === "long"
                                ? "bg-green-500/20 text-green-400"
                                : "bg-red-500/20 text-red-400"
                            }`}
                          >
                            {trade.direction === "long"
                              ? t("accountValue.long")
                              : t("accountValue.short")}
                          </span>
                        </div>
                        <span className="text-[10px] text-gray-500">
                          {formatTimeAgo(trade.start_time)}
                        </span>
                      </div>
                      <div
                        className={`mb-1 text-lg font-bold ${parseFloat(trade.profit) >= 0 ? "text-green-400" : "text-red-400"}`}
                      >
                        $ {parseFloat(trade.profit) >= 0 ? "+" : ""}
                        {parseFloat(trade.profit).toFixed(2)}
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-400">
                        <span>{t("accountValue.duration")}</span>
                        <span className="text-gray-300">
                          {formatDuration(trade.start_time, trade.end_time)}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* 核心指标展示 - 4个独立板块 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* 1. 账户总价值 */}
        <div className="bg-bg-tertiary rounded-lg p-4">
          <div className="text-fs12 text-gray-400">
            {t("accountValue.accountValue")}
          </div>
          <div className="text-fs18 py-2 font-bold text-emerald-400">
            {accountValueFromWebData.formatted}
          </div>
          {/* 详细数据网格 */}
          <div className="border-border-primary grid grid-cols-3 gap-2 border-t pt-3">
            <div className="text-left">
              <div className="text-xs text-gray-400">
                {t("accountValue.perpetualContract")}
              </div>
              <div className="text-xs font-medium text-blue-300">
                {formatAmount(perpetualAmountForCard, i18n.language, 2)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-gray-400">
                {t("accountValue.spot")}
              </div>
              <div className="text-xs font-medium text-purple-300">
                {formatAmount(spotAmountForCard, i18n.language, 2)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-400">
                {t("accountValue.perpetualContractTotal")}
              </div>
              <div className="text-xs font-medium text-teal-300">
                {totalNtlPos.formatted}
              </div>
            </div>
            <div className="text-left">
              <div className="text-xs text-gray-400">
                {t("accountValue.availableMargin")}
              </div>
              <div className="text-xs font-medium text-orange-300">
                {withdrawable.formatted}
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-gray-400">
                {t("accountValue.roi")}
              </div>
              <div
                className={`text-xs font-medium ${
                  roi.value >= 0 ? "text-green-300" : "text-red-300"
                }`}
              >
                {roi.value >= 0 ? "+" : ""}
                {roi.formatted}
              </div>
            </div>
          </div>
        </div>

        {/* 3. 收益和交易统计 */}
        <div className="bg-bg-tertiary rounded-lg p-4">
          <div className="text-fs12 text-gray-400">
            {t("accountValue.profitStats")}
          </div>
          <div
            className={`text-fs18 py-2 font-bold ${
              totalProfit.value >= 0 ? "text-green-400" : "text-red-400"
            }`}
          >
            {totalProfit.formatted}
          </div>
          {/* 收益和统计数据 */}
          <div className="border-border-primary grid grid-cols-3 gap-2 border-t pt-3">
            <div className="text-left">
              <div className="text-xs text-gray-400">
                {t("accountValue.totalProfit")}
              </div>
              <div
                className={`text-xs font-medium ${
                  totalProfit.value >= 0 ? "text-green-300" : "text-red-300"
                }`}
              >
                {totalProfit.formatted}
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-gray-400">
                {t("accountValue.profit7d")}
              </div>
              <div
                className={`text-xs font-medium ${
                  profit7d.value >= 0 ? "text-green-300" : "text-red-300"
                }`}
              >
                {profit7d.formatted}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-400">
                {t("accountValue.profit30d")}
              </div>
              <div
                className={`text-xs font-medium ${
                  profit30d.value >= 0 ? "text-green-300" : "text-red-300"
                }`}
              >
                {profit30d.formatted}
              </div>
            </div>
            <div className="text-left">
              <div className="text-xs text-gray-400">
                {t("accountValue.currentWinRate")}
              </div>
              <div className="text-xs font-medium text-blue-300">
                {statsData.winRate}
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-gray-400">
                {t("accountValue.currentProfitLossRatio")}
              </div>
              <div className="text-xs font-medium text-purple-300">
                {statsData.plRatio}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-400">
                {t("accountValue.maxDrawdownRatio")}
              </div>
              <div className="text-xs font-medium text-purple-300">
                {statsData.max_drawdown_ratio}%
              </div>
            </div>
          </div>
        </div>

        {/* 4. 浮盈板块 */}
        <div className="bg-bg-tertiary rounded-lg p-4">
          <div className="text-fs12 text-gray-400">
            {t("accountValue.floatingProfit")}
          </div>
          <div
            className={`text-fs18 py-2 font-bold ${
              totalUnrealizedPnl.value >= 0 ? "text-green-400" : "text-red-400"
            }`}
          >
            {totalUnrealizedPnl.value >= 0 ? "+" : ""}
            {totalUnrealizedPnl.formatted}
          </div>
          {/* 浮盈详细数据 */}
          <div className="border-border-primary grid gap-2 border-t pt-3">
            {/* 网格布局：2行3列 */}
            <div className="grid grid-cols-2 gap-2">
              <div className="text-left">
                <div className="text-xs text-gray-400">
                  {t("accountValue.longLeverage")}
                </div>
                <div className="text-xs font-medium text-green-300">
                  {positionStats.longValue > 0
                    ? `${(positionStats.longValue / (perpetualAmountForCard || 1)).toFixed(2)}x`
                    : "0.00x"}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-gray-400">
                  {t("accountValue.shortLeverage")}
                </div>
                <div className="text-xs font-medium text-red-300">
                  {positionStats.shortValue > 0
                    ? `${(positionStats.shortValue / (perpetualAmountForCard || 1)).toFixed(2)}x`
                    : "0.00x"}
                </div>
              </div>
            </div>

            {/* 保证金使用率 - 进度条 (单独一行) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs text-gray-400">
                  {t("accountValue.marginUsageRate")}
                </span>
                <span className="text-xs font-medium text-yellow-300">
                  {marginUsageRate.formatted}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-gray-700">
                <div
                  className="h-2 rounded-full bg-linear-to-r from-yellow-400 to-orange-500 transition-all duration-300"
                  style={{
                    width: `${Math.min(marginUsageRate.value, 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* 左侧区域 - 占 8 列 */}
        <div className="bg-bg-tertiary flex flex-col space-y-4 rounded-lg p-3 md:col-span-8 md:p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
            <div className="min-w-0 shrink">
              <div className="text-fs12 truncate text-gray-400">
                {t("accountValue.chartTitle", {
                  timeRange: t(`accountValue.timeRange.${timeRange}`),
                  metric: t(`accountValue.metric.${metric}`),
                  dataType: t(`accountValue.dataType.${dataType}`),
                })}
              </div>
              <div
                className={`text-base font-bold md:text-lg lg:text-xl ${
                  latest >= 0 ? "text-green-400" : "text-red-400"
                }`}
              >
                ${latest >= 0 ? "+" : ""}
                {latestFormatted}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 md:gap-3">
              <Select
                value={timeRange}
                onChange={setTimeRange}
                options={[
                  { label: t("accountValue.timeRange.day"), value: "day" },
                  { label: t("accountValue.timeRange.week"), value: "week" },
                  { label: t("accountValue.timeRange.month"), value: "month" },
                  {
                    label: t("accountValue.timeRange.allTime"),
                    value: "allTime",
                  },
                ]}
                className="min-w-20 flex-1 md:min-w-[120px]"
                size="small"
              />
              <Select
                value={dataType}
                onChange={setDataType}
                options={[
                  { label: t("accountValue.dataType.all"), value: "all" },
                  {
                    label: t("accountValue.dataType.perpetual"),
                    value: "perpetual",
                  },
                ]}
                className="min-w-20 flex-1 md:min-w-[120px]"
                size="small"
              />
              <Select
                value={metric}
                onChange={setMetric}
                options={[
                  {
                    label: t("accountValue.metric.accountValue"),
                    value: "accountValue",
                  },
                  { label: t("accountValue.metric.pnl"), value: "pnl" },
                ]}
                className="min-w-20 flex-1 md:min-w-[120px]"
                size="small"
              />
            </div>
          </div>

          {/* 响应式图表容器 */}
          <div
            ref={chartRef}
            style={{
              height: "280px", // 固定高度，便于图表计算
              backgroundColor: "#1e2329",
            }}
          />
        </div>

        {/* 右侧区域 - 占 4 列 */}
        <div ref={calendarRef} className="md:col-span-4">
          {/* 每日收益日历 */}
          <DailyPnLCalendar userAddress={userAddress} />
        </div>
      </div>
    </div>
  );
}
