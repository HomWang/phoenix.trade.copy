import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { useTranslation } from "react-i18next";

interface LiquidationMapProps {
  coin?: string;
  liquidationData?: Record<string, number>; // 清算价格数据：key是价格，value是数量
}

// 生成清算地图数据
const generateLiquidationMapData = (
  liquidationData?: Record<string, number>
) => {
  // 如果有真实数据，则使用真实数据
  if (liquidationData && Object.keys(liquidationData).length > 0) {
    // 按价格排序
    const sortedPrices = Object.keys(liquidationData)
      .map(price => parseFloat(price))
      .sort((a, b) => a - b);

    const positions = [];

    // 直接使用清算数据，不累积
    for (const price of sortedPrices) {
      const amount = liquidationData[price.toString()]; // key是价格，value是数量
      positions.push({
        price: price,
        amount: amount,
      });
    }

    return positions;
  }

  // 如果没有数据，返回空数组
  return [];
};

export default function LiquidationMap({
  coin = "BTC",
  liquidationData,
}: LiquidationMapProps) {
  const { t } = useTranslation();
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 初始化图表
    chartInstance.current = echarts.init(chartRef.current, "dark");

    const positions = generateLiquidationMapData(liquidationData);

    // 准备图表数据
    const prices = positions.map(item => item.price.toFixed(2));
    const amounts = positions.map(item => item.amount);

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      grid: {
        left: "2%",
        right: "2%",
        bottom: "8%",
        top: "5%",
        containLabel: true,
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(24, 26, 32, 0.95)",
        borderColor: "#2B3139",
        borderWidth: 1,
        textStyle: {
          color: "#EAECEF",
          fontSize: 12,
        },
        axisPointer: {
          type: "line",
          lineStyle: {
            color: "#848E9C",
            type: "dashed",
          },
        },
        formatter: function (params: any) {
          const priceParam = params[0];
          const price = priceParam.axisValue;
          const amount = priceParam.value || 0;
          return `<div style="font-weight: 600; margin-bottom: 6px; font-size: 13px;">${t("tradingData.liquidationPrice")}: <span style="color: #0ECB81;">$${parseFloat(price).toLocaleString()}</span></div>
            <div style="color: #848E9C; margin-top: 4px;">
              <span style="font-weight: 500;">${t("tradingData.liquidationAmount")}:</span> 
              <span style="font-family: monospace;">$${amount.toLocaleString()}</span>
            </div>`;
        },
      },
      xAxis: {
        type: "category",
        data: prices,
        boundaryGap: false,
        axisLine: {
          lineStyle: {
            color: "#2B3139",
          },
        },
        axisLabel: {
          color: "#848E9C",
          fontSize: 11,
          showMinLabel: true,
          showMaxLabel: true,
          interval: function (index: number) {
            // 只显示首尾和中间的标签
            return (
              index === 0 ||
              index === prices.length - 1 ||
              index === Math.floor(prices.length / 2)
            );
          },
          formatter: function (value: string) {
            return "$" + (parseFloat(value) / 1000).toFixed(1) + "K";
          },
        },
        splitLine: {
          show: false,
        },
        axisTick: {
          show: false,
        },
      },
      yAxis: {
        type: "value",
        position: "right",
        axisLine: {
          show: false,
        },
        axisLabel: {
          color: "#848E9C",
          fontSize: 11,
          formatter: function (value: number) {
            return value.toLocaleString();
          },
        },
        axisTick: {
          show: false,
        },
        splitLine: {
          lineStyle: {
            color: "#2B3139",
            type: "dashed",
            opacity: 0.5,
          },
        },
      },
      series: [
        {
          name: t("tradingData.liquidationAmount"),
          type: "bar",
          data: amounts,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              {
                offset: 0,
                color: "rgba(14, 203, 129, 0.8)",
              },
              {
                offset: 1,
                color: "rgba(14, 203, 129, 0.3)",
              },
            ]),
          },
          barWidth: "60%",
        },
      ],
    };

    chartInstance.current.setOption(option);

    // 响应式
    const handleResize = () => {
      chartInstance.current?.resize();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance.current?.dispose();
    };
  }, [t, coin, liquidationData]);

  return (
    <div className="w-full">
      <div className="mb-3">
        <h3 className="mb-2 text-base font-semibold text-gray-200">
          {coin} {t("tradingData.liquidationMap")}
        </h3>
      </div>
      <div ref={chartRef} className="h-[240px] w-full md:h-[380px]" />
      <div className="text-fs12 mt-3 flex items-center justify-between border-t border-gray-800 pt-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full bg-[#0ECB81]"></div>
            <span className="text-gray-400">
              {t("tradingData.liquidationAmount")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
