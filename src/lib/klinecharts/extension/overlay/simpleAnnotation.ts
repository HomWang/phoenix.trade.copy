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
import { isFunction, isValid } from "../../common/utils/typeChecks";

const simpleAnnotation: OverlayTemplate = {
  name: "simpleAnnotation",
  totalStep: 2,
  styles: {
    line: { style: "dashed" },
  },
  createPointFigures: ({ overlay, coordinates }) => {
    let text = "";
    if (isValid(overlay.extendData)) {
      if (!isFunction(overlay.extendData)) {
        text = (overlay.extendData ?? "") as string;
      } else {
        text = overlay.extendData(overlay) as string;
      }
    }

    const startX = coordinates[0].x;
    const startY = coordinates[0].y - 6;
    const lineEndY = startY - 50;
    const arrowEndY = lineEndY - 5;

    // 处理文本换行
    const textSize = overlay.styles?.text?.size || 12;
    const lineHeight = textSize + 4; // 行高 = 字体大小 + 间距

    // 将文本按换行符分割
    const lines = text.split("\n");

    // 创建多个文本 figure
    const textFigures = lines.map((line, index) => ({
      type: "text",
      attrs: {
        x: startX,
        y: arrowEndY - (lines.length - 1 - index) * lineHeight,
        text: line,
        align: "center",
        baseline: "bottom",
      },
      ignoreEvent: false,
    }));

    return [
      {
        type: "line",
        attrs: {
          coordinates: [
            { x: startX, y: startY },
            { x: startX, y: lineEndY },
          ],
        },
        ignoreEvent: false,
      },
      {
        type: "polygon",
        attrs: {
          coordinates: [
            { x: startX, y: lineEndY },
            { x: startX - 4, y: arrowEndY },
            { x: startX + 4, y: arrowEndY },
          ],
        },
        ignoreEvent: false,
      },
      ...textFigures,
    ];
  },
};

export default simpleAnnotation;
