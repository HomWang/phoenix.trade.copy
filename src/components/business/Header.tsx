import { SearchOutlined, SettingOutlined } from "@ant-design/icons";
import { Input, Button } from "antd";
import type { InputRef } from "antd";
import { useState, useRef, useEffect } from "react";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useLocation } from "react-router-dom";
import LanguageSwitcher from "@/components/basic/LanguageSwitcher";
import SearchModal from "@/components/basic/SearchModal";
import ConnectWallet from "./ConnectWallet";
import TourGuide from "./TourGuide";
import ExchangeAccount from "./ExchangeAccount";
import { layoutSettingsOpenAtom } from "@/stores/settings";

export default function Header() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [, setLayoutSettingsOpen] = useAtom(layoutSettingsOpenAtom);
  const searchInputRef = useRef<InputRef>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [currentLang, setCurrentLang] = useState(i18n.language);

  // 监听语言变化，强制组件重新渲染
  useEffect(() => {
    const handleLanguageChange = (lng: string) => {
      setCurrentLang(lng);
    };

    i18n.on("languageChanged", handleLanguageChange);

    return () => {
      i18n.off("languageChanged", handleLanguageChange);
    };
  }, [i18n]);

  // 监听全局粘贴事件
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      // 检查是否在输入框中
      const target = e.target as HTMLElement;
      const isInputField =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      // 如果不在输入框中，将焦点转移到搜索框
      if (!isInputField && searchInputRef.current) {
        e.preventDefault();

        // 获取粘贴的文本
        const text = e.clipboardData?.getData("text") || "";

        // 设置搜索值并聚焦
        setSearchValue(text);

        // 使用 setTimeout 确保 DOM 更新后再聚焦
        setTimeout(() => {
          searchInputRef.current?.focus();
          // 将光标移到文本末尾
          if (searchInputRef.current?.input) {
            const length = text.length;
            searchInputRef.current.input.setSelectionRange(length, length);
          }
        }, 0);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && searchValue.trim()) {
      // 按回车键跳转到交易者页面
      navigate(`/trader/${searchValue.trim()}`);
      setSearchValue("");
    }
  };

  const isFuturesPage = location.pathname.startsWith("/futures");

  return (
    <>
      {/* Binance 风格 Header */}
      <div className="flex w-full items-center justify-between">
        {/* 左侧：Logo + 导航 */}
        <div className="flex items-center gap-6">
          <Link to="/" className="group flex items-center gap-1">
            <img src="/Logo.svg" alt="Bestrader" className="h-6 w-6" />
            <h1 className="text-primary text-fs18 font-bold tracking-tight">
              Bestrader
            </h1>
          </Link>

          {/* PC 导航 - 隐藏在 md 以下 */}
          <nav className="hidden items-center gap-5 md:flex">
            <Link
              to="/discover"
              className="hover:text-primary! relative rounded py-2 text-sm text-white! transition-all"
            >
              {t("discover.title")}
            </Link>
            <Link
              to="/futures/BTC"
              className="hover:text-primary! relative rounded py-2 text-sm text-white! transition-all"
            >
              {t("nav.futures")}
            </Link>
            <Link
              to="/trading-data/BTC"
              className="hover:text-primary! relative rounded py-2 text-sm text-white! transition-all"
            >
              {t("nav.tradingData")}
            </Link>
          </nav>
        </div>

        {/* 右侧工具栏 */}
        <div className="flex items-center gap-2 md:gap-4">
          {/* PC端搜索输入框 */}
          <div ref={searchContainerRef} className="hidden md:flex">
            <Input
              ref={searchInputRef}
              type="text"
              placeholder={t("search.placeholder")}
              value={searchValue}
              prefix={<SearchOutlined />}
              onChange={e => setSearchValue(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="text-fs14 w-40 bg-transparent text-white outline-none placeholder:text-gray-500"
            />
          </div>

          {/* 移动端搜索图标 */}
          <div
            onClick={() => setSearchModalOpen(true)}
            className="border-border-primary hover:border-border-primary bg-btn-default flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-all md:hidden"
          >
            <SearchOutlined className="text-base text-gray-400" />
          </div>

          {/* 交易所 + 账户信息整合 */}
          <ExchangeAccount />

          {/* 语言切换 - PC和移动端都显示 */}
          <LanguageSwitcher />

          <ConnectWallet />

          {isFuturesPage && (
            <Button
              size="small"
              icon={<SettingOutlined />}
              className="hidden! md:inline-flex!"
              onClick={() => {
                setLayoutSettingsOpen(true);
              }}
            ></Button>
          )}

          {/* 移动端菜单按钮 - 已移除,使用底部导航栏替代 */}
        </div>
      </div>

      {/* 移动端侧边栏 - 已移除,使用底部导航栏替代 */}

      <SearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
      />

      {/* Tour 引导组件 */}
      <TourGuide
        searchInputRef={searchInputRef}
        searchContainerRef={searchContainerRef}
      />
    </>
  );
}
