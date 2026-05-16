import { StarFilled, StarOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { App } from "antd";
import { useAddWatchlist, useRemoveWatchlist } from "@/services/api";

interface FavoriteButtonProps {
  defaultFavorite?: boolean; // 默认是否已自选
  onToggle?: (isFavorite: boolean) => void; // 切换回调
  address?: string; // Hyperliquid钱包地址
  className?: string; // 自定义样式
  size?: "small" | "medium" | "large"; // 按钮尺寸
  compact?: boolean; // 紧凑模式（小图标按钮）
  showBackground?: boolean; // 是否显示背景色（紧凑模式下）
}

export default function FavoriteButton({
  defaultFavorite = false,
  onToggle,
  address,
  className = "",
  size = "medium",
}: FavoriteButtonProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [isFavorite, setIsFavorite] = useState(defaultFavorite);
  const [loading, setLoading] = useState(false);

  // 初始化关注列表的 mutation hooks
  const addWatchlistMutation = useAddWatchlist();
  const removeWatchlistMutation = useRemoveWatchlist();

  // 尺寸映射
  const sizeMap = {
    small: "px-3 py-1.5 text-xs",
    medium: "px-4 py-2 text-sm",
    large: "px-5 py-2.5 text-base",
  };

  useEffect(() => {
    setIsFavorite(defaultFavorite);
  }, [defaultFavorite]);

  const handleToggle = async () => {
    if (!address) {
      message.error("缺少地址信息");
      return;
    }

    setLoading(true);
    try {
      const newState = !isFavorite;

      // 调用 mutation 添加/取消自选
      if (newState) {
        await addWatchlistMutation.mutateAsync({ address });
      } else {
        await removeWatchlistMutation.mutateAsync({ address });
      }

      setIsFavorite(newState);
      onToggle?.(newState);

      message.success(
        newState
          ? t("accountValue.favoritedSuccess") || "已添加关注"
          : t("accountValue.unfavoritedSuccess") || "已取消关注"
      );
    } catch (error) {
      console.error("Toggle favorite failed:", error);
      // mutation 错误消息会自动显示
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`text-text-secondary hover:text-text-primary bg-btn-default flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm transition-colors hover:bg-[#3a3f47] ${sizeMap[size]} ${
        isFavorite
          ? "bg-primary/10 text-primary!"
          : "text-text-secondary hover:text-text-primary bg-btn-default hover:bg-[#3a3f47]"
      } ${loading ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${className}`}
    >
      {isFavorite ? (
        <StarFilled
          className={`text-base ${isFavorite ? "fill-current" : ""}`}
        />
      ) : (
        <StarOutlined
          className={`text-base ${isFavorite ? "fill-current" : ""}`}
        />
      )}
      <span className="hidden lg:block">
        {isFavorite
          ? t("accountValue.favorited") || "已关注"
          : t("accountValue.addFavorite") || "添加关注"}
      </span>
    </button>
  );
}
