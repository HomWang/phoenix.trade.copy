import { useEffect, useState } from "react";
import { Tooltip } from "antd";
import {
  MousePointer2,
  Plus,
  Minus,
  ArrowRight,
  TrendingUp,
  Columns3,
  GitBranchPlus,
  BarChart2,
  Square,
  Circle,
  Triangle,
  Type,
  Tag,
  Ruler,
  Magnet,
  Lock,
  Unlock,
  EyeOff,
  Trash2,
  Check,
  MoveRight,
  MoveUpRight,
  MoveDown,
  ChevronsRight,
  ChevronsDown,
  Slash,
  Waves,
  CircleDot,
  PenTool,
  Hexagon,
  ChevronRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";
interface DrawingTool {
  id: string;
  name: string;
  icon: React.ReactNode;
  type: string | null;
  tooltip?: string;
}

interface DrawingToolGroup {
  defaultToolId: string; // 默认显示的工具ID
  tools: DrawingTool[];
}

interface KLineDrawingToolbarProps {
  chartRef: React.RefObject<any>;
  collapsed: boolean;
  symbol: string;
}

const KLineDrawingToolbar: React.FC<KLineDrawingToolbarProps> = ({
  chartRef,
  collapsed,
  symbol,
}) => {
  const { t } = useTranslation();
  const [selectedTool, setSelectedTool] = useState<string | null>("crosshair");
  const [continuousMode, setContinuousMode] = useState(false);
  const [magnetMode, setMagnetMode] = useState<"none" | "weak" | "strong">(
    "none"
  );
  const [allHidden, setAllHidden] = useState(false);
  const [allLocked, setAllLocked] = useState(false);
  const [openedSubMenu, setOpenedSubMenu] = useState<number | null>(null);
  const [submenuPosition, setSubmenuPosition] = useState({ x: 0, y: 0 });

  const drawingTools: DrawingToolGroup[] = [
    {
      defaultToolId: "crosshair",
      tools: [
        {
          id: "crosshair",
          name: t("kline.toolbar.crosshair"),
          icon: <Plus size={16} />,
          type: null,
          tooltip: t("kline.toolbar.crosshairTooltip"),
        },
        {
          id: "pointer",
          name: t("kline.toolbar.pointer"),
          icon: <MousePointer2 size={16} />,
          type: null,
          tooltip: t("kline.toolbar.pointerTooltip"),
        },
      ],
    },
    {
      defaultToolId: "segment",
      tools: [
        {
          id: "segment",
          name: t("kline.toolbar.segment"),
          icon: <Slash size={16} />,
          type: "segment",
          tooltip: t("kline.toolbar.segmentTooltip"),
        },
        {
          id: "arrow",
          name: t("kline.toolbar.arrow"),
          icon: <ArrowRight size={16} />,
          type: "arrow",
          tooltip: t("kline.toolbar.arrowTooltip"),
        },
        {
          id: "rayLine",
          name: t("kline.toolbar.rayLine"),
          icon: <MoveUpRight size={16} />,
          type: "rayLine",
          tooltip: t("kline.toolbar.rayLineTooltip"),
        },
        {
          id: "straightLine",
          name: t("kline.toolbar.straightLine"),
          icon: <TrendingUp size={16} />,
          type: "straightLine",
          tooltip: t("kline.toolbar.straightLineTooltip"),
        },
        {
          id: "parallelStraightLine",
          name: t("kline.toolbar.parallelStraightLine"),
          icon: <Columns3 size={16} style={{ transform: "rotate(90deg)" }} />,
          type: "parallelStraightLine",
          tooltip: t("kline.toolbar.parallelStraightLineTooltip"),
        },
        {
          id: "parallelRayLine",
          name: t("kline.toolbar.parallelRayLine"),
          icon: (
            <GitBranchPlus size={16} style={{ transform: "rotate(45deg)" }} />
          ),
          type: "parallelRayLine",
          tooltip: t("kline.toolbar.parallelRayLineTooltip"),
        },
      ],
    },
    {
      defaultToolId: "priceLine",
      tools: [
        {
          id: "priceLine",
          name: t("kline.toolbar.priceLine"),
          icon: <Minus size={16} style={{ opacity: 0.8 }} />,
          type: "priceLine",
          tooltip: t("kline.toolbar.priceLineTooltip"),
        },
        {
          id: "priceChannelLine",
          name: t("kline.toolbar.priceChannelLine"),
          icon: <BarChart2 size={16} />,
          type: "priceChannelLine",
          tooltip: t("kline.toolbar.priceChannelLineTooltip"),
        },
        {
          id: "horizontalSegment",
          name: t("kline.toolbar.horizontalSegment"),
          icon: <MoveRight size={16} style={{ strokeWidth: 2.5 }} />,
          type: "horizontalSegment",
          tooltip: t("kline.toolbar.horizontalSegmentTooltip"),
        },
        {
          id: "horizontalRayLine",
          name: t("kline.toolbar.horizontalRayLine"),
          icon: <ChevronsRight size={16} />,
          type: "horizontalRayLine",
          tooltip: t("kline.toolbar.horizontalRayLineTooltip"),
        },
        {
          id: "horizontalStraightLine",
          name: t("kline.toolbar.horizontalStraightLine"),
          icon: <Minus size={16} style={{ strokeWidth: 3 }} />,
          type: "horizontalStraightLine",
          tooltip: t("kline.toolbar.horizontalStraightLineTooltip"),
        },
        {
          id: "verticalSegment",
          name: t("kline.toolbar.verticalSegment"),
          icon: <MoveDown size={16} style={{ strokeWidth: 2.5 }} />,
          type: "verticalSegment",
          tooltip: t("kline.toolbar.verticalSegmentTooltip"),
        },
        {
          id: "verticalRayLine",
          name: t("kline.toolbar.verticalRayLine"),
          icon: <ChevronsDown size={16} />,
          type: "verticalRayLine",
          tooltip: t("kline.toolbar.verticalRayLineTooltip"),
        },
        {
          id: "verticalStraightLine",
          name: t("kline.toolbar.verticalStraightLine"),
          icon: (
            <Minus
              size={16}
              style={{ transform: "rotate(90deg)", strokeWidth: 3 }}
            />
          ),
          type: "verticalStraightLine",
          tooltip: t("kline.toolbar.verticalStraightLineTooltip"),
        },
      ],
    },
    {
      defaultToolId: "fibonacciLine",
      tools: [
        {
          id: "fibonacciLine",
          name: t("kline.toolbar.fibonacciLine"),
          icon: <TrendingUp size={16} style={{ transform: "scaleX(-1)" }} />,
          type: "fibonacciLine",
          tooltip: t("kline.toolbar.fibonacciLineTooltip"),
        },
        {
          id: "fibonacciSegment",
          name: t("kline.toolbar.fibonacciSegment"),
          icon: <BarChart2 size={16} style={{ transform: "rotate(90deg)" }} />,
          type: "fibonacciSegment",
          tooltip: t("kline.toolbar.fibonacciSegmentTooltip"),
        },
        {
          id: "fibonacciCircle",
          name: t("kline.toolbar.fibonacciCircle"),
          icon: <CircleDot size={16} />,
          type: "fibonacciCircle",
          tooltip: t("kline.toolbar.fibonacciCircleTooltip"),
        },
        {
          id: "fibonacciSpiral",
          name: t("kline.toolbar.fibonacciSpiral"),
          icon: <Waves size={16} style={{ transform: "rotate(90deg)" }} />,
          type: "fibonacciSpiral",
          tooltip: t("kline.toolbar.fibonacciSpiralTooltip"),
        },
        {
          id: "fibonacciSpeedResistanceFan",
          name: t("kline.toolbar.fibonacciSpeedResistanceFan"),
          icon: (
            <GitBranchPlus size={16} style={{ transform: "rotate(-45deg)" }} />
          ),
          type: "fibonacciSpeedResistanceFan",
          tooltip: t("kline.toolbar.fibonacciSpeedResistanceFanTooltip"),
        },
        {
          id: "fibonacciExtension",
          name: t("kline.toolbar.fibonacciExtension"),
          icon: <TrendingUp size={16} />,
          type: "fibonacciExtension",
          tooltip: t("kline.toolbar.fibonacciExtensionTooltip"),
        },
      ],
    },
    {
      defaultToolId: "threeWaves",
      tools: [
        {
          id: "threeWaves",
          name: t("kline.toolbar.threeWaves"),
          icon: <Waves size={16} />,
          type: "threeWaves",
          tooltip: t("kline.toolbar.threeWavesTooltip"),
        },
        {
          id: "fiveWaves",
          name: t("kline.toolbar.fiveWaves"),
          icon: <Waves size={16} style={{ strokeWidth: 2 }} />,
          type: "fiveWaves",
          tooltip: t("kline.toolbar.fiveWavesTooltip"),
        },
        {
          id: "eightWaves",
          name: t("kline.toolbar.eightWaves"),
          icon: <Waves size={16} style={{ strokeWidth: 2.5 }} />,
          type: "eightWaves",
          tooltip: t("kline.toolbar.eightWavesTooltip"),
        },
        {
          id: "anyWaves",
          name: t("kline.toolbar.anyWaves"),
          icon: <Waves size={16} style={{ opacity: 0.7 }} />,
          type: "anyWaves",
          tooltip: t("kline.toolbar.anyWavesTooltip"),
        },
      ],
    },
    {
      defaultToolId: "abcd",
      tools: [
        {
          id: "abcd",
          name: t("kline.toolbar.abcd"),
          icon: <PenTool size={16} />,
          type: "abcd",
          tooltip: t("kline.toolbar.abcdTooltip"),
        },
        {
          id: "xabcd",
          name: t("kline.toolbar.xabcd"),
          icon: <PenTool size={16} style={{ strokeWidth: 2.5 }} />,
          type: "xabcd",
          tooltip: t("kline.toolbar.xabcdTooltip"),
        },
        {
          id: "gannBox",
          name: t("kline.toolbar.gannBox"),
          icon: <Hexagon size={16} />,
          type: "gannBox",
          tooltip: t("kline.toolbar.gannBoxTooltip"),
        },
      ],
    },
    {
      defaultToolId: "measure",
      tools: [
        {
          id: "measure",
          name: t("kline.toolbar.measure"),
          icon: <Ruler size={16} />,
          type: "ruler",
          tooltip: t("kline.toolbar.measureTooltip"),
        },
      ],
    },
    {
      defaultToolId: "rectangle",
      tools: [
        {
          id: "rectangle",
          name: t("kline.toolbar.rectangle"),
          icon: <Square size={16} />,
          type: "rectangle",
          tooltip: t("kline.toolbar.rectangleTooltip"),
        },
        {
          id: "circle",
          name: t("kline.toolbar.circle"),
          icon: <Circle size={16} />,
          type: "circle",
          tooltip: t("kline.toolbar.circleTooltip"),
        },
        {
          id: "triangle",
          name: t("kline.toolbar.triangle"),
          icon: <Triangle size={16} />,
          type: "triangle",
          tooltip: t("kline.toolbar.triangleTooltip"),
        },
        {
          id: "simpleAnnotation",
          name: t("kline.toolbar.simpleAnnotation"),
          icon: <Type size={16} />,
          type: "simpleAnnotation",
          tooltip: t("kline.toolbar.simpleAnnotationTooltip"),
        },
        {
          id: "simpleTag",
          name: t("kline.toolbar.simpleTag"),
          icon: <Tag size={16} />,
          type: "simpleTag",
          tooltip: t("kline.toolbar.simpleTagTooltip"),
        },
      ],
    },
  ];

  // 暴露重置工具的方法
  const resetToolIfNeeded = (currentOverlayType?: string) => {
    if (!chartRef.current) return;

    if (continuousMode && currentOverlayType) {
      // 连续画线模式：继续创建相同类型的覆盖物
      setTimeout(() => {
        if (
          chartRef.current &&
          selectedTool !== "crosshair" &&
          selectedTool !== "pointer"
        ) {
          chartRef.current.createOverlay({
            name: currentOverlayType,
            onDrawEnd: () => {
              if (chartRef.current?._resetDrawingTool) {
                chartRef.current._resetDrawingTool(currentOverlayType);
              }
            },
          });
        }
      }, 50);
    } else {
      // 非连续模式：切换到十字光标
      setSelectedTool("crosshair");
      chartRef.current.setStyles({
        crosshair: { show: true },
      });
      const chartContainer = chartRef.current.getDom();
      if (chartContainer) {
        chartContainer.style.cursor = "crosshair";
      }
    }
  };

  // 使用 useEffect 暴露方法和当前状态
  useEffect(() => {
    if (chartRef.current) {
      chartRef.current._resetDrawingTool = resetToolIfNeeded;
      chartRef.current._currentToolInfo = {
        selectedTool,
        continuousMode,
        // 查找当前工具对应的 overlay type
        overlayType:
          drawingTools.flatMap(g => g.tools).find(t => t.id === selectedTool)
            ?.type || null,
      };
    }
  }, [continuousMode, selectedTool]);

  const handleSelectTool = (toolId: string, overlayType: string | null) => {
    if (!chartRef.current) return;

    if (toolId === "crosshair" || toolId === "pointer") {
      // 停止任何正在进行的绘制
      const overlays = chartRef.current.getOverlays();
      const drawingOverlay = overlays.find(
        (o: any) => o.isDrawing && o.isDrawing()
      );
      if (drawingOverlay) {
        console.log("Removing drawing overlay:", drawingOverlay.id);
        chartRef.current.removeOverlay({ id: drawingOverlay.id });
      }

      // 切换到光标模式
      chartRef.current.setStyles({
        crosshair: {
          show: toolId === "crosshair",
        },
      });
      setSelectedTool(toolId);

      // 设置鼠标样式
      const chartContainer = chartRef.current.getDom();
      if (chartContainer) {
        chartContainer.style.cursor =
          toolId === "pointer" ? "default" : "crosshair";
      }
    } else if (overlayType) {
      // 选择绘图工具 - 传入覆盖物名称进入交互式绘图模式
      setSelectedTool(toolId);
      chartRef.current.setStyles({
        crosshair: {
          show: true,
        },
      });

      // 设置绘图模式下的鼠标样式
      const chartContainer = chartRef.current.getDom();
      if (chartContainer) {
        chartContainer.style.cursor = "crosshair";
      }

      // 创建覆盖物，配置 onDrawEnd 事件
      chartRef.current.createOverlay({
        name: overlayType,
        onDrawEnd: () => {
          // 绘制完成时重置工具
          if (chartRef.current?._resetDrawingTool) {
            chartRef.current._resetDrawingTool(overlayType);
          }
        },
      });
    }
  };

  const toggleContinuousMode = () => {
    setContinuousMode(!continuousMode);
  };

  const toggleMagnetMode = () => {
    if (!chartRef.current) return;

    const modes: Array<"none" | "weak" | "strong"> = ["none", "weak", "strong"];
    const currentIndex = modes.indexOf(magnetMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setMagnetMode(nextMode);

    // 设置磁铁模式
    chartRef.current.setStyles({
      overlay: {
        point: {
          active: {
            // 弱磁铁：靠近K线价格点，强磁铁：精准连接价格点
            magnetThreshold:
              nextMode === "strong" ? 1 : nextMode === "weak" ? 8 : 999,
          },
        },
      },
    });
  };

  const toggleLockAllOverlays = () => {
    if (!chartRef.current) return;
    const overlays = chartRef.current.getOverlays();
    const newLockState = !allLocked;

    overlays.forEach((overlay: any) => {
      chartRef.current.overrideOverlay({ id: overlay.id, lock: newLockState });
    });

    setAllLocked(newLockState);
  };

  const toggleHideAllOverlays = () => {
    if (!chartRef.current) return;
    const overlays = chartRef.current.getOverlays();
    const newVisibleState = allHidden; // 如果当前是隐藏状态，则显示

    overlays.forEach((overlay: any) => {
      chartRef.current.overrideOverlay({
        id: overlay.id,
        visible: newVisibleState,
      });
    });

    setAllHidden(!allHidden);
  };

  const removeAllOverlays = () => {
    if (!chartRef.current) return;
    chartRef.current.removeOverlay();
    // 清空本地存储的覆盖物
    const getStorageKey = (key: string) => `kline_${symbol}_${key}`;
    localStorage.removeItem(getStorageKey("overlays"));
  };

  // 移动端检测状态
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 点击外部关闭子菜单
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (openedSubMenu !== null) {
        const target = event.target as HTMLElement;
        // 检查点击是否在子菜单或触发按钮外部
        if (
          !target.closest(".submenu-container") &&
          !target.closest(".submenu-trigger")
        ) {
          setOpenedSubMenu(null);
        }
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [openedSubMenu]);

  // 如果工具栏收起，不渲染
  if (collapsed) return null;

  return (
    <div
      className="bg-bg-primary border-border-primary z-99 flex flex-col gap-1 border-r py-2 pl-2 shadow-lg"
      style={{ maxHeight: isMobile ? "356px" : "500px", overflowY: "auto" }}
    >
      {/* 工具列表 */}
      <div className="space-y-1">
        {drawingTools.map((group, groupIndex) => {
          // 获取当前组的默认工具
          const defaultTool = group.tools.find(
            t => t.id === group.defaultToolId
          );
          if (!defaultTool) return null;

          // 检查当前组中是否有选中的工具
          const isGroupActive = group.tools.some(t => t.id === selectedTool);
          // 获取当前选中的工具，如果没有则使用默认工具
          const displayTool = isGroupActive
            ? group.tools.find(t => t.id === selectedTool) || defaultTool
            : defaultTool;

          return (
            <div key={groupIndex} className="relative">
              <div className="flex items-center gap-0">
                {/* 主工具按钮 */}
                <Tooltip
                  title={displayTool.tooltip || displayTool.name}
                  placement="right"
                >
                  <div
                    className={`flex h-8 cursor-pointer items-center justify-center transition-colors duration-200 ${
                      group.tools.length > 1 ? "w-7 rounded-l" : "w-8 rounded"
                    } ${
                      selectedTool === displayTool.id
                        ? "bg-gray-700 text-white"
                        : "text-gray-400 hover:bg-gray-700"
                    }`}
                    onClick={() =>
                      handleSelectTool(displayTool.id, displayTool.type)
                    }
                  >
                    <span className="text-base">{displayTool.icon}</span>
                  </div>
                </Tooltip>

                {/* 子菜单按钮（仅在有多个工具时显示） */}
                {group.tools.length > 1 && (
                  <div
                    className={`submenu-trigger flex h-8 w-3 cursor-pointer items-center justify-center rounded-r border-gray-600 transition-colors duration-200 ${
                      openedSubMenu === groupIndex
                        ? "bg-gray-600 text-white"
                        : "text-gray-400 hover:bg-gray-700"
                    }`}
                    onClick={e => {
                      e.stopPropagation();
                      if (openedSubMenu === groupIndex) {
                        setOpenedSubMenu(null);
                      } else {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setSubmenuPosition({
                          x: rect.right + 4,
                          y: rect.top,
                        });
                        setOpenedSubMenu(groupIndex);
                      }
                    }}
                  >
                    <ChevronRight size={10} />
                  </div>
                )}
              </div>

              {/* 子菜单 */}
              {openedSubMenu === groupIndex && group.tools.length > 1 && (
                <div
                  className="submenu-container bg-bg-primary border-border-primary fixed z-50 rounded border p-1 shadow-lg"
                  style={{
                    left: `${submenuPosition.x}px`,
                    top: `${submenuPosition.y}px`,
                  }}
                >
                  <div className="space-y-1">
                    {group.tools.map(tool => (
                      <Tooltip
                        key={tool.id}
                        title={tool.tooltip || tool.name}
                        placement="right"
                      >
                        <div
                          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors duration-200 ${
                            selectedTool === tool.id
                              ? "bg-gray-700 text-white"
                              : "text-gray-400 hover:bg-gray-700"
                          }`}
                          onClick={() => {
                            handleSelectTool(tool.id, tool.type);
                            setOpenedSubMenu(null);
                          }}
                        >
                          <span className="text-base">{tool.icon}</span>
                        </div>
                      </Tooltip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* 管理工具 */}
        <div className="border-border-primary border-t pt-1">
          {/* 连续画线模式 */}
          <Tooltip title={t("kline.toolbar.continuousMode")} placement="right">
            <div
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors duration-200 ${
                continuousMode
                  ? "bg-gray-700 text-white"
                  : "text-gray-400 hover:bg-gray-700"
              }`}
              onClick={toggleContinuousMode}
            >
              <Check size={16} />
            </div>
          </Tooltip>

          {/* 磁铁模式 */}
          <Tooltip
            title={
              magnetMode === "strong"
                ? t("kline.toolbar.strongMagnet")
                : magnetMode === "weak"
                  ? t("kline.toolbar.weakMagnet")
                  : t("kline.toolbar.noMagnet")
            }
            placement="right"
          >
            <div
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors duration-200 ${
                magnetMode === "strong"
                  ? "bg-red-500 text-white"
                  : magnetMode === "weak"
                    ? "bg-orange-500 text-white"
                    : "text-gray-400 hover:bg-gray-700"
              }`}
              onClick={toggleMagnetMode}
            >
              <Magnet size={16} />
            </div>
          </Tooltip>
          {/* 锁定所有画线 */}
          <Tooltip
            title={
              allLocked
                ? t("kline.toolbar.unlockAll")
                : t("kline.toolbar.lockAll")
            }
            placement="right"
          >
            <div
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors duration-200 ${
                allLocked
                  ? "bg-blue-500 text-white"
                  : "text-gray-400 hover:bg-gray-700 hover:text-white"
              }`}
              onClick={toggleLockAllOverlays}
            >
              {allLocked ? <Lock size={16} /> : <Unlock size={16} />}
            </div>
          </Tooltip>

          {/* 隐藏所有画线 */}
          <Tooltip
            title={
              allHidden
                ? t("kline.toolbar.showAll")
                : t("kline.toolbar.hideAll")
            }
            placement="right"
          >
            <div
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors duration-200 ${
                allHidden
                  ? "bg-purple-500 text-white"
                  : "text-gray-400 hover:bg-gray-700 hover:text-white"
              }`}
              onClick={toggleHideAllOverlays}
            >
              <EyeOff size={16} />
            </div>
          </Tooltip>

          {/* 移除所有画线 */}
          <Tooltip title={t("kline.toolbar.removeAll")} placement="right">
            <div
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-gray-400 transition-colors duration-200 hover:bg-red-500 hover:text-white"
              onClick={removeAllOverlays}
            >
              <Trash2 size={16} />
            </div>
          </Tooltip>
        </div>
      </div>
    </div>
  );
};

export default KLineDrawingToolbar;
