import { useState, useRef, useEffect } from "react";
import { Tooltip, ColorPicker, Dropdown, Modal, Input, Checkbox } from "antd";
import type { MenuProps } from "antd";
import {
  GripVertical,
  Lock,
  Trash2,
  Unlock,
  ChevronDown,
  Settings,
} from "lucide-react";
import { useTranslation } from "react-i18next";

interface TextAnnotationToolbarProps {
  visible: boolean;
  position: { x: number; y: number };
  overlayId: string;
  chartRef: React.RefObject<any>;
  onClose: () => void;
}

const TextAnnotationToolbar: React.FC<TextAnnotationToolbarProps> = ({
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
  const [fontSize, setFontSize] = useState(12);

  // 设置弹窗状态
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    text: "文本",
    fontSize: 12,
    color: "#FFFFFF",
    backgroundColor: "#1677ff",
    showBackground: true,
  });

  // 获取覆盖物数据
  useEffect(() => {
    if (visible && chartRef.current && overlayId) {
      const overlays = chartRef.current.getOverlays();
      const overlay = overlays.find((o: any) => o.id === overlayId);
      setOverlayData(overlay);

      // 从覆盖物获取当前配置
      if (overlay) {
        const text = overlay.extendData || "文本";
        const fontSize = overlay.styles?.text?.size || 12;
        const color = overlay.styles?.text?.color || "#FFFFFF";
        const bgColor = overlay.styles?.text?.backgroundColor || "#1677ff";

        setSettingsForm({
          text: text,
          fontSize: fontSize,
          color: color,
          backgroundColor: bgColor === "transparent" ? "#1677ff" : bgColor,
          showBackground: bgColor !== "transparent",
        });
        setFontSize(fontSize);
      }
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

  // 修改字体颜色
  const handleColorChange = (color: any) => {
    if (!chartRef.current || !overlayId) return;
    const overlays = chartRef.current.getOverlays();
    const overlay = overlays.find((o: any) => o.id === overlayId);
    chartRef.current.overrideOverlay({
      id: overlayId,
      styles: {
        text: {
          ...overlay?.styles?.text,
          color: color.toHexString(),
        },
      },
    });
    setSettingsForm(prev => ({ ...prev, color: color.toHexString() }));
  };

  // 修改填充颜色
  const handleBackgroundColorChange = (color: any) => {
    if (!chartRef.current || !overlayId) return;
    const overlays = chartRef.current.getOverlays();
    const overlay = overlays.find((o: any) => o.id === overlayId);
    chartRef.current.overrideOverlay({
      id: overlayId,
      styles: {
        text: {
          ...overlay?.styles?.text,
          backgroundColor: color.toHexString(),
        },
      },
    });
    setSettingsForm(prev => ({
      ...prev,
      backgroundColor: color.toHexString(),
    }));
  };

  // 修改字体大小
  const handleFontSizeChange = (value: number) => {
    if (!chartRef.current || !overlayId) return;
    const overlays = chartRef.current.getOverlays();
    const overlay = overlays.find((o: any) => o.id === overlayId);
    setFontSize(value);
    chartRef.current.overrideOverlay({
      id: overlayId,
      styles: {
        text: {
          ...overlay?.styles?.text,
          size: value,
        },
      },
    });
    setSettingsForm(prev => ({ ...prev, fontSize: value }));
  };

  // 字体大小菜单项（工具栏使用）
  const fontSizeMenuItems: MenuProps["items"] = [
    10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40,
  ].map(size => ({
    key: size.toString(),
    label: size,
    onClick: () => handleFontSizeChange(size),
  }));

  // 设置弹窗的字体大小菜单项（只更新状态）
  const settingsFontSizeMenuItems: MenuProps["items"] = [
    10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40,
  ].map(size => ({
    key: size.toString(),
    label: size,
    onClick: () => {
      setFontSize(size);
      setSettingsForm(prev => ({ ...prev, fontSize: size }));
    },
  }));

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

  // 打开设置弹窗
  const handleOpenSettings = () => {
    setSettingsVisible(true);
  };

  // 保存设置
  const handleSaveSettings = () => {
    if (!chartRef.current || !overlayId) return;

    const overlays = chartRef.current.getOverlays();
    const overlay = overlays.find((o: any) => o.id === overlayId);

    chartRef.current.overrideOverlay({
      id: overlayId,
      extendData: settingsForm.text,
      styles: {
        ...overlay?.styles,
        text: {
          ...overlay?.styles?.text,
          size: settingsForm.fontSize,
          color: settingsForm.color,
          backgroundColor: settingsForm.showBackground
            ? settingsForm.backgroundColor
            : "transparent",
        },
      },
    });

    setSettingsVisible(false);
  };

  if (!visible) return null;

  return (
    <>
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

        {/* 字体颜色选择器 */}
        <Tooltip title={t("kline.toolbar.textColor")}>
          <div>
            <ColorPicker
              value={settingsForm.color}
              size="small"
              onChange={handleColorChange}
            />
          </div>
        </Tooltip>

        {/* 填充颜色选择器 */}
        <Tooltip title={t("kline.toolbar.backgroundColor")}>
          <div>
            <ColorPicker
              value={settingsForm.backgroundColor}
              size="small"
              onChange={handleBackgroundColorChange}
            />
          </div>
        </Tooltip>

        {/* 字体大小 */}
        <Dropdown
          menu={{ items: fontSizeMenuItems }}
          trigger={["click"]}
          rootClassName={"h-[200px] overflow-y-auto"}
        >
          <Tooltip title={t("kline.toolbar.fontSize")}>
            <div className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-gray-400 hover:bg-gray-700 hover:text-white">
              <span className="text-xs">{fontSize}</span>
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

        {/* 设置 */}
        <Tooltip title={t("kline.toolbar.settings")}>
          <div
            className="cursor-pointer rounded p-1 text-gray-400 hover:bg-gray-700 hover:text-white"
            onClick={handleOpenSettings}
          >
            <Settings size={16} />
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

      {/* 设置弹窗 */}
      <Modal
        title={t("kline.toolbar.textSettings")}
        open={settingsVisible}
        onOk={handleSaveSettings}
        onCancel={() => setSettingsVisible(false)}
        okText={t("common.confirm")}
        cancelText={t("common.cancel")}
        width={420}
      >
        <div className="mt-4 space-y-4">
          {/* 文本内容 */}
          <div className="flex items-center">
            {/* 字体颜色 */}
            <div>
              <ColorPicker
                value={settingsForm.color}
                onChange={color =>
                  setSettingsForm(prev => ({
                    ...prev,
                    color: color.toHexString(),
                  }))
                }
                size="small"
              />
            </div>

            {/* 字体大小 */}
            <div className="ms-2">
              <Dropdown
                menu={{ items: settingsFontSizeMenuItems }}
                trigger={["click"]}
                rootClassName={"h-[200px] overflow-y-auto"}
              >
                <Tooltip title={t("kline.toolbar.fontSize")}>
                  <div className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-gray-400 hover:bg-gray-700 hover:text-white">
                    <span className="text-xs">{settingsForm.fontSize}</span>
                    <ChevronDown size={12} />
                  </div>
                </Tooltip>
              </Dropdown>
            </div>
          </div>
          <div>
            <Input.TextArea
              value={settingsForm.text}
              onChange={e =>
                setSettingsForm(prev => ({ ...prev, text: e.target.value }))
              }
              rows={3}
              placeholder={t("kline.toolbar.enterText")}
            />
          </div>

          {/* 背景设置 */}
          <div className="flex h-6 items-center leading-6">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={settingsForm.showBackground}
                onChange={e =>
                  setSettingsForm(prev => ({
                    ...prev,
                    showBackground: e.target.checked,
                  }))
                }
              >
                {t("kline.toolbar.showBackground")}
              </Checkbox>
            </div>
            {settingsForm.showBackground && (
              <ColorPicker
                value={settingsForm.backgroundColor}
                onChange={color =>
                  setSettingsForm(prev => ({
                    ...prev,
                    backgroundColor: color.toHexString(),
                  }))
                }
                size="small"
              />
            )}
          </div>
        </div>
      </Modal>
    </>
  );
};

export default TextAnnotationToolbar;
