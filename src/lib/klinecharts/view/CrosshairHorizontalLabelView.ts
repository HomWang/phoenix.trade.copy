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

import type Bounding from "../common/Bounding";
import type Crosshair from "../common/Crosshair";
import type {
  CrosshairStyle,
  CrosshairDirectionStyle,
  StateTextStyle,
} from "../common/Styles";
import { isString } from "../common/utils/typeChecks";
import { createFont } from "../common/utils/canvas";
import { SymbolDefaultPrecisionConstants } from "../common/SymbolInfo";

import type { Axis } from "../component/Axis";
import type YAxis from "../component/YAxis";

import type { TextAttrs } from "../extension/figure/text";

import type ChartStore from "../Store";

import View from "./View";

export default class CrosshairHorizontalLabelView<
  C extends Axis = YAxis,
> extends View<C> {
  override drawImp(ctx: CanvasRenderingContext2D): void {
    const widget = this.getWidget();
    const pane = widget.getPane();
    const chartStore = widget.getPane().getChart().getChartStore();
    const crosshair = chartStore.getCrosshair();
    if (isString(crosshair.paneId) && this.compare(crosshair, pane.getId())) {
      const styles = chartStore.getStyles().crosshair;
      if (styles.show) {
        const directionStyles = this.getDirectionStyles(styles);
        const textStyles = directionStyles.text;
        if (directionStyles.show && textStyles.show) {
          const bounding = widget.getBounding();
          const axis = pane.getAxisComponent();
          const text = this.getText(crosshair, chartStore, axis);
          const yAxis = axis as unknown as YAxis;
          ctx.font = createFont(
            textStyles.size,
            textStyles.weight,
            textStyles.family
          );

          // 如果正在拖拽交易线，隐藏差价显示和百分比显示、价格标签
          const chart = widget.getPane().getChart();
          const isDraggingTradingLine = (chart as any)._isDraggingTradingLine;

          if (isDraggingTradingLine) {
            return;
          }

          this.createFigure({
            name: "text",
            attrs: this.getTextAttrs(
              text,
              ctx.measureText(text).width,
              crosshair,
              bounding,
              axis,
              textStyles
            ),
            styles: textStyles,
          })?.draw(ctx);

          // 显示当前价格与最新K线价格的差价和百分比（自定义源码修改）
          if (yAxis.isInCandle?.()) {
            const horizontalStyles =
              directionStyles as typeof directionStyles & {
                priceDiff?: {
                  showDiff: boolean;
                  showPercentage: boolean;
                  leverage: number;
                };
              };
            const priceDiffConfig = horizontalStyles.priceDiff;

            if (
              priceDiffConfig &&
              (priceDiffConfig.showDiff || priceDiffConfig.showPercentage)
            ) {
              const dataList = chartStore.getDataList();
              const latestData = dataList[dataList.length - 1];
              if (latestData) {
                const currentPrice = axis.convertFromPixel(crosshair.y!);
                const latestPrice = latestData.close;
                const priceDiff = currentPrice - latestPrice;
                const precision = chartStore.getSymbol()?.pricePrecision ?? 2;

                // 计算百分比
                const percentageChange = (priceDiff / latestPrice) * 100;
                const leveragedPercentage =
                  percentageChange * (priceDiffConfig.leverage || 1);

                const diffColor = priceDiff >= 0 ? "#0ecb81" : "#f6465d";

                let offsetY = 0;

                // 显示差价百分比（在价格上方）
                if (priceDiffConfig.showPercentage) {
                  const percentageText = `${leveragedPercentage.toFixed(2)}%${priceDiffConfig.leverage > 1 ? ` (${priceDiffConfig.leverage}x)` : ""}`;
                  const percentageTextWidth =
                    ctx.measureText(percentageText).width;
                  const percentageY =
                    crosshair.y! -
                    textStyles.size -
                    textStyles.paddingTop -
                    textStyles.paddingBottom +
                    2;

                  this.createFigure({
                    name: "text",
                    attrs: {
                      ...this.getTextAttrs(
                        percentageText,
                        percentageTextWidth,
                        { ...crosshair, y: percentageY },
                        bounding,
                        axis,
                        textStyles
                      ),
                      y: percentageY,
                      text: percentageText,
                    },
                    styles: {
                      ...textStyles,
                      color: "#ffffff",
                      size: textStyles.size * 0.85,
                      backgroundColor: diffColor,
                    },
                  })?.draw(ctx);

                  offsetY += textStyles.size + 2;
                }

                // 显示差价（在价格下方）
                if (priceDiffConfig.showDiff) {
                  const diffText = `${priceDiff.toFixed(precision)}`;
                  const diffTextWidth = ctx.measureText(diffText).width;
                  const diffY =
                    crosshair.y! +
                    textStyles.size +
                    textStyles.paddingTop +
                    textStyles.paddingBottom -
                    2;

                  this.createFigure({
                    name: "text",
                    attrs: {
                      ...this.getTextAttrs(
                        diffText,
                        diffTextWidth,
                        { ...crosshair, y: diffY },
                        bounding,
                        axis,
                        textStyles
                      ),
                      y: diffY,
                      text: diffText,
                    },
                    styles: {
                      ...textStyles,
                      color: "#ffffff",
                      size: textStyles.size * 0.85,
                      backgroundColor: diffColor,
                    },
                  })?.draw(ctx);
                }
              }
            }
          }
        }
      }
    }
  }

  protected compare(crosshair: Crosshair, paneId: string): boolean {
    return crosshair.paneId === paneId;
  }

  protected getDirectionStyles(
    styles: CrosshairStyle
  ): CrosshairDirectionStyle {
    return styles.horizontal;
  }

  protected getText(
    crosshair: Crosshair,
    chartStore: ChartStore,
    axis: Axis
  ): string {
    const yAxis = axis as unknown as YAxis;
    const value = axis.convertFromPixel(crosshair.y!);
    let precision = 0;
    let shouldFormatBigNumber = false;
    if (yAxis.isInCandle()) {
      precision =
        chartStore.getSymbol()?.pricePrecision ??
        SymbolDefaultPrecisionConstants.PRICE;
    } else {
      const indicators = chartStore.getIndicatorsByPaneId(crosshair.paneId!);
      indicators.forEach(indicator => {
        precision = Math.max(indicator.precision, precision);
        shouldFormatBigNumber ||= indicator.shouldFormatBigNumber;
      });
    }
    const yAxisRange = yAxis.getRange();
    let text = yAxis.displayValueToText(
      yAxis.realValueToDisplayValue(
        yAxis.valueToRealValue(value, { range: yAxisRange }),
        { range: yAxisRange }
      ),
      precision
    );

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- ignore
    if (shouldFormatBigNumber) {
      text = chartStore.getInnerFormatter().formatBigNumber(text);
    }
    return chartStore
      .getDecimalFold()
      .format(chartStore.getThousandsSeparator().format(text));
  }

  protected getTextAttrs(
    text: string,
    _textWidth: number,
    crosshair: Crosshair,
    bounding: Bounding,
    axis: Axis,
    _styles: StateTextStyle
  ): TextAttrs {
    const yAxis = axis as unknown as YAxis;
    let x = 0;
    let textAlign: CanvasTextAlign = "left";
    if (yAxis.isFromZero()) {
      x = 0;
      textAlign = "left";
    } else {
      x = bounding.width;
      textAlign = "right";
    }

    return { x, y: crosshair.y!, text, align: textAlign, baseline: "middle" };
  }
}
