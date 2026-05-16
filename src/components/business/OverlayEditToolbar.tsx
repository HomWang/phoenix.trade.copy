import { useState, useRef, useEffect } from "react";
import { Tooltip, ColorPicker, Dropdown } from "antd";
import type { MenuProps } from "antd";
import { GripVertical, Lock, Trash2, Unlock, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

interface OverlayEditToolbarProps {
  visible: boolean;
  position: { x: number; y: number };
  overlayId: string;
  chartRef: React.RefObject<any>;
  onClose: () => void;
}

const OverlayEditToolbar: React.FC<OverlayEditToolbarProps> = ({
  visible,
  position,
  overlayId,
  chartRef,
  onClose,
}) => {
  const { t } = useTranslation();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [currentPosition, setCurrentPosition] = useState(position);
  const [overlayData, setOverlayData] = useState<any>(null);
  const [lineWidth, setLineWidth] = useState(1);
  const [lineStyle, setLineStyle] = useState<"solid" | "dashed">("solid");

  // 获取覆盖物数据
  useEffect(() => {
    if (visible && chartRef.current && overlayId) {
      const overlays = chartRef.current.getOverlays();
      const overlay = overlays.find((o: any) => o.id === overlayId);
      setOverlayData(overlay);
    }
  }, [visible, overlayId, chartRef]);

  // 实时监听覆盖物状态变化（例如锁定所有画线时）
  useEffect(() => {
    if (!visible || !chartRef.current || !overlayId) return;

    const checkOverlayState = () => {
      const overlays = chartRef.current.getOverlays();
      const overlay = overlays.find((o: any) => o.id === overlayId);
      if (overlay && overlay.lock !== overlayData?.lock) {
        setOverlayData(overlay);
      }
    };

    // 每 100ms 检查一次状态
    const interval = setInterval(checkOverlayState, 100);

    return () => clearInterval(interval);
  }, [visible, overlayId, chartRef, overlayData?.lock]);

  // 更新位置
  useEffect(() => {
    setCurrentPosition(position);
  }, [position]);

  // 拖拽处理
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!toolbarRef.current) return;
    setIsDragging(true);
    const rect = toolbarRef.current.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      setCurrentPosition({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y,
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  // 修改颜色
  const handleColorChange = (color: any) => {
    if (!chartRef.current || !overlayId) return;
    chartRef.current.overrideOverlay({
      id: overlayId,
      styles: {
        line: {
          color: color.toHexString(),
        },
      },
    });
  };

  // 修改线条粗细
  const handleWidthChange = (value: number) => {
    if (!chartRef.current || !overlayId) return;
    setLineWidth(value);
    chartRef.current.overrideOverlay({
      id: overlayId,
      styles: {
        line: {
          size: value,
        },
      },
    });
  };

  // 修改线条样式
  const handleStyleChange = (value: "solid" | "dashed") => {
    if (!chartRef.current || !overlayId) return;
    setLineStyle(value);
    chartRef.current.overrideOverlay({
      id: overlayId,
      styles: {
        line: {
          style: value,
        },
      },
    });
  };

  // 线条粗细菜单项
  const widthMenuItems: MenuProps["items"] = [
    {
      key: "1",
      label: (
        <div className="flex items-center gap-2">
          <div
            className="bg-current"
            style={{ width: "20px", height: "1px" }}
          />
          <span>1px</span>
        </div>
      ),
      onClick: () => handleWidthChange(1),
    },
    {
      key: "2",
      label: (
        <div className="flex items-center gap-2">
          <div
            className="bg-current"
            style={{ width: "20px", height: "2px" }}
          />
          <span>2px</span>
        </div>
      ),
      onClick: () => handleWidthChange(2),
    },
    {
      key: "3",
      label: (
        <div className="flex items-center gap-2">
          <div
            className="bg-current"
            style={{ width: "20px", height: "3px" }}
          />
          <span>3px</span>
        </div>
      ),
      onClick: () => handleWidthChange(3),
    },
    {
      key: "4",
      label: (
        <div className="flex items-center gap-2">
          <div
            className="bg-current"
            style={{ width: "20px", height: "4px" }}
          />
          <span>4px</span>
        </div>
      ),
      onClick: () => handleWidthChange(4),
    },
  ];

  // 线条样式菜单项
  const styleMenuItems: MenuProps["items"] = [
    {
      key: "solid",
      label: (
        <div className="flex items-center gap-2">
          <div
            style={{
              width: "20px",
              height: "0px",
              borderBottom: "1px solid currentColor",
            }}
          />
          <span>{t("kline.toolbar.solid")}</span>
        </div>
      ),
      onClick: () => handleStyleChange("solid"),
    },
    {
      key: "dashed",
      label: (
        <div className="flex items-center gap-2">
          <div
            style={{
              width: "20px",
              height: "0px",
              borderBottom: "1px dashed currentColor",
            }}
          />
          <span>{t("kline.toolbar.dashed")}</span>
        </div>
      ),
      onClick: () => handleStyleChange("dashed"),
    },
  ];

  // 锁定/解锁
  const handleToggleLock = () => {
    if (!chartRef.current || !overlayId) return;
    const isLocked = overlayData?.lock || false;
    chartRef.current.overrideOverlay({
      id: overlayId,
      lock: !isLocked,
    });
    setOverlayData({ ...overlayData, lock: !isLocked });
  };

  // 删除
  const handleDelete = () => {
    if (!chartRef.current || !overlayId) return;

    // 移除 onRemoved 的阻止逻辑，允许删除
    chartRef.current.overrideOverlay({
      id: overlayId,
      lock: false,
      onRemoved: undefined,
    });

    console.log("Deleting overlay:", overlayId);
    chartRef.current.removeOverlay({ id: overlayId });
    onClose();
  };

  if (!visible) return null;

  return (
    <div
      ref={toolbarRef}
      className="fixed z-50 flex items-center gap-2 rounded-lg bg-gray-800 p-2 shadow-2xl"
      style={{
        left: `${currentPosition.x}px`,
        top: `${currentPosition.y}px`,
        cursor: isDragging ? "grabbing" : "default",
      }}
    >
      {/* 拖拽手柄 */}
      <div
        className="cursor-grab text-gray-400 hover:text-white active:cursor-grabbing"
        onMouseDown={handleMouseDown}
      >
        <GripVertical size={16} />
      </div>

      {/* 分割线 */}
      <div className="h-6 w-px bg-gray-600" />

      {/* 颜色选择器 */}
      <Tooltip title={t("kline.toolbar.color")}>
        <div>
          <ColorPicker
            defaultValue="#1677ff"
            size="small"
            onChange={handleColorChange}
          />
        </div>
      </Tooltip>

      {/* 线条粗细 */}
      <Dropdown menu={{ items: widthMenuItems }} trigger={["click"]}>
        <Tooltip title={t("kline.toolbar.lineWidth")}>
          <div className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-gray-400 hover:bg-gray-700 hover:text-white">
            <div
              className="bg-current"
              style={{ width: "16px", height: `${lineWidth}px` }}
            />
            <ChevronDown size={12} />
          </div>
        </Tooltip>
      </Dropdown>

      {/* 线条样式 */}
      <Dropdown menu={{ items: styleMenuItems }} trigger={["click"]}>
        <Tooltip title={t("kline.toolbar.lineStyle")}>
          <div className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-gray-400 hover:bg-gray-700 hover:text-white">
            <div
              style={
                lineStyle === "solid"
                  ? {
                      width: "16px",
                      height: "0px",
                      borderBottom: "1px solid currentColor",
                    }
                  : {
                      width: "16px",
                      height: "0px",
                      borderBottom: "1px dashed currentColor",
                    }
              }
            />
            <ChevronDown size={12} />
          </div>
        </Tooltip>
      </Dropdown>

      {/* 分割线 */}
      <div className="h-6 w-px bg-gray-600" />

      {/* 锁定/解锁 */}
      <Tooltip
        title={
          overlayData?.lock
            ? t("kline.toolbar.unlock")
            : t("kline.toolbar.lock")
        }
      >
        <div
          className="cursor-pointer rounded p-1 text-gray-400 hover:bg-gray-700 hover:text-white"
          onClick={handleToggleLock}
        >
          {overlayData?.lock ? <Lock size={16} /> : <Unlock size={16} />}
        </div>
      </Tooltip>

      {/* 删除 */}
      <Tooltip title={t("kline.toolbar.delete")}>
        <div
          className="cursor-pointer rounded p-1 text-gray-400 hover:bg-red-600 hover:text-white"
          onClick={handleDelete}
        >
          <Trash2 size={16} />
        </div>
      </Tooltip>
    </div>
  );
};

export default OverlayEditToolbar;
