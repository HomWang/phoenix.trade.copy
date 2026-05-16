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

import { isValid } from "../common/utils/typeChecks";
import { calcTextWidth } from "../common/utils/canvas";
import type { TextStyle } from "../common/Styles";
import { SymbolDefaultPrecisionConstants } from "../common/SymbolInfo";
import { UpdateLevel } from "../common/Updater";

import View from "./View";

import type { FigureCreate } from "../component/Figure";
import type YAxis from "../component/YAxis";
import type { TextAttrs } from "../extension/figure/text";

export default class CandleLastPriceLabelView extends View {
  private _countdownTimer: number | null = null;

  constructor(widget: any) {
    super(widget);
    // 启动倒计时定时器
    this.startCountdownTimer();
  }

  private startCountdownTimer(): void {
    // 清除现有定时器
    if (this._countdownTimer !== null) {
      window.clearInterval(this._countdownTimer);
    }

    // 检查倒计时是否启用
    const pane = this.getWidget().getPane();
    const chartStore = pane.getChart().getChartStore();
    const countdownConfig =
      chartStore.getStyles().candle.priceMark.last.countdown;

    if (countdownConfig?.show) {
      const updateInterval = countdownConfig.updateInterval || 1000;
      this._countdownTimer = window.setInterval(() => {
        const chart = pane.getChart();
        const store = chartStore;
        const period = store.getPeriod();
        const dataList = store.getDataList();
        const lastData = dataList[dataList.length - 1];

        if (period && lastData) {
          const getPeriodMs = (type: string, span: number): number => {
            const multipliers: Record<string, number> = {
              second: 1000,
              minute: 60 * 1000,
              hour: 60 * 60 * 1000,
              day: 24 * 60 * 60 * 1000,
              week: 7 * 24 * 60 * 60 * 1000,
              month: 30 * 24 * 60 * 60 * 1000,
              year: 365 * 24 * 60 * 60 * 1000,
            };
            return (multipliers[type] || 0) * span;
          };

          const periodMs = getPeriodMs(period.type, period.span);
          const currentTime = Date.now();
          const nextBarTimestamp = lastData.timestamp + periodMs;
          const remainingMs = Math.max(0, nextBarTimestamp - currentTime);

          // 当倒计时小于更新间隔时，触发数据加载
          if (remainingMs < updateInterval && remainingMs > 0) {
            // 延迟到倒计时结束后触发更新
            setTimeout(() => {
              chart.updatePane(UpdateLevel.All);
            }, remainingMs);
          }
        }

        // 正常的界面更新
        chart.updatePane(UpdateLevel.Drawer);
      }, updateInterval);
    }
  }

  override drawImp(ctx: CanvasRenderingContext2D): void {
    const widget = this.getWidget();
    const pane = widget.getPane();
    const bounding = widget.getBounding();
    const chartStore = pane.getChart().getChartStore();
    const priceMarkStyles = chartStore.getStyles().candle.priceMark;
    const lastPriceMarkStyles = priceMarkStyles.last;
    const lastPriceMarkTextStyles = lastPriceMarkStyles.text;
    if (
      priceMarkStyles.show &&
      lastPriceMarkStyles.show &&
      lastPriceMarkTextStyles.show
    ) {
      const precision =
        chartStore.getSymbol()?.pricePrecision ??
        SymbolDefaultPrecisionConstants.PRICE;
      const yAxis = pane.getAxisComponent() as YAxis;
      const dataList = chartStore.getDataList();
      const data = dataList[dataList.length - 1];
      if (isValid(data)) {
        const { close, open } = data;
        const comparePrice =
          lastPriceMarkStyles.compareRule === "current_open"
            ? open
            : (dataList[dataList.length - 2]?.close ?? close);
        const priceY = yAxis.convertToNicePixel(close);
        let backgroundColor = "";
        if (close > comparePrice) {
          backgroundColor = lastPriceMarkStyles.upColor;
        } else if (close < comparePrice) {
          backgroundColor = lastPriceMarkStyles.downColor;
        } else {
          backgroundColor = lastPriceMarkStyles.noChangeColor;
        }
        let x = 0;
        let textAlgin: CanvasTextAlign = "left";
        if (yAxis.isFromZero()) {
          x = 0;
          textAlgin = "left";
        } else {
          x = bounding.width;
          textAlgin = "right";
        }

        const textFigures: Array<FigureCreate<TextAttrs, TextStyle>> = [];
        const yAxisRange = yAxis.getRange();
        let priceText = yAxis.displayValueToText(
          yAxis.realValueToDisplayValue(
            yAxis.valueToRealValue(close, { range: yAxisRange }),
            { range: yAxisRange }
          ),
          precision
        );
        priceText = chartStore
          .getDecimalFold()
          .format(chartStore.getThousandsSeparator().format(priceText));
        const {
          paddingLeft,
          paddingRight,
          paddingTop,
          paddingBottom,
          size,
          family,
          weight,
        } = lastPriceMarkTextStyles;
        let textWidth =
          paddingLeft +
          calcTextWidth(priceText, size, weight, family) +
          paddingRight;
        const priceTextHeight = paddingTop + size + paddingBottom;
        textFigures.push({
          name: "text",
          attrs: {
            x,
            y: priceY,
            width: textWidth,
            height: priceTextHeight,
            text: priceText,
            align: textAlgin,
            baseline: "middle",
          },
          styles: {
            ...lastPriceMarkTextStyles,
            backgroundColor,
          },
        });
        const formatExtendText =
          chartStore.getInnerFormatter().formatExtendText;
        const priceTextHalfHeight = size / 2;
        let aboveY = priceY - priceTextHalfHeight - paddingTop;
        let belowY = priceY + priceTextHalfHeight + paddingBottom;

        // 添加倒计时文本（自定义源码修改）
        const countdownConfig = lastPriceMarkStyles.countdown;
        const period = chartStore.getPeriod();
        if (countdownConfig?.show && period) {
          const getPeriodMs = (type: string, span: number): number => {
            const multipliers: Record<string, number> = {
              second: 1000,
              minute: 60 * 1000,
              hour: 60 * 60 * 1000,
              day: 24 * 60 * 60 * 1000,
              week: 7 * 24 * 60 * 60 * 1000,
              month: 30 * 24 * 60 * 60 * 1000,
              year: 365 * 24 * 60 * 60 * 1000,
            };
            return (multipliers[type] || 0) * span;
          };

          const formatCountdown = (
            milliseconds: number,
            periodType: string
          ): string => {
            const totalSeconds = Math.floor(milliseconds / 1000);
            const days = Math.floor(totalSeconds / 86400);
            const hours = Math.floor((totalSeconds % 86400) / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;

            // 对于天级别及以上的周期，使用 {天}D{小时}H 格式
            if (
              periodType === "day" ||
              periodType === "week" ||
              periodType === "month" ||
              periodType === "year"
            ) {
              if (days > 0) {
                return `${days}D ${hours}H`;
              } else if (hours > 0) {
                return `${hours}H ${minutes}M`;
              } else if (minutes > 0) {
                return `${minutes}M`;
              } else {
                return `${seconds}s`;
              }
            }

            // 对于小时及以下的周期，使用传统时间格式
            if (hours > 0) {
              return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
            } else if (minutes > 0) {
              return `${minutes}:${String(seconds).padStart(2, "0")}`;
            } else {
              return `${seconds}s`;
            }
          };

          const periodMs = getPeriodMs(period.type, period.span);
          const currentTime = Date.now();
          const lastBarTimestamp = data.timestamp;
          const nextBarTimestamp = lastBarTimestamp + periodMs;

          // 计算剩余时间，如果当前时间超过了预期的下一个K线时间，则循环到下一个周期
          let remainingMs = nextBarTimestamp - currentTime;
          if (remainingMs < 0) {
            // 计算已经过了多少个周期
            const periodsElapsed =
              Math.floor(Math.abs(remainingMs) / periodMs) + 1;
            const adjustedNextBarTimestamp =
              lastBarTimestamp + periodMs * periodsElapsed;
            remainingMs = adjustedNextBarTimestamp - currentTime;
          }
          remainingMs = Math.max(0, remainingMs);
          const countdownText = formatCountdown(remainingMs, period.type);

          const countdownSize = size * 0.85;
          const countdownPaddingTop = paddingTop * 0.7;
          const countdownPaddingBottom = paddingBottom * 0.7;
          const countdownPaddingLeft = paddingLeft * 0.8;
          const countdownPaddingRight = paddingRight * 0.8;
          const textHalfHeight = countdownSize / 2;

          belowY += countdownPaddingTop + textHalfHeight;
          const textY = belowY;
          belowY += textHalfHeight + countdownPaddingBottom;

          const countdownTextWidth =
            countdownPaddingLeft +
            calcTextWidth(countdownText, countdownSize, weight, family) +
            countdownPaddingRight;
          textWidth = Math.max(textWidth, countdownTextWidth);

          textFigures.push({
            name: "text",
            attrs: {
              x,
              y: textY - 2,
              width: countdownTextWidth,
              height:
                countdownPaddingTop + countdownSize + countdownPaddingBottom,
              text: countdownText,
              align: textAlgin,
              baseline: "middle",
            },
            styles: {
              color: lastPriceMarkTextStyles.color,
              size: countdownSize,
              family: lastPriceMarkTextStyles.family,
              weight: lastPriceMarkTextStyles.weight,
              backgroundColor,
              paddingLeft: countdownPaddingLeft,
              paddingRight: countdownPaddingRight,
              paddingTop: countdownPaddingTop,
              paddingBottom: countdownPaddingBottom,
              borderRadius: lastPriceMarkTextStyles.borderRadius,
              borderSize: lastPriceMarkTextStyles.borderSize,
              borderColor: lastPriceMarkTextStyles.borderColor,
              borderStyle: lastPriceMarkTextStyles.borderStyle,
              borderDashedValue: lastPriceMarkTextStyles.borderDashedValue,
              style: lastPriceMarkTextStyles.style,
            },
          });
        }

        lastPriceMarkStyles.extendTexts.forEach((item, index) => {
          const text = formatExtendText({ type: "last_price", data, index });
          if (text.length > 0 && item.show) {
            const textHalfHeight = item.size / 2;
            let textY = 0;
            if (item.position === "above_price") {
              aboveY -= item.paddingBottom + textHalfHeight;
              textY = aboveY;
              aboveY -= textHalfHeight + item.paddingTop;
            } else {
              belowY += item.paddingTop + textHalfHeight;
              textY = belowY;
              belowY += textHalfHeight + item.paddingBottom;
            }
            textWidth = Math.max(
              textWidth,
              item.paddingLeft +
                calcTextWidth(text, item.size, item.weight, item.family) +
                item.paddingRight
            );
            textFigures.push({
              name: "text",
              attrs: {
                x,
                y: textY,
                width: textWidth,
                height: item.paddingTop + item.size + item.paddingBottom,
                text,
                align: textAlgin,
                baseline: "middle",
              },
              styles: { ...item, backgroundColor },
            });
          }
        });
        textFigures.forEach(figure => {
          figure.attrs.width = textWidth;
          this.createFigure(figure)?.draw(ctx);
        });
      }
    }
  }

  // 清理定时器
  destroy(): void {
    if (this._countdownTimer !== null) {
      window.clearInterval(this._countdownTimer);
      this._countdownTimer = null;
    }
  }
}
