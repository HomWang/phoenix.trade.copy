type LiquidationPoint = { price: number; depth: number };

type LiquidationSide = {
  upper: LiquidationPoint[];
  lower: LiquidationPoint[];
};

type KeyRef = { current: string };

export const LIQUIDATION_DEPTH_OVERLAY_ID = "liquidation_curve_axis";

export const cleanupLegacyLiquidationOverlay = (chart: any) => {
  const oldOverlay = (chart.getOverlays() || []).find(
    (overlay: any) => overlay.id === "liquidation_curve_main"
  );
  if (oldOverlay) {
    chart.removeOverlay(oldOverlay.id);
  }
};

export const syncLiquidationDepthChart = ({
  chart,
  show,
  currentPrice,
  levels,
  latestTimestamp,
  renderKeyRef,
}: {
  chart: any;
  show: boolean;
  currentPrice: number;
  levels: LiquidationSide;
  latestTimestamp: number;
  renderKeyRef: KeyRef;
}) => {
  const sampledUpper = levels.upper;
  const sampledLower = levels.lower;

  const points = [
    { timestamp: latestTimestamp, value: currentPrice },
    ...sampledUpper.map(item => ({
      timestamp: latestTimestamp,
      value: item.price,
    })),
    ...sampledLower.map(item => ({
      timestamp: latestTimestamp,
      value: item.price,
    })),
  ];

  const renderKey = `${Math.round(currentPrice * 1000) / 1000}|${sampledUpper
    .map(item => `${item.price}:${item.depth}`)
    .join(",")}|${sampledLower
    .map(item => `${item.price}:${item.depth}`)
    .join(",")}|${latestTimestamp}|1`;

  const existed = (chart.getOverlays() || []).some(
    (overlay: any) => overlay.id === LIQUIDATION_DEPTH_OVERLAY_ID
  );

  if (renderKeyRef.current === renderKey && existed) {
    return;
  }

  const payload = {
    name: "liquidationCurve",
    id: LIQUIDATION_DEPTH_OVERLAY_ID,
    lock: true,
    zLevel: -999,
    visible: true,
    points,
    extendData: {
      centerPrice: currentPrice,
      upper: sampledUpper,
      lower: sampledLower,
    },
  };

  if (existed) {
    chart.overrideOverlay(payload as any);
  } else {
    chart.createOverlay(payload as any);
  }

  const latestOverlay = (chart.getOverlays() || []).find(
    (overlay: any) => overlay.id === LIQUIDATION_DEPTH_OVERLAY_ID
  );
  renderKeyRef.current = renderKey;
};
