import { Tour } from "antd";
import type { TourProps, InputRef } from "antd";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";

// Tour 版本号 - 更新引导内容时递增此版本号
const TOUR_VERSION = 1;

interface TourGuideProps {
  searchInputRef: React.RefObject<InputRef>;
  searchContainerRef: React.RefObject<HTMLDivElement>;
}

export default function TourGuide({
  searchInputRef,
  searchContainerRef,
}: TourGuideProps) {
  const { t } = useTranslation();
  const [tourOpen, setTourOpen] = useState(false);

  // 检查是否需要显示引导（首次访问或版本更新）
  useEffect(() => {
    const seenTourVersion = localStorage.getItem("tourVersion");
    const currentVersion = String(TOUR_VERSION);

    // 如果从未看过或者版本号不匹配，显示引导
    if (!seenTourVersion || seenTourVersion !== currentVersion) {
      const timer = setTimeout(() => {
        setTourOpen(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  // 处理 Tour 关闭
  const handleTourClose = () => {
    setTourOpen(false);
    // 保存当前版本号，表示用户已看过此版本的引导
    localStorage.setItem("tourVersion", String(TOUR_VERSION));
  };

  // Tour 步骤配置
  const tourSteps: TourProps["steps"] = [
    {
      title: t("shortcuts.tour.searchTitle"),
      description: t("shortcuts.tour.searchDesc"),
      target: () => {
        return searchContainerRef.current || document.body;
      },
    },
    {
      title: t("shortcuts.tour.pasteTitle"),
      description: (
        <div>
          <p>{t("shortcuts.tour.pasteDesc")}</p>
          <div className="mt-2 rounded bg-gray-100 p-2">
            <kbd className="rounded bg-gray-500 px-2 py-1 text-xs font-semibold">
              {navigator.platform.includes("Mac") ? "⌘" : "Ctrl"} + v
            </kbd>
          </div>
        </div>
      ),
      target: () => {
        return searchContainerRef.current || document.body;
      },
    },
    {
      title: t("shortcuts.tour.tradingTitle"),
      description: (
        <div className="space-y-2">
          <p>{t("shortcuts.tour.tradingDesc")}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between rounded bg-gray-100 p-2">
              <span className="text-xs text-black">
                {t("shortcuts.quickSelectCoin")}
              </span>
              <kbd className="rounded bg-gray-500 px-2 py-1 text-xs font-semibold">
                {t("shortcuts.anyLetter")}
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded bg-gray-100 p-2">
              <span className="text-xs text-black">
                {t("shortcuts.clearSearch")}
              </span>
              <kbd className="rounded bg-gray-500 px-2 py-1 text-xs font-semibold">
                ESC
              </kbd>
            </div>
          </div>
        </div>
      ),
      target: null,
    },
  ];

  return <Tour open={tourOpen} onClose={handleTourClose} steps={tourSteps} />;
}
