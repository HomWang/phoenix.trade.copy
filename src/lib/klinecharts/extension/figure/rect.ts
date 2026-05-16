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

import type Coordinate from "../../common/Coordinate";
import type { RectStyle } from "../../common/Styles";
import { isTransparent } from "../../common/utils/color";
import { isString } from "../../common/utils/typeChecks";

import { type FigureTemplate, DEVIATION } from "../../component/Figure";

export function checkCoordinateOnRect(
  coordinate: Coordinate,
  attrs: RectAttrs | RectAttrs[]
): boolean {
  let rects: RectAttrs[] = [];
  rects = rects.concat(attrs);
  for (const rect of rects) {
    let x = rect.x;
    let width = rect.width;
    if (width < DEVIATION * 2) {
      x -= DEVIATION;
      width = DEVIATION * 2;
    }
    let y = rect.y;
    let height = rect.height;
    if (height < DEVIATION * 2) {
      y -= DEVIATION;
      height = DEVIATION * 2;
    }
    if (
      coordinate.x >= x &&
      coordinate.x <= x + width &&
      coordinate.y >= y &&
      coordinate.y <= y + height
    ) {
      return true;
    }
  }
  return false;
}

export function drawRect(
  ctx: CanvasRenderingContext2D,
  attrs: RectAttrs | RectAttrs[],
  styles: Partial<RectStyle>
): void {
  let rects: RectAttrs[] = [];
  rects = rects.concat(attrs);
  const {
    style = "fill",
    color = "transparent",
    borderSize = 1,
    borderColor = "transparent",
    borderStyle = "solid",
    borderRadius: r = 0,
    borderLeftRadius,
    borderRightRadius,
    borderDashedValue = [2, 2],
  } = styles;

  // 如果指定了左右圆角，使用自定义绘制
  const hasCustomRadius =
    borderLeftRadius !== undefined || borderRightRadius !== undefined;

  // eslint-disable-next-line @typescript-eslint/unbound-method, @typescript-eslint/no-unnecessary-condition -- ignore
  const draw = ctx.roundRect ?? ctx.rect;
  const solid =
    (style === "fill" || styles.style === "stroke_fill") &&
    (!isString(color) || !isTransparent(color));

  if (solid) {
    ctx.fillStyle = color;
    rects.forEach(({ x, y, width: w, height: h }) => {
      ctx.beginPath();
      if (hasCustomRadius) {
        drawRectWithCustomRadius(
          ctx,
          x,
          y,
          w,
          h,
          borderLeftRadius ?? 0,
          borderRightRadius ?? 0
        );
      } else {
        draw.call(ctx, x, y, w, h, r);
      }
      ctx.closePath();
      ctx.fill();
    });
  }
  if (
    (style === "stroke" || styles.style === "stroke_fill") &&
    borderSize > 0 &&
    !isTransparent(borderColor)
  ) {
    ctx.strokeStyle = borderColor;
    ctx.fillStyle = borderColor;
    ctx.lineWidth = borderSize;
    if (borderStyle === "dashed") {
      ctx.setLineDash(borderDashedValue);
    } else {
      ctx.setLineDash([]);
    }
    const correction = borderSize % 2 === 1 ? 0.5 : 0;
    const doubleCorrection = Math.round(correction * 2);
    rects.forEach(({ x, y, width: w, height: h }) => {
      if (w > borderSize * 2 && h > borderSize * 2) {
        ctx.beginPath();
        if (hasCustomRadius) {
          drawRectWithCustomRadius(
            ctx,
            x + correction,
            y + correction,
            w - doubleCorrection,
            h - doubleCorrection,
            borderLeftRadius ?? 0,
            borderRightRadius ?? 0
          );
        } else {
          draw.call(
            ctx,
            x + correction,
            y + correction,
            w - doubleCorrection,
            h - doubleCorrection,
            r
          );
        }
        ctx.closePath();
        ctx.stroke();
      } else {
        if (!solid) {
          ctx.fillRect(x, y, w, h);
        }
      }
    });
  }
}

function drawRectWithCustomRadius(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  leftRadius: number | number[],
  rightRadius: number | number[]
): void {
  // 处理数组形式的圆角
  const topLeftRadius = Array.isArray(leftRadius)
    ? (leftRadius[0] ?? 0)
    : leftRadius;
  const bottomLeftRadius = Array.isArray(leftRadius)
    ? (leftRadius[1] ?? leftRadius)
    : leftRadius;
  const topRightRadius = Array.isArray(rightRadius)
    ? (rightRadius[0] ?? 0)
    : rightRadius;
  const bottomRightRadius = Array.isArray(rightRadius)
    ? (rightRadius[1] ?? rightRadius)
    : rightRadius;

  ctx.moveTo(x + topLeftRadius, y);
  ctx.lineTo(x + width - topRightRadius, y);
  if (topRightRadius > 0) {
    ctx.arcTo(x + width, y, x + width, y + topRightRadius, topRightRadius);
  }
  ctx.lineTo(x + width, y + height - bottomRightRadius);
  if (bottomRightRadius > 0) {
    ctx.arcTo(
      x + width,
      y + height,
      x + width - bottomRightRadius,
      y + height,
      bottomRightRadius
    );
  }
  ctx.lineTo(x + bottomLeftRadius, y + height);
  if (bottomLeftRadius > 0) {
    ctx.arcTo(
      x,
      y + height,
      x,
      y + height - bottomLeftRadius,
      bottomLeftRadius
    );
  }
  ctx.lineTo(x, y + topLeftRadius);
  if (topLeftRadius > 0) {
    ctx.arcTo(x, y, x + topLeftRadius, y, topLeftRadius);
  }
}

export interface RectAttrs {
  x: number;
  y: number;
  width: number;
  height: number;
}

const rect: FigureTemplate<RectAttrs | RectAttrs[], Partial<RectStyle>> = {
  name: "rect",
  checkEventOn: checkCoordinateOnRect,
  draw: (
    ctx: CanvasRenderingContext2D,
    attrs: RectAttrs | RectAttrs[],
    styles: Partial<RectStyle>
  ) => {
    drawRect(ctx, attrs, styles);
  },
};

export default rect;
