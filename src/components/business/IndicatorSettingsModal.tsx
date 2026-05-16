import { useRef, useState } from "react";
import type { ReactNode, Dispatch, SetStateAction } from "react";
import { Modal, Tabs, Button } from "antd";
import Draggable from "react-draggable";

export type IndicatorSettingsModalProps = {
  open: boolean;
  onClose: () => void;
  isMobile: boolean;
  indicatorTabKey: string;
  setIndicatorTabKey: (key: string) => void;
  mainIndicatorKeys: string[];
  setMainIndicatorKeys: Dispatch<SetStateAction<string[]>>;
  subIndicatorKeys: string[];
  setSubIndicatorKeys: Dispatch<SetStateAction<string[]>>;
  maxIndicators: number;
  renderIndicatorTab: (
    options: IndicatorOption[],
    selectedKeys: string[],
    setSelectedKeys: Dispatch<SetStateAction<string[]>>,
    activeKey: string,
    setActiveKey: React.Dispatch<React.SetStateAction<string>>,
    counterLabel: string
  ) => ReactNode;
  mainIndicatorOptions: IndicatorOption[];
  subIndicatorOptions: IndicatorOption[];
  activeMainIndicatorKey: string;
  setActiveMainIndicatorKey: Dispatch<SetStateAction<string>>;
  activeSubIndicatorKey: string;
  setActiveSubIndicatorKey: Dispatch<SetStateAction<string>>;
  onReset: () => void;
  t: (key: string) => string;
};

type IndicatorOption = {
  key: string;
  label: string;
  indicator: string;
  calcParams?: number[];
};

const IndicatorSettingsModal = ({
  open,
  onClose,
  isMobile,
  indicatorTabKey,
  setIndicatorTabKey,
  mainIndicatorKeys,
  setMainIndicatorKeys,
  subIndicatorKeys,
  setSubIndicatorKeys,
  maxIndicators,
  renderIndicatorTab,
  mainIndicatorOptions,
  subIndicatorOptions,
  activeMainIndicatorKey,
  setActiveMainIndicatorKey,
  activeSubIndicatorKey,
  setActiveSubIndicatorKey,
  onReset,
  t,
}: IndicatorSettingsModalProps) => {
  const draggleRef = useRef<HTMLDivElement>(null);
  const [dragDisabled, setDragDisabled] = useState(true);
  const [dragBounds, setDragBounds] = useState({
    left: 0,
    top: 0,
    bottom: 0,
    right: 0,
  });

  const handleDragStart = (_event: any, uiData: any) => {
    const { clientWidth, clientHeight } = window.document.documentElement;
    const targetRect = draggleRef.current?.getBoundingClientRect();
    if (!targetRect) return;

    setDragBounds({
      left: -targetRect.left + uiData.x,
      right: clientWidth - (targetRect.right - uiData.x),
      top: -targetRect.top + uiData.y,
      bottom: clientHeight - (targetRect.bottom - uiData.y),
    });
  };

  return (
    <Modal
      title={
        <div
          className={isMobile ? "" : "cursor-move select-none"}
          onMouseOver={() => {
            if (!isMobile) {
              setDragDisabled(false);
            }
          }}
          onMouseOut={() => setDragDisabled(true)}
        >
          {t("kline.chart.indicatorSettings")}
        </div>
      }
      open={open}
      onCancel={onClose}
      footer={null}
      width={isMobile ? "100%" : 760}
      centered={!isMobile}
      modalRender={modal => (
        <Draggable
          disabled={isMobile || dragDisabled}
          bounds={dragBounds}
          nodeRef={draggleRef}
          onStart={handleDragStart}
        >
          <div ref={draggleRef}>{modal}</div>
        </Draggable>
      )}
      styles={{
        body: {
          paddingLeft: 0,
          maxHeight: isMobile ? "calc(100vh - 120px)" : "70vh",
          overflowY: "auto",
        },
      }}
    >
      <div className="mb-3 flex items-center justify-end">
        <Button size="small" onClick={onReset}>
          {t("common.reset")}
        </Button>
      </div>
      <Tabs
        activeKey={indicatorTabKey}
        onChange={setIndicatorTabKey}
        items={[
          {
            key: "main",
            label: `${t("kline.chart.mainIndicators")} (${mainIndicatorKeys.length}/${maxIndicators})`,
            children: renderIndicatorTab(
              mainIndicatorOptions,
              mainIndicatorKeys,
              setMainIndicatorKeys,
              activeMainIndicatorKey,
              setActiveMainIndicatorKey,
              t("kline.chart.indicatorList")
            ),
          },
          {
            key: "sub",
            label: `${t("kline.chart.subIndicators")} (${subIndicatorKeys.length}/${maxIndicators})`,
            children: renderIndicatorTab(
              subIndicatorOptions,
              subIndicatorKeys,
              setSubIndicatorKeys,
              activeSubIndicatorKey,
              setActiveSubIndicatorKey,
              t("kline.chart.indicatorList")
            ),
          },
        ]}
      />
    </Modal>
  );
};

export default IndicatorSettingsModal;
