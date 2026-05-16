import { searchHistory, type SearchHistoryItem } from "@/utils";
import {
  DeleteOutlined,
  DownOutlined,
  HistoryOutlined,
  UpOutlined,
} from "@ant-design/icons";
import { Button, Empty, Input, Modal, Space, Tag } from "antd";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export default function SearchModal({ open, onClose }: SearchModalProps) {
  const [searchValue, setSearchValue] = useState("");
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [showAll, setShowAll] = useState(false);
  const navigate = useNavigate();
  const { t } = useTranslation();

  // 加载历史记录
  useEffect(() => {
    if (open) {
      setHistory(searchHistory.getHistory());
    }
  }, [open]);

  // 执行搜索
  const handleSearch = () => {
    if (!searchValue.trim()) return;

    // 添加到历史记录
    searchHistory.addHistory(searchValue.trim());

    // 跳转到 trader 页面
    navigate(`/trader/${searchValue.trim()}`);

    // 关闭弹窗并清空输入
    setSearchValue("");
    onClose();
  };

  // 点击历史记录项
  const handleHistoryClick = (value: string) => {
    // 添加到历史记录
    searchHistory.addHistory(value);

    // 跳转到 trader 页面
    navigate(`/trader/${value}`);

    // 关闭弹窗并清空输入
    setSearchValue("");
    onClose();
  };

  // 删除单条历史记录
  const handleRemoveHistory = (value: string, e: React.MouseEvent) => {
    e.stopPropagation();
    searchHistory.removeHistory(value);
    setHistory(searchHistory.getHistory());
  };

  // 清空所有历史记录
  const handleClearAll = () => {
    searchHistory.clearHistory();
    setHistory([]);
  };

  // 显示的历史记录
  const displayedHistory = showAll ? history : history.slice(0, 10);
  const hasMore = history.length > 10;

  return (
    <Modal
      title={<Space>{t("search.title")}</Space>}
      open={open}
      onCancel={onClose}
      footer={null}
      width={740}
    >
      <div className="space-y-4">
        {/* 搜索框 */}
        <Space.Compact style={{ width: "100%" }}>
          <Input
            placeholder={t("search.placeholder")}
            value={searchValue}
            onChange={e => setSearchValue(e.target.value)}
            onPressEnter={handleSearch}
            autoFocus
          />
          <Button type="primary" onClick={handleSearch}>
            {t("search.search")}
          </Button>
        </Space.Compact>

        {/* 历史记录 */}
        {history.length > 0 && (
          <div>
            <div className="text-fs12 mb-3 flex items-center justify-between">
              <Space>
                <HistoryOutlined className="text-text-tertiary" />
                <span className="font-medium">{t("search.history")}</span>
                <span className="text-text-secondary">
                  ({history.length} {t("search.items")})
                </span>
              </Space>
              <Button
                className="text-fs12"
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={handleClearAll}
              >
                {t("search.clearAll")}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {displayedHistory.map(item => (
                <Tag
                  key={item.value}
                  className="text-fs12 cursor-pointer"
                  closable
                  onClose={e => handleRemoveHistory(item.value, e)}
                  onClick={() => handleHistoryClick(item.value)}
                  style={{ padding: "6px 12px" }}
                >
                  {item.value}
                </Tag>
              ))}
            </div>

            {/* 展开/收起按钮 */}
            {hasMore && (
              <Button
                type="link"
                size="small"
                icon={showAll ? <UpOutlined /> : <DownOutlined />}
                onClick={() => setShowAll(!showAll)}
                className="text-primary! mt-2 text-[12px]!"
              >
                {showAll ? t("search.collapse") : t("search.expand")}
                {!showAll && ` (${history.length - 10} ${t("search.more")})`}
              </Button>
            )}
          </div>
        )}

        {/* 空状态 */}
        {history.length === 0 && (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t("search.noHistory")}
            className="my-8"
          />
        )}
      </div>
    </Modal>
  );
}
