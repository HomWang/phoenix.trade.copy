import type Coordinate from "../../common/Coordinate";
import type { FigureTemplate } from "../../component/Figure";

type TradeTagFigureAttrs = {
  x: number;
  y: number;
  r: number;
  label: string;
  bgColor: string;
  textColor: string;
  fontSize: number;
  fontWeight: CanvasFontWeight;
  fontFamily?: string;
};

type TradeTagFigureStyles = Record<string, never>;

const tradeTagFigure: FigureTemplate<
  TradeTagFigureAttrs,
  TradeTagFigureStyles
> = {
  name: "tradeTagFigure",
  draw: (ctx, attrs) => {
    const {
      x,
      y,
      r,
      label,
      bgColor,
      textColor,
      fontSize,
      fontWeight,
      fontFamily,
    } = attrs;

    const size = r * 2;
    const half = size / 2;
    const radius = 4;
    const left = x - half;
    const top = y - half;

    ctx.beginPath();
    ctx.moveTo(left + radius, top);
    ctx.lineTo(left + size - radius, top);
    ctx.quadraticCurveTo(left + size, top, left + size, top + radius);
    ctx.lineTo(left + size, top + size - radius);
    ctx.quadraticCurveTo(
      left + size,
      top + size,
      left + size - radius,
      top + size
    );
    ctx.lineTo(left + radius, top + size);
    ctx.quadraticCurveTo(left, top + size, left, top + size - radius);
    ctx.lineTo(left, top + radius);
    ctx.quadraticCurveTo(left, top, left + radius, top);
    ctx.closePath();
    ctx.fillStyle = bgColor;
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily || "Arial"}`;
    ctx.fillText(label, x, y);
  },
  checkEventOn: (coordinate: Coordinate, attrs) => {
    const size = attrs.r * 2;
    const half = size / 2;
    return (
      coordinate.x >= attrs.x - half &&
      coordinate.x <= attrs.x + half &&
      coordinate.y >= attrs.y - half &&
      coordinate.y <= attrs.y + half
    );
  },
};

export default tradeTagFigure;
