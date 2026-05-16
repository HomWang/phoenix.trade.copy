/**
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at

 * http://www.apache.org/licenses/LICENSE-2.0

 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { OverlayTemplate } from "../../component/Overlay";

const ruler: OverlayTemplate = {
  name: "ruler",
  totalStep: 3,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  createPointFigures: ({ overlay, coordinates, chart }) => {
    if (coordinates.length === 2) {
      const start = coordinates[0];
      const end = coordinates[1];

      // 获取价格精度
      const precision = chart?.getSymbol()?.pricePrecision ?? 2;

      // 计算价格变化
      const startPrice = overlay.points[0]?.value;
      const endPrice = overlay.points[1]?.value;
      if (startPrice === undefined || endPrice === undefined) {
        return [];
      }
      const priceChange = endPrice - startPrice;
      const percentChange = ((priceChange / startPrice) * 100).toFixed(2);

      // 计算K线数量（时间差）
      const startTimestamp = overlay.points[0]?.timestamp;
      const endTimestamp = overlay.points[1]?.timestamp;
      let timeDiff: number | undefined = undefined;
      if (startTimestamp !== undefined && endTimestamp !== undefined) {
        timeDiff = Math.abs(endTimestamp - startTimestamp);
      }
      // 根据时间跨度智能判断（这里简化处理，实际应根据图表周期）
      const bars = Math.abs(
        (overlay.points[1]?.dataIndex ?? 0) - (overlay.points[0]?.dataIndex ?? 0)
      );

      // 构建文本信息
      const priceText = `${priceChange >= 0 ? "+" : ""}${priceChange.toFixed(
        precision
      )}`;
      const percentText = `${percentChange}%`;
      const barsText = `${bars} bars`;
      const infoText = `${priceText} (${percentText})\n${barsText}`;

      // 计算文本位置（线段中点上方）
      const midX = (start.x + end.x) / 2;
      const midY = (start.y + end.y) / 2 - 20;

      return [
        // 测量线
        {
          type: "line",
          attrs: { coordinates: [start, end] },
          styles: { style: "dashed" },
        },
        // 起点标记
        {
          type: "circle",
          attrs: { x: start.x, y: start.y, r: 4 },
          styles: { style: "fill" },
        },
        // 终点标记
        {
          type: "circle",
          attrs: { x: end.x, y: end.y, r: 4 },
          styles: { style: "fill" },
        },
        // 信息文本
        {
          type: "text",
          attrs: {
            x: midX,
            y: midY,
            text: infoText,
            align: "center",
            baseline: "bottom",
          },
        },
      ];
    }
    return [];
  },
};

export default ruler;
