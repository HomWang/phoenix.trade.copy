import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  LeftOutlined,
  RightOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import { formatAmount } from "@/utils/format";
import { usePortfolio } from "@/services/hyperliquid";

interface DailyPnLCalendarProps {
  userAddress: string | null; // 用户钱包地址
}

export default function DailyPnLCalendar({
  userAddress,
}: DailyPnLCalendarProps) {
  const { t, i18n } = useTranslation();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  // 使用 usePortfolio 获取数据
  const { data: portfolioData } = usePortfolio(userAddress);

  // 从 portfolio 数据中提取 pnlHistory
  const pnlHistory = useMemo(() => {
    if (!portfolioData || !Array.isArray(portfolioData)) return [];

    // portfolioData 是一个数组，格式为 [[timeRange, data], ...]
    // 我们需要找到 "allTime" 时间范围的数据
    const allTimeEntry = portfolioData.find(
      (entry: any) => Array.isArray(entry) && entry[0] === "allTime"
    );

    if (!allTimeEntry || !allTimeEntry[1] || !allTimeEntry[1].pnlHistory) {
      return [];
    }

    return allTimeEntry[1].pnlHistory as [number, string][];
  }, [portfolioData]);

  // 辅助函数：格式化日期为 YYYY-MM-DD
  const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // 辅助函数：检查两个日期是否是同一天
  const isSameDay = (date1: Date, date2: Date): boolean => {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  };

  // 计算每日盈亏
  const dailyPnLMap = useMemo(() => {
    const map = new Map<string, number>();

    if (!pnlHistory || pnlHistory.length === 0) return map;

    // 先按时间戳排序，确保数据顺序正确
    const sortedHistory = [...pnlHistory].sort((a, b) => a[0] - b[0]);

    // 按日期分组：每个日期存储该日的第一个和最后一个数据点
    const dateGroups = new Map<string, { first: number; last: number }>();

    sortedHistory.forEach(([timestamp, value]) => {
      const date = formatDate(new Date(timestamp));
      const numValue = parseFloat(value);

      if (!dateGroups.has(date)) {
        // 第一次遇到这个日期，设置first和last
        dateGroups.set(date, { first: numValue, last: numValue });
      } else {
        // 已存在这个日期，更新last值
        const group = dateGroups.get(date)!;
        group.last = numValue;
      }
    });

    // 将日期按时间排序
    const sortedDates = Array.from(dateGroups.keys()).sort();

    // 计算每日盈亏
    sortedDates.forEach((date, index) => {
      const group = dateGroups.get(date)!;

      if (index === 0) {
        // 第一天：当日盈亏 = 当日结束值 - 当日开始值
        map.set(date, group.last - group.first);
      } else {
        // 其他天：当日盈亏 = 当日结束值 - 前一日结束值
        const prevDate = sortedDates[index - 1];
        const prevGroup = dateGroups.get(prevDate)!;
        map.set(date, group.last - prevGroup.last);
      }
    });

    return map;
  }, [pnlHistory]);

  // 获取当前月份的所有日期
  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // 获取当月第一天是星期几 (0 = Sunday)
    const firstDayOfMonth = new Date(year, month, 1).getDay();

    // 获取当月天数
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days: (Date | null)[] = [];

    // 填充月初的空白
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(null);
    }

    // 填充当月日期
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }

    return days;
  }, [currentDate]);

  // 获取指定日期的盈亏
  const getDailyPnL = (date: Date | null) => {
    if (!date) return null;
    const dateStr = formatDate(date);
    return dailyPnLMap.get(dateStr) || 0;
  };

  // 获取盈亏颜色类
  const getPnLColorClass = (pnl: number | null) => {
    if (pnl === null) return "bg-gray-700 text-gray-400";
    // 使用 Math.abs 处理 -0 和接近 0 的情况，阈值设为 0.5 以捕获所有舍入到 0 的值
    if (Math.abs(pnl) < 0.5) return "bg-gray-700 text-gray-400";
    if (pnl > 0)
      return "bg-green-900/50 text-green-300 border border-green-700";
    return "bg-red-900/50 text-red-300 border border-red-700";
  };

  // 月份导航
  const goToPreviousMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  const goToNextMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  // 格式化月份显示
  const formatMonthDisplay = (date: Date): string => {
    const year = date.getFullYear();
    const month = date.getMonth();

    if (i18n.language.startsWith("zh")) {
      return `${year}年${String(month + 1).padStart(2, "0")}月`;
    } else {
      const monthNames = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      return `${monthNames[month]} ${year}`;
    }
  };

  // 处理年份选择
  const handleYearSelect = (year: number) => {
    const newDate = new Date(currentDate);
    newDate.setFullYear(year);
    setCurrentDate(newDate);
    setShowYearPicker(false);
    setShowMonthPicker(true);
  };

  // 处理月份选择
  const handleMonthSelect = (month: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(month);
    setCurrentDate(newDate);
    setShowMonthPicker(false);
  };

  // 生成年份列表（当前年份前后各5年）
  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const yearsList = [];
    for (let i = currentYear - 5; i <= currentYear + 1; i++) {
      yearsList.push(i);
    }
    return yearsList;
  }, []);

  // 月份列表
  const months = useMemo(() => {
    if (i18n.language.startsWith("zh")) {
      return Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
    } else {
      return [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
    }
  }, [i18n.language]);

  const weekDays = ["日", "一", "二", "三", "四", "五", "六"];
  if (i18n.language === "en-US") {
    weekDays.splice(0, 7, "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat");
  }

  return (
    <div className="bg-bg-tertiary rounded-lg p-4">
      {/* 头部 - 月份选择器 */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarOutlined className="text-fs12 text-gray-400" />
          <span className="text-fs12 font-semibold text-gray-300">
            {t("accountValue.dailyPnLCalendar")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={goToPreviousMonth}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors hover:bg-gray-700"
          >
            <LeftOutlined className="text-sm text-gray-400" />
          </button>

          <div className="relative">
            <button
              onClick={() => setShowYearPicker(!showYearPicker)}
              className="text-fs12 cursor-pointer rounded bg-gray-800 px-3 py-1 text-gray-300 transition-colors hover:bg-gray-700"
            >
              {formatMonthDisplay(currentDate)}
            </button>

            {/* 年份选择器 */}
            {showYearPicker && (
              <div className="absolute top-full right-0 z-10 mt-1 w-48 rounded bg-gray-800 p-2 shadow-lg">
                <div className="grid grid-cols-3 gap-1">
                  {years.map(year => (
                    <button
                      key={year}
                      onClick={() => handleYearSelect(year)}
                      className={`rounded px-2 py-1 text-xs transition-colors hover:bg-gray-700 ${
                        year === currentDate.getFullYear()
                          ? "bg-blue-600 text-white"
                          : "text-gray-300"
                      }`}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 月份选择器 */}
            {showMonthPicker && (
              <div className="absolute top-full right-0 z-10 mt-1 w-48 rounded bg-gray-800 p-2 shadow-lg">
                <div className="grid grid-cols-3 gap-1">
                  {months.map((month, index) => (
                    <button
                      key={index}
                      onClick={() => handleMonthSelect(index)}
                      className={`rounded px-2 py-1 text-xs transition-colors hover:bg-gray-700 ${
                        index === currentDate.getMonth()
                          ? "bg-blue-600 text-white"
                          : "text-gray-300"
                      }`}
                    >
                      {month}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={goToNextMonth}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors hover:bg-gray-700"
          >
            <RightOutlined className="text-sm text-gray-400" />
          </button>
        </div>
      </div>

      {/* 星期标题 */}
      <div className="mb-2 grid grid-cols-7 gap-1">
        {weekDays.map(day => (
          <div
            key={day}
            className="py-2 text-center text-xs font-medium text-gray-500"
          >
            {day}
          </div>
        ))}
      </div>

      {/* 日历网格 */}
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((day, index) => {
          const pnl = getDailyPnL(day);
          const isToday = day && isSameDay(day, new Date());
          // 使用 Math.abs 来处理 -0 的情况，阈值设为 0.5 以捕获所有舍入到 0 的值
          const hasData = pnl !== null && Math.abs(pnl) >= 0.5;

          return (
            <div
              key={index}
              className={`relative min-h-10 rounded p-1 transition-all ${day ? "cursor-pointer hover:ring-1 hover:ring-gray-600" : ""} ${getPnLColorClass(pnl)} ${isToday ? "ring-2 ring-blue-500" : ""} `}
              title={
                day && hasData
                  ? `${formatDate(day)}: ${pnl >= 0 ? "+" : ""}${formatAmount(pnl, i18n.language, 2)}`
                  : ""
              }
            >
              {day && (
                <>
                  {/* 日期 */}
                  <div className="text-center text-xs font-medium">
                    {day.getDate()}
                  </div>

                  {/* 盈亏金额 */}
                  {hasData && pnl !== null && (
                    <div className="mt-1 text-center">
                      <div
                        className={`text-[10px] font-semibold ${pnl > 0 ? "text-green-400" : "text-red-400"}`}
                      >
                        {pnl > 0 ? "+" : ""}
                        {Math.abs(pnl) >= 1000
                          ? formatAmount(pnl, i18n.language, 1)
                          : pnl.toFixed(0)}
                      </div>
                    </div>
                  )}

                  {/* 今日标记 */}
                  {isToday && (
                    <div className="absolute top-0 right-0">
                      <div className="h-1.5 w-1.5 rounded-full bg-blue-500"></div>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* 图例 */}
      <div className="mt-4 flex items-center justify-center gap-4 text-xs">
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded border border-green-700 bg-green-900/50"></div>
          <span className="text-gray-400">{t("accountValue.profit")}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded border border-red-700 bg-red-900/50"></div>
          <span className="text-gray-400">{t("accountValue.loss")}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded bg-gray-700"></div>
          <span className="text-gray-400">{t("accountValue.noTrade")}</span>
        </div>
      </div>
    </div>
  );
}
