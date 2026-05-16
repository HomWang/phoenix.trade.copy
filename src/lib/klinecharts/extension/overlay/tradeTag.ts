import type { OverlayTemplate } from "../../component/Overlay";
import { isFunction, isValid } from "../../common/utils/typeChecks";

type TradeTagExtendData = {
  label?: string;
  offsetY?: number;
  color?: string;
};

const tradeTag: OverlayTemplate = {
  name: "tradeTag",
  totalStep: 1,
  needDefaultPointFigure: false,
  createPointFigures: ({ overlay, coordinates }) => {
    let label = "";
    let offsetY = 0;
    let overrideColor: string | undefined;
    if (isValid(overlay.extendData)) {
      if (isFunction(overlay.extendData)) {
        const data = overlay.extendData(overlay) as TradeTagExtendData;
        label = data?.label || "";
        offsetY = data?.offsetY ?? 0;
        overrideColor = data?.color;
      } else {
        const data = overlay.extendData as TradeTagExtendData;
        label = data?.label || "";
        offsetY = data?.offsetY ?? 0;
        overrideColor = data?.color;
      }
    }

    const x = coordinates[0].x;
    const y = coordinates[0].y + offsetY;
    const color =
      overrideColor ||
      overlay.styles?.circle?.color ||
      overlay.styles?.text?.backgroundColor ||
      overlay.styles?.text?.color ||
      "#FFFFFF";
    const size = overlay.styles?.text?.size || 12;
    const weight = overlay.styles?.text?.weight || "bold";
    const fontFamily = overlay.styles?.text?.family || "Arial";

    return [
      {
        type: "tradeTagFigure",
        attrs: {
          x,
          y,
          r: 8,
          label,
          bgColor: color,
          textColor: "#FFFFFF",
          fontSize: size,
          fontWeight: weight,
          fontFamily,
        },
        styles: {},
        ignoreEvent: false,
      },
    ];
  },
};

export default tradeTag;
