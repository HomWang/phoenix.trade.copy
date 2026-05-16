import { useState, useRef, useMemo, useEffect } from "react";
import { Dropdown, Input, Drawer } from "antd";
import {
  CaretUpOutlined,
  CaretDownOutlined,
  DownOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

interface CoinData {
  name: string;
  maxLeverage: number;
  markPrice: string;
  markPriceRaw: number;
  volume24h: string;
  volume24hRaw: number;
  change24h: string;
  change24hRaw: number;
  fundingRate: string;
  fundingRateRaw: number;
  openInterest: string | number;
}

interface CoinSelectDropdownProps {
  symbol: string;
  coinList: CoinData[];
  sortField: keyof CoinData | null;
  sortDirection: "asc" | "desc";
  handleSort: (field: keyof CoinData) => void;
  getSignColorClass: (value: any, fallback?: string) => string;
  setDropdownOpen: (open: boolean) => void;
  dropdownOpen: boolean;
  externalSearchKeyword?: string;
  onSearchKeywordChange?: (keyword: string) => void;
}

const ITEM_HEIGHT = 60;
const CONTAINER_HEIGHT = 545;
const VISIBLE_COUNT = Math.ceil(CONTAINER_HEIGHT / ITEM_HEIGHT);
const BUFFER_COUNT = 3;

const CoinSelectDropdown: React.FC<CoinSelectDropdownProps> = ({
  symbol,
  coinList,
  sortField,
  sortDirection,
  handleSort,
  getSignColorClass,

  setDropdownOpen,
  dropdownOpen,
  externalSearchKeyword = "",
  onSearchKeywordChange,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [internalSearchKeyword, setInternalSearchKeyword] = useState("");
  const [scrollTop, setScrollTop] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<any>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownContentRef = useRef<HTMLDivElement>(null);

  // 使用外部或内部搜索关键词
  const searchKeyword = externalSearchKeyword || internalSearchKeyword;
  const setSearchKeyword = (value: string) => {
    if (onSearchKeywordChange) {
      onSearchKeywordChange(value);
    } else {
      setInternalSearchKeyword(value);
    }
  };

  // 点击外部区域关闭下拉框 - 暂时禁用
  useEffect(() => {
    // 暂时注释掉外部点击关闭功能
    /*
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const isClickedOutside = 
        dropdownRef.current && 
        !dropdownRef.current.contains(target) &&
        dropdownContentRef.current &&
        !dropdownContentRef.current.contains(target);
        
      if (isClickedOutside) {
        setDropdownOpen(false);
        setSearchKeyword("");
      }
    };

    if (dropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
    */
  }, [dropdownOpen, setSearchKeyword]);

  // 当外部关键词变化时，同步到内部状态
  useEffect(() => {
    if (externalSearchKeyword !== undefined) {
      setInternalSearchKeyword(externalSearchKeyword);
    }
  }, [externalSearchKeyword]);

  // 当下拉框打开或搜索关键词变化时，自动聚焦到搜索输入框
  useEffect(() => {
    if (dropdownOpen && searchInputRef.current) {
      // 使用 setTimeout 确保 DOM 已经渲染
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    }
  }, [dropdownOpen, externalSearchKeyword]);

  const filteredAndSortedCoinList = useMemo(() => {
    let result = [...coinList];
    if (searchKeyword.trim()) {
      result = result.filter(coin =>
        coin.name.toLowerCase().includes(searchKeyword.toLowerCase())
      );
    }
    if (sortField) {
      result.sort((a, b) => {
        let aValue: any;
        let bValue: any;
        switch (sortField) {
          case "volume24h":
            aValue = a.volume24hRaw;
            bValue = b.volume24hRaw;
            break;
          case "fundingRate":
            aValue = a.fundingRateRaw;
            bValue = b.fundingRateRaw;
            break;
          case "change24h":
            aValue = a.change24hRaw;
            bValue = b.change24hRaw;
            break;
          case "markPrice":
            aValue = a.markPriceRaw;
            bValue = b.markPriceRaw;
            break;
          case "name":
            aValue = a.name;
            bValue = b.name;
            break;
          default:
            aValue = a[sortField];
            bValue = b[sortField];
        }
        if (typeof aValue === "string" && typeof bValue === "string") {
          return sortDirection === "asc"
            ? aValue.localeCompare(bValue)
            : bValue.localeCompare(aValue);
        }
        return sortDirection === "asc"
          ? (aValue as number) - (bValue as number)
          : (bValue as number) - (aValue as number);
      });
    }
    return result;
  }, [coinList, searchKeyword, sortField, sortDirection]);

  const visibleItems = useMemo(() => {
    const startIndex = Math.max(
      0,
      Math.floor(scrollTop / ITEM_HEIGHT) - BUFFER_COUNT
    );
    const endIndex = Math.min(
      filteredAndSortedCoinList.length,
      startIndex + VISIBLE_COUNT + BUFFER_COUNT * 2
    );
    return {
      startIndex,
      endIndex,
      offsetY: startIndex * ITEM_HEIGHT,
      totalHeight: filteredAndSortedCoinList.length * ITEM_HEIGHT,
    };
  }, [scrollTop, filteredAndSortedCoinList.length]);

  // PC 下拉内容
  const dropdownContent = (
    <div
      ref={dropdownContentRef}
      className="bg-bg-tertiary border-border-primary flex h-[600px] w-full flex-col rounded border pb-2 md:w-[400px]"
      onClick={e => e.stopPropagation()} // 阻止事件冒泡
    >
      {/* 搜索框 */}
      <div className="border-border-primary border-b p-2">
        <Input
          ref={searchInputRef}
          prefix={<SearchOutlined className="text-gray-400" />}
          placeholder={t("futures.searchCoin")}
          value={searchKeyword}
          onChange={e => setSearchKeyword(e.target.value)}
          className="border-border-primary bg-btn-default text-white placeholder-gray-500"
          allowClear
        />
      </div>
      {/* 表头 */}
      <div className="border-border-primary bg-btn-default flex gap-1 border-b px-2 text-xs text-gray-400">
        <div
          className="flex w-1/3 cursor-pointer items-center gap-1 py-2 hover:text-gray-200 sm:w-1/4"
          onClick={() => handleSort("name")}
        >
          <span>{t("futures.coin")}</span>
          {sortField === "name" &&
            (sortDirection === "asc" ? (
              <CaretUpOutlined />
            ) : (
              <CaretDownOutlined />
            ))}
        </div>
        <div
          className="flex w-1/3 cursor-pointer items-center justify-end gap-1 py-2 hover:text-gray-200 sm:w-1/4"
          onClick={() => handleSort("markPrice")}
        >
          <span>{t("futures.markPriceLabel")}</span>
          {sortField === "markPrice" &&
            (sortDirection === "asc" ? (
              <CaretUpOutlined />
            ) : (
              <CaretDownOutlined />
            ))}
        </div>
        <div
          className="flex w-1/3 cursor-pointer items-center justify-end gap-1 py-2 hover:text-gray-200 sm:w-1/4"
          onClick={() => handleSort("change24h")}
        >
          <span>{t("futures.change24h")}</span>
          {sortField === "change24h" &&
            (sortDirection === "asc" ? (
              <CaretUpOutlined />
            ) : (
              <CaretDownOutlined />
            ))}
        </div>
        <div
          className="hidden w-1/3 cursor-pointer items-center justify-end gap-1 py-2 hover:text-gray-200 sm:flex sm:w-1/4"
          onClick={() => handleSort("fundingRate")}
        >
          <span>{t("futures.fundingRate")}</span>
          {sortField === "fundingRate" &&
            (sortDirection === "asc" ? (
              <CaretUpOutlined />
            ) : (
              <CaretDownOutlined />
            ))}
        </div>
      </div>
      {/* 虚拟列表内容 */}
      <div
        className="flex-1 overflow-auto"
        ref={listRef}
        onScroll={e => setScrollTop(e.currentTarget.scrollTop)}
      >
        {filteredAndSortedCoinList.length > 0 ? (
          <div
            style={{ height: visibleItems.totalHeight, position: "relative" }}
          >
            <div style={{ transform: `translateY(${visibleItems.offsetY}px)` }}>
              {filteredAndSortedCoinList
                .slice(visibleItems.startIndex, visibleItems.endIndex)
                .map((coin, idx) => (
                  <div
                    key={coin.name}
                    onClick={e => {
                      e.stopPropagation(); // 阻止事件冒泡
                      // 订阅管理现在由 useFuturesWebSocket Hook 自动处理
                      // 立即跳转，不等待
                      navigate(`/futures/${coin.name}`);
                      // 然后关闭下拉框
                      setDropdownOpen(false);
                      setSearchKeyword("");
                    }}
                    className={`border-border-primary hover:bg-btn-default flex cursor-pointer items-center gap-1 border-b px-2 transition-colors ${
                      coin.name === symbol ? "bg-btn-default" : ""
                    }`}
                    style={{ height: ITEM_HEIGHT }}
                  >
                    <div className="w-1/3 py-2 sm:w-1/4">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1">
                          <span className="text-fs14 font-medium text-white">
                            {coin.name}
                          </span>
                          <span className="text-fs12 rounded bg-gray-700 px-1 py-0.5 text-gray-400">
                            {coin.maxLeverage}x
                          </span>
                        </div>
                        <span className="text-fs12 text-gray-500">
                          {coin.volume24h}
                        </span>
                      </div>
                    </div>
                    <div className="text-fs12 w-1/3 py-2 text-right text-white sm:w-1/4">
                      {coin.markPrice}
                    </div>
                    <div className="text-fs12 w-1/3 py-2 text-right sm:w-1/4">
                      <span className={getSignColorClass(coin.change24h)}>
                        {coin.change24h}
                      </span>
                    </div>
                    <div className="text-fs12 hidden w-1/3 py-2 text-right sm:block sm:w-1/4">
                      <span
                        className={getSignColorClass(
                          coin.fundingRate,
                          "text-white"
                        )}
                      >
                        {coin.fundingRate}%
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-gray-500">
            {t("common.noData")}
          </div>
        )}
      </div>
    </div>
  );

  // H5 Drawer 内容
  const drawerContent = dropdownContent;

  // 响应式检测（实时）
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 768px)").matches
      : false
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 768px)");
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener
      ? mq.addEventListener("change", handler)
      : mq.addListener(handler);
    return () => {
      mq.removeEventListener
        ? mq.removeEventListener("change", handler)
        : mq.removeListener(handler);
    };
  }, []);

  if (isMobile) {
    return (
      <>
        <div
          className="flex cursor-pointer items-center gap-1 hover:text-gray-300"
          onClick={() => setDropdownOpen(true)}
        >
          <span className="text-fs16 font-medium text-white">{symbol}</span>
          <DownOutlined className="text-xs text-gray-400" />
        </div>
        <Drawer
          open={dropdownOpen}
          placement="bottom"
          onClose={() => setDropdownOpen(false)}
          height={600}
          closable={false}
          styles={{ body: { padding: 0, background: "#23272f" } }}
        >
          {drawerContent}
        </Drawer>
      </>
    );
  }

  // PC 下拉
  return (
    <div ref={dropdownRef}>
      <Dropdown
        open={dropdownOpen}
        onOpenChange={open => {
          // 完全手动控制，防止自动关闭
          if (open === false) {
            // 只有在明确设置为false时才关闭
            return;
          }
        }}
        trigger={[]}
        menu={{ items: [], style: { display: "none" } }}
        popupRender={() => (dropdownOpen ? dropdownContent : null)}
        placement="bottomLeft"
        autoAdjustOverflow={false}
        transitionName=""
      >
        <div
          className="flex cursor-pointer items-center gap-1 hover:text-gray-300"
          onClick={e => {
            e.stopPropagation();
            setDropdownOpen(!dropdownOpen);
          }}
        >
          <span className="text-fs16 font-medium text-white">{symbol}</span>
          <DownOutlined className="text-xs text-gray-400" />
        </div>
      </Dropdown>
    </div>
  );
};

export default CoinSelectDropdown;
