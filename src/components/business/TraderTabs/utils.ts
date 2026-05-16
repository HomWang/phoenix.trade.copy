import type { TFunction } from "i18next";

/**
 * 翻译账本类型
 */
export const translateLedgerType = (type: string, t: TFunction) => {
  const lowerType = type.toLowerCase();
  if (lowerType.includes("deposit")) {
    return t("traderTabs.deposit");
  } else if (lowerType.includes("withdraw")) {
    return t("traderTabs.withdraw");
  } else if (lowerType.includes("spot") && lowerType.includes("transfer")) {
    return t("traderTabs.spotTransfer");
  } else if (lowerType.includes("transfer")) {
    return t("traderTabs.accountTransfer");
  }
  return type;
};

/**
 * 获取订单状态信息（文本和颜色）
 */
export const getOrderStatusInfo = (status: string, t: TFunction) => {
  const lowerStatus = status.toLowerCase();
  if (lowerStatus.includes("filled") || lowerStatus.includes("已成交")) {
    return { text: t("traderTabs.filled"), color: "text-buy" };
  } else if (lowerStatus.includes("open") || lowerStatus.includes("进行")) {
    return { text: t("traderTabs.open"), color: "text-[#e8b36f]" };
  } else if (lowerStatus.includes("cancel") || lowerStatus.includes("取消")) {
    return { text: t("traderTabs.canceled"), color: "text-text-secondary" };
  } else if (lowerStatus.includes("reject") || lowerStatus.includes("拒绝")) {
    return { text: t("traderTabs.rejected"), color: "text-sell" };
  } else if (lowerStatus.includes("complet") || lowerStatus.includes("完成")) {
    return { text: t("traderTabs.completed"), color: "text-buy" };
  }
  return { text: status, color: "text-text-primary" };
};

/**
 * 翻译交易方向
 */
export const translateTradeAction = (action: string, t: TFunction) => {
  const lowerAction = action.toLowerCase();
  if (lowerAction.includes("open") && lowerAction.includes("long")) {
    return t("traderTabs.openLong");
  } else if (lowerAction.includes("close") && lowerAction.includes("long")) {
    return t("traderTabs.closeLong");
  } else if (lowerAction.includes("open") && lowerAction.includes("short")) {
    return t("traderTabs.openShort");
  } else if (lowerAction.includes("close") && lowerAction.includes("short")) {
    return t("traderTabs.closeShort");
  }
  return action;
};

/**
 * 获取账本标题和颜色
 */
export const getLedgerTitleAndColor = (ledgerType: string, t: TFunction) => {
  const lowerType = ledgerType.toLowerCase();
  if (lowerType.includes("deposit")) {
    return {
      title: t("traderTabs.depositTitle"),
      color: "text-buy",
    };
  } else if (lowerType.includes("withdraw")) {
    return {
      title: t("traderTabs.withdrawTitle"),
      color: "text-sell",
    };
  } else {
    return {
      title: t("traderTabs.transferTitle"),
      color: "text-text-primary",
    };
  }
};
