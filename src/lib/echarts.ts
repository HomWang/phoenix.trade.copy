/**
 * ECharts 按需引入配置
 * 只引入项目中实际使用的图表类型和组件,减少打包体积
 */
import * as echarts from "echarts/core";
import {
  LineChart,
  BarChart,
  // CandlestickChart, // 如需使用蜡烛图,取消注释
} from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  TitleComponent,
  ToolboxComponent,
  GraphicComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { LineSeriesOption, BarSeriesOption } from "echarts/charts";
import type { ComposeOption } from "echarts/core";
import type {
  GridComponentOption,
  TooltipComponentOption,
  LegendComponentOption,
  DataZoomComponentOption,
  MarkLineComponentOption,
  TitleComponentOption,
  ToolboxComponentOption,
  GraphicComponentOption,
} from "echarts/components";

// 注册必需的组件
echarts.use([
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  TitleComponent,
  ToolboxComponent,
  GraphicComponent,
  CanvasRenderer,
]);

// 导出类型定义
export type ECOption = ComposeOption<
  | LineSeriesOption
  | BarSeriesOption
  | GridComponentOption
  | TooltipComponentOption
  | LegendComponentOption
  | DataZoomComponentOption
  | MarkLineComponentOption
  | TitleComponentOption
  | ToolboxComponentOption
  | GraphicComponentOption
>;

// 导出 echarts 实例
export default echarts;
