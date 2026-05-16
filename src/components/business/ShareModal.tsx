import { Modal, Radio, Checkbox, Button, App } from "antd";
import {
  CopyOutlined,
  DownloadOutlined,
  CloseOutlined,
} from "@ant-design/icons";
import { useState, useRef, useEffect } from "react";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";

interface ShareModalProps {
  visible: boolean;
  onClose: () => void;
  positionId?: string | null;
  positionData?: {
    username: string;
    pnl1d: number; // 1天盈亏
    pnl7d: number; // 7天盈亏
    pnl30d: number; // 30天盈亏
    pnlAll: number; // 全部盈亏
    accountValue: number; // 账户总价值
    winRate: number; // 胜率
    profitLossRatio: number; // 盈亏比
  };
}

const ShareModal = ({
  visible,
  onClose,
  positionId,
  positionData,
}: ShareModalProps) => {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [timeDuration, setTimeDuration] = useState("7D");
  const [selectedIndicators, setSelectedIndicators] = useState<string[]>([
    "ROI",
    "PnL",
  ]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shareImageUrl, setShareImageUrl] = useState<string>("");

  // 生成分享链接
  const shareLink = `https://demo.bestrader.ai/trader/${positionId}`;

  // 绘制右侧插图 - 火箭和装饰元素
  const drawRocketIllustration = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ) => {
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    const themeColor = "#e8b36f";

    // 绘制背景圆圈
    const circleGradient = ctx.createRadialGradient(
      centerX,
      centerY,
      0,
      centerX,
      centerY,
      150
    );
    circleGradient.addColorStop(0, "rgba(232, 179, 111, 0.15)");
    circleGradient.addColorStop(1, "rgba(232, 179, 111, 0)");
    ctx.beginPath();
    ctx.arc(centerX, centerY, 150, 0, Math.PI * 2);
    ctx.fillStyle = circleGradient;
    ctx.fill();

    // 火箭尺寸和位置
    const rocketScale = 0.8;
    const rocketW = 80 * rocketScale;
    const rocketH = 120 * rocketScale;
    const rocketX = centerX - rocketW / 2;
    const rocketY = centerY - rocketH / 2 - 10;

    // 绘制火箭尾焰
    const flameGradient = ctx.createLinearGradient(
      rocketX + rocketW / 2,
      rocketY + rocketH,
      rocketX + rocketW / 2,
      rocketY + rocketH + 40
    );
    flameGradient.addColorStop(0, "#e8b36f");
    flameGradient.addColorStop(0.5, "#d4a05e");
    flameGradient.addColorStop(1, "rgba(212, 160, 94, 0)");

    ctx.beginPath();
    ctx.moveTo(rocketX + rocketW * 0.35, rocketY + rocketH);
    ctx.quadraticCurveTo(
      rocketX + rocketW / 2,
      rocketY + rocketH + 35,
      rocketX + rocketW * 0.65,
      rocketY + rocketH
    );
    ctx.fillStyle = flameGradient;
    ctx.fill();

    // 绘制火箭机翼（左）
    ctx.beginPath();
    ctx.moveTo(rocketX + rocketW * 0.3, rocketY + rocketH * 0.7);
    ctx.lineTo(rocketX - 10, rocketY + rocketH * 0.85);
    ctx.lineTo(rocketX + rocketW * 0.25, rocketY + rocketH * 0.9);
    ctx.closePath();
    ctx.fillStyle = "#2a2e35";
    ctx.fill();

    // 绘制火箭机翼（右）
    ctx.beginPath();
    ctx.moveTo(rocketX + rocketW * 0.7, rocketY + rocketH * 0.7);
    ctx.lineTo(rocketX + rocketW + 10, rocketY + rocketH * 0.85);
    ctx.lineTo(rocketX + rocketW * 0.75, rocketY + rocketH * 0.9);
    ctx.closePath();
    ctx.fillStyle = "#2a2e35";
    ctx.fill();

    // 绘制火箭主体（渐变）
    const bodyGradient = ctx.createLinearGradient(
      rocketX,
      rocketY,
      rocketX + rocketW,
      rocketY
    );
    bodyGradient.addColorStop(0, "#f5e6d3");
    bodyGradient.addColorStop(0.5, "#ffffff");
    bodyGradient.addColorStop(1, "#e8d5bc");

    ctx.beginPath();
    ctx.moveTo(rocketX + rocketW / 2, rocketY);
    ctx.lineTo(rocketX + rocketW * 0.3, rocketY + 20);
    ctx.lineTo(rocketX + rocketW * 0.3, rocketY + rocketH * 0.75);
    ctx.lineTo(rocketX + rocketW * 0.7, rocketY + rocketH * 0.75);
    ctx.lineTo(rocketX + rocketW * 0.7, rocketY + 20);
    ctx.closePath();
    ctx.fillStyle = bodyGradient;
    ctx.fill();

    // 绘制窗口
    ctx.beginPath();
    ctx.arc(rocketX + rocketW / 2, rocketY + 35, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#1E2329";
    ctx.fill();
    ctx.strokeStyle = themeColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 绘制窗口内的星星图标
    ctx.fillStyle = themeColor;
    ctx.font = "16px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⭐", rocketX + rocketW / 2, rocketY + 35);

    // 左侧金币 1
    const coin1X = x + 30;
    const coin1Y = y + 40;
    const coinGradient1 = ctx.createRadialGradient(
      coin1X,
      coin1Y,
      0,
      coin1X,
      coin1Y,
      25
    );
    coinGradient1.addColorStop(0, "#f0d090");
    coinGradient1.addColorStop(0.5, themeColor);
    coinGradient1.addColorStop(1, "#c89a5a");
    ctx.beginPath();
    ctx.ellipse(coin1X, coin1Y, 25, 22, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = coinGradient1;
    ctx.fill();
    ctx.strokeStyle = "#b88850";
    ctx.lineWidth = 2;
    ctx.stroke();
    // 金币符号
    ctx.fillStyle = "#2B3139";
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", coin1X, coin1Y);

    // 右侧金币 2
    const coin2X = x + width - 40;
    const coin2Y = y + height - 60;
    const coinGradient2 = ctx.createRadialGradient(
      coin2X,
      coin2Y,
      0,
      coin2X,
      coin2Y,
      30
    );
    coinGradient2.addColorStop(0, "#f0d090");
    coinGradient2.addColorStop(0.5, themeColor);
    coinGradient2.addColorStop(1, "#c89a5a");
    ctx.beginPath();
    ctx.ellipse(coin2X, coin2Y, 30, 26, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = coinGradient2;
    ctx.fill();
    ctx.strokeStyle = "#b88850";
    ctx.lineWidth = 2;
    ctx.stroke();
    // 金币符号
    ctx.fillStyle = "#2B3139";
    ctx.font = "bold 24px Arial";
    ctx.fillText("$", coin2X, coin2Y);

    // 装饰钻石/星星 1
    const diamond1X = x + width - 50;
    const diamond1Y = y + 80;
    ctx.save();
    ctx.translate(diamond1X, diamond1Y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = themeColor;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();

    // 装饰钻石/星星 2（小）
    const diamond2X = x + 60;
    const diamond2Y = y + height - 50;
    ctx.save();
    ctx.translate(diamond2X, diamond2Y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#d4a05e";
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();

    // 小星星装饰
    const drawStar = (cx: number, cy: number, size: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const x = cx + Math.cos(angle) * size;
        const y = cy + Math.sin(angle) * size;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    };

    drawStar(x + 90, y + height - 20, 4, "rgba(232, 179, 111, 0.6)");
    drawStar(x + width - 70, y + height - 40, 3, "rgba(232, 179, 111, 0.5)");
    drawStar(x + 40, y + 100, 3, "rgba(232, 179, 111, 0.4)");
  };

  // 生成Canvas图片
  const generateShareImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 设置画布尺寸
    canvas.width = 1200;
    canvas.height = 630;

    // 背景
    ctx.fillStyle = "#1E2329";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 主容器背景
    const padding = 0;
    const contentX = padding;
    const contentY = padding;
    const contentWidth = canvas.width - padding * 2;
    const contentHeight = canvas.height - padding * 2;

    // Trader 卡片背景
    // ctx.fillStyle = "#2B3139";
    ctx.fillRect(contentX, contentY, contentWidth, contentHeight);

    // 左侧内容区域
    const leftWidth = contentWidth * 0.55;
    const leftX = contentX + 50;
    const leftY = contentY + 50;

    // Logo 和标题
    try {
      const logoImg = new Image();
      logoImg.src = "/Logo.svg";
      await new Promise((resolve, reject) => {
        logoImg.onload = resolve;
        logoImg.onerror = reject;
      });

      // 绘制 Logo
      const logoSize = 36;
      ctx.drawImage(logoImg, leftX, leftY, logoSize, logoSize);

      // 标题
      ctx.fillStyle = "#EAECEF";
      ctx.font = "bold 36px Arial";
      ctx.fillText("Bestrader", leftX + logoSize + 18, leftY + 32);
    } catch (error) {
      // Logo 加载失败时使用备用方案
      console.error("Logo loading failed:", error);
      ctx.fillStyle = "#FCD535";
      ctx.font = "bold 32px Arial";
      ctx.fillText("⚡", leftX, leftY + 32);

      ctx.fillStyle = "#EAECEF";
      ctx.font = "bold 36px Arial";
      ctx.fillText("Bestrader", leftX + 50, leftY + 32);
    }

    // 副标题
    ctx.fillStyle = "#848E9C";
    ctx.font = "20px Arial";
    ctx.fillText(t("wallet.shareModal.canvas.subtitle"), leftX, leftY + 75);

    // 用户信息卡片
    const cardY = leftY + 130;
    ctx.fillStyle = "#1E2329";
    ctx.fillRect(leftX - 20, cardY - 20, leftWidth - 30, 200);

    // 用户名
    ctx.fillStyle = "#EAECEF";
    ctx.font = "bold 28px Arial";
    ctx.fillText(
      `${t("wallet.shareModal.canvas.traderLabel")}: ${positionData?.username || t("wallet.shareModal.canvas.topTrader")}`,
      leftX,
      cardY + 20
    );

    // 根据时间周期显示标签
    const timePeriodLabel =
      timeDuration === "1D"
        ? t("wallet.shareModal.canvas.timePeriodLabel.oneDay")
        : timeDuration === "7D"
          ? t("wallet.shareModal.canvas.timePeriodLabel.sevenDay")
          : timeDuration === "30D"
            ? t("wallet.shareModal.canvas.timePeriodLabel.thirtyDay")
            : t("wallet.shareModal.canvas.timePeriodLabel.allTime");

    // 根据时间周期获取实际盈亏数据
    const currentPnl =
      timeDuration === "1D"
        ? positionData?.pnl1d || 0
        : timeDuration === "7D"
          ? positionData?.pnl7d || 0
          : timeDuration === "30D"
            ? positionData?.pnl30d || 0
            : positionData?.pnlAll || 0;

    // 计算 ROI（基于盈亏和账户价值）
    const accountValue = positionData?.accountValue || 10000;
    const currentRoi = (currentPnl / accountValue) * 100;

    // 获取指标的翻译文本
    const getIndicatorLabel = (indicator: string) => {
      switch (indicator) {
        case "ROI":
          return t("wallet.shareModal.indicatorLabels.roi");
        case "PnL":
          return t("wallet.shareModal.indicatorLabels.pnl");
        case "Win Rate":
          return t("wallet.shareModal.indicatorLabels.winRate");
        case "P/L Ratio":
          return t("wallet.shareModal.indicatorLabels.plRatio");
        default:
          return indicator;
      }
    };

    // 显示选中的第一个指标
    if (selectedIndicators.length > 0) {
      const firstIndicator = selectedIndicators[0];
      const firstIndicatorLabel = getIndicatorLabel(firstIndicator);
      ctx.fillStyle = "#848E9C";
      ctx.font = "18px Arial";
      ctx.fillText(
        `${timePeriodLabel} ${firstIndicatorLabel}`,
        leftX,
        cardY + 70
      );

      if (firstIndicator === "ROI") {
        const roiColor = currentRoi >= 0 ? "#0ECB81" : "#F6465D";
        ctx.fillStyle = roiColor;
        ctx.font = "bold 48px Arial";
        ctx.fillText(
          `${currentRoi >= 0 ? "+" : ""}${currentRoi.toFixed(2)}%`,
          leftX,
          cardY + 120
        );
      } else if (firstIndicator === "PnL") {
        const pnlColor = currentPnl >= 0 ? "#0ECB81" : "#F6465D";
        ctx.fillStyle = pnlColor;
        ctx.font = "bold 48px Arial";
        ctx.fillText(
          `${currentPnl >= 0 ? "+" : ""}$${Math.abs(currentPnl).toFixed(2)}`,
          leftX,
          cardY + 120
        );
      } else if (firstIndicator === "Win Rate") {
        const winRate = positionData?.winRate || 0;
        ctx.fillStyle = "#0ECB81";
        ctx.font = "bold 48px Arial";
        ctx.fillText(`${winRate.toFixed(1)}%`, leftX, cardY + 120);
      } else if (firstIndicator === "P/L Ratio") {
        const plRatio = positionData?.profitLossRatio || 0;
        ctx.fillStyle = "#0ECB81";
        ctx.font = "bold 48px Arial";
        ctx.fillText(`${plRatio.toFixed(2)}`, leftX, cardY + 120);
      }
    }

    // 显示选中的第二个指标
    if (selectedIndicators.length > 1) {
      const secondIndicator = selectedIndicators[1];
      const secondIndicatorLabel = getIndicatorLabel(secondIndicator);
      ctx.fillStyle = "#848E9C";
      ctx.font = "18px Arial";
      ctx.fillText(
        `${timePeriodLabel} ${secondIndicatorLabel}`,
        leftX + 280,
        cardY + 70
      );

      if (secondIndicator === "ROI") {
        const roiColor = currentRoi >= 0 ? "#0ECB81" : "#F6465D";
        ctx.fillStyle = roiColor;
        ctx.font = "bold 48px Arial";
        ctx.fillText(
          `${currentRoi >= 0 ? "+" : ""}${currentRoi.toFixed(2)}%`,
          leftX + 280,
          cardY + 120
        );
      } else if (secondIndicator === "PnL") {
        const pnlColor = currentPnl >= 0 ? "#0ECB81" : "#F6465D";
        ctx.fillStyle = pnlColor;
        ctx.font = "bold 48px Arial";
        ctx.fillText(
          `${currentPnl >= 0 ? "+" : ""}$${Math.abs(currentPnl).toFixed(2)}`,
          leftX + 280,
          cardY + 120
        );
      } else if (secondIndicator === "Win Rate") {
        const winRate = positionData?.winRate || 0;
        ctx.fillStyle = "#0ECB81";
        ctx.font = "bold 48px Arial";
        ctx.fillText(`${winRate.toFixed(1)}%`, leftX + 280, cardY + 120);
      } else if (secondIndicator === "P/L Ratio") {
        const plRatio = positionData?.profitLossRatio || 0;
        ctx.fillStyle = "#0ECB81";
        ctx.font = "bold 48px Arial";
        ctx.fillText(`${plRatio.toFixed(2)}`, leftX + 280, cardY + 120);
      }
    }

    // 二维码
    const qrSize = 150;
    const qrX = leftX;
    const qrY = cardY + 200;

    try {
      const qrDataUrl = await QRCode.toDataURL(shareLink, {
        width: qrSize,
        margin: 1,
        color: {
          dark: "#1E2329",
          light: "#EAECEF",
        },
      });

      const qrImage = new Image();
      qrImage.src = qrDataUrl;
      await new Promise(resolve => {
        qrImage.onload = resolve;
      });

      // 绘制二维码背景
      ctx.fillStyle = "#EAECEF";
      ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);

      ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

      // 二维码说明
      //   ctx.fillStyle = "#848E9C";
      //   ctx.font = "16px Arial";
      //   ctx.fillText("Scan to Follow", qrX + 10, qrY + qrSize + 35);
    } catch (error) {
      console.error("QR Code generation failed:", error);
    }

    // 时间戳
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    ctx.fillStyle = "#848E9C";
    ctx.font = "20px Arial";
    ctx.fillText(
      `${t("wallet.shareModal.canvas.generatedAt")}: ${timeStr}`,
      leftX,
      contentY + contentHeight - 30
    );

    // 右侧插图区域
    const rightX = contentX + leftWidth + 80;
    const rightY = contentY + 200;
    const rightWidth = contentWidth - leftWidth - 130;
    const rightHeight = contentHeight - 200;

    // 绘制火箭和装饰元素
    drawRocketIllustration(ctx, rightX, rightY, rightWidth, rightHeight);

    // 转换为图片URL
    const imageUrl = canvas.toDataURL("image/png");
    setShareImageUrl(imageUrl);
  };

  // 当弹窗打开或数据变化时生成图片
  useEffect(() => {
    if (visible) {
      // 延迟一下确保 canvas 已渲染
      setTimeout(() => {
        generateShareImage();
      }, 100);
    }
  }, [visible, timeDuration, selectedIndicators, positionData]);

  const handleCopyLink = () => {
    navigator.clipboard
      ?.writeText(shareLink)
      .then(() => {
        message.success(t("wallet.shareModal.linkCopied"));
      })
      .catch(() => {
        const textArea = document.createElement("textarea");
        textArea.value = shareLink;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        message.success(t("wallet.shareModal.linkCopied"));
      });
  };

  const handleDownload = () => {
    if (!shareImageUrl) {
      message.error(t("wallet.shareModal.imageGenerating"));
      return;
    }

    const link = document.createElement("a");
    link.href = shareImageUrl;
    link.download = `bestrader-share-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    message.success(t("wallet.shareModal.downloadSuccess"));
  };

  return (
    <Modal
      open={visible}
      onCancel={onClose}
      footer={null}
      title={null}
      closeIcon={null}
      width={580}
      styles={{
        content: {
          backgroundColor: "#1E2329",
          padding: 0,
        },
        body: {
          padding: 0,
        },
      }}
    >
      <div style={{ position: "relative" }}>
        {/* 关闭按钮 */}
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            zIndex: 10,
            width: "32px",
            height: "32px",
            borderRadius: "4px",
            backgroundColor: "rgba(43, 49, 57, 0.8)",
            border: "1px solid #2B3139",
            color: "#848E9C",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "16px",
            transition: "all 0.2s",
          }}
          onMouseEnter={e => {
            e.currentTarget.style.backgroundColor = "rgba(43, 49, 57, 1)";
            e.currentTarget.style.color = "#EAECEF";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.backgroundColor = "rgba(43, 49, 57, 0.8)";
            e.currentTarget.style.color = "#848E9C";
          }}
        >
          <CloseOutlined />
        </button>

        <div>
          {/* Canvas 用于生成图片 */}
          <canvas ref={canvasRef} style={{ display: "none" }} />

          {/* 分享图片预览 */}
          <div>
            {shareImageUrl ? (
              <img
                src={shareImageUrl}
                alt="Share Preview"
                style={{
                  width: "100%",
                  display: "block",
                  borderRadius: "8px",
                }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "315px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#848E9C",
                }}
              >
                {t("wallet.shareModal.generating")}
              </div>
            )}
          </div>

          <div className="p-4 md:p-6">
            {/* 时间选择 */}
            <div style={{ marginBottom: "20px" }}>
              <div
                style={{
                  color: "#848E9C",
                  fontSize: "14px",
                  marginBottom: "12px",
                }}
              >
                {t("wallet.shareModal.timeDuration")}
              </div>
              <Radio.Group
                value={timeDuration}
                onChange={e => setTimeDuration(e.target.value)}
                style={{ width: "100%" }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: "8px",
                  }}
                >
                  {[
                    {
                      value: "1D",
                      label: t("wallet.shareModal.timePeriod.oneDay"),
                    },
                    {
                      value: "7D",
                      label: t("wallet.shareModal.timePeriod.oneWeek"),
                    },
                    {
                      value: "30D",
                      label: t("wallet.shareModal.timePeriod.oneMonth"),
                    },
                    {
                      value: "ALL",
                      label: t("wallet.shareModal.timePeriod.all"),
                    },
                  ].map(period => (
                    <Radio.Button
                      key={period.value}
                      value={period.value}
                      style={{
                        backgroundColor:
                          timeDuration === period.value ? "#FCD535" : "#2B3139",
                        borderColor:
                          timeDuration === period.value ? "#FCD535" : "#2B3139",
                        color:
                          timeDuration === period.value ? "#0B0E11" : "#848E9C",
                        textAlign: "center",
                        height: "36px",
                        lineHeight: "34px",
                        fontWeight: 500,
                      }}
                    >
                      {period.label}
                    </Radio.Button>
                  ))}
                </div>
              </Radio.Group>
            </div>

            {/* 指标选择 */}
            <div style={{ marginBottom: "24px" }}>
              <div
                style={{
                  color: "#848E9C",
                  fontSize: "14px",
                  marginBottom: "12px",
                }}
              >
                {t("wallet.shareModal.indicators")}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  {
                    key: "ROI",
                    label: t("wallet.shareModal.indicatorLabels.roi"),
                  },
                  {
                    key: "PnL",
                    label: t("wallet.shareModal.indicatorLabels.pnl"),
                  },
                  {
                    key: "Win Rate",
                    label: t("wallet.shareModal.indicatorLabels.winRate"),
                  },
                  {
                    key: "P/L Ratio",
                    label: t("wallet.shareModal.indicatorLabels.plRatio"),
                  },
                ].map(indicator => (
                  <Checkbox
                    key={indicator.key}
                    checked={selectedIndicators.includes(indicator.key)}
                    onChange={e => {
                      if (e.target.checked && selectedIndicators.length < 2) {
                        setSelectedIndicators([
                          ...selectedIndicators,
                          indicator.key,
                        ]);
                      } else if (!e.target.checked) {
                        setSelectedIndicators(
                          selectedIndicators.filter(i => i !== indicator.key)
                        );
                      }
                    }}
                    disabled={
                      !selectedIndicators.includes(indicator.key) &&
                      selectedIndicators.length >= 2
                    }
                    style={{
                      backgroundColor: "#2B3139",
                      padding: "8px 12px",
                      borderRadius: "4px",
                      color: "#EAECEF",
                      width: "100%",
                    }}
                  >
                    <span style={{ color: "#EAECEF" }}>{indicator.label}</span>
                  </Checkbox>
                ))}
              </div>
            </div>

            {/* 操作按钮 */}
            <div style={{ display: "flex", gap: "12px" }}>
              <Button
                onClick={handleCopyLink}
                icon={<CopyOutlined />}
                style={{
                  flex: 1,
                  height: "44px",
                  backgroundColor: "#2B3139",
                  borderColor: "#2B3139",
                  color: "#EAECEF",
                  fontSize: "15px",
                  fontWeight: 500,
                }}
              >
                {t("wallet.shareModal.copyLinkButton")}
              </Button>
              <Button
                onClick={handleDownload}
                type="primary"
                icon={<DownloadOutlined />}
                style={{
                  flex: 1,
                  height: "44px",
                  backgroundColor: "#FCD535",
                  borderColor: "#FCD535",
                  color: "#0B0E11",
                  fontSize: "15px",
                  fontWeight: 600,
                }}
              >
                {t("wallet.shareModal.downloadButton")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ShareModal;
