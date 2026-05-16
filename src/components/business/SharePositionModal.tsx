import { Modal, Button, App } from "antd";
import {
  CopyOutlined,
  DownloadOutlined,
  CloseOutlined,
  ShareAltOutlined,
} from "@ant-design/icons";
import { useState, useRef, useEffect } from "react";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";

interface SharePositionModalProps {
  visible: boolean;
  onClose: () => void;
  userAddress: string;
  positionData: {
    coin: string; // 币种
    side: "long" | "short"; // 方向
    leverage: number; // 杠杆
    leverageType: "cross" | "isolated"; // 保证金模式
    unrealizedPnl: number; // 未实现盈亏
    size: number; // 持仓数量
    entryPrice: number; // 入场价格
    markPrice: number; // 标记价格
  };
}

const SharePositionModal = ({
  visible,
  onClose,
  userAddress,
  positionData,
}: SharePositionModalProps) => {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shareImageUrl, setShareImageUrl] = useState<string>("");

  // 生成分享链接
  const shareLink = `https://demo.bestrader.ai/trader/${userAddress}`;

  // 绘制右侧装饰元素 - 科技感设计（包含所有内容）
  const drawDecoration = async (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ) => {
    const isPnlPositive = positionData.unrealizedPnl >= 0;
    const primaryColor = isPnlPositive ? "#0ECB81" : "#F6465D";
    const secondaryColor = isPnlPositive ? "#0ECB81" : "#F6465D";

    // 先绘制顶部内容区域
    const topContentY = y + 50;
    const leftInfoX = x + 50;

    // Logo 和标题
    try {
      const logoImg = new Image();
      logoImg.src = "/Logo.svg";
      await new Promise((resolve, reject) => {
        logoImg.onload = resolve;
        logoImg.onerror = reject;
      });

      // 绘制 Logo
      const logoSize = 32;
      ctx.drawImage(logoImg, leftInfoX, topContentY, logoSize, logoSize);

      // 标题
      ctx.fillStyle = "#EAECEF";
      ctx.font = "bold 32px Arial";
      ctx.textAlign = "left";
      ctx.fillText("Bestrader", leftInfoX + logoSize + 15, topContentY + 26);
    } catch (error) {
      console.error("Logo loading failed:", error);
      ctx.fillStyle = "#FCD535";
      ctx.font = "bold 28px Arial";
      ctx.textAlign = "left";
      ctx.fillText("⚡", leftInfoX, topContentY + 26);

      ctx.fillStyle = "#EAECEF";
      ctx.font = "bold 32px Arial";
      ctx.fillText("Bestrader", leftInfoX + 45, topContentY + 26);
    }

    // 副标题
    ctx.fillStyle = "#848E9C";
    ctx.font = "18px Arial";
    ctx.textAlign = "left";
    ctx.fillText(
      t("wallet.shareModal.canvas.subtitle"),
      leftInfoX,
      topContentY + 60
    );

    // 装饰元素从副标题下方开始
    const decorStartY = topContentY + 90;
    const decorHeight = height - (decorStartY - y);
    const centerX = x + width / 2;
    const centerY = decorStartY + decorHeight / 2;

    // 1. 绘制网格背景（科技感增强）
    ctx.strokeStyle = "rgba(132, 142, 156, 0.15)";
    ctx.lineWidth = 1;

    // 垂直网格线
    for (let i = 0; i <= 10; i++) {
      const gridX = x + (width / 10) * i;
      ctx.beginPath();
      ctx.moveTo(gridX, decorStartY);
      ctx.lineTo(gridX, decorStartY + decorHeight);
      ctx.stroke();
    }

    // 水平网格线
    for (let i = 0; i <= 8; i++) {
      const gridY = decorStartY + (decorHeight / 8) * i;
      ctx.beginPath();
      ctx.moveTo(x, gridY);
      ctx.lineTo(x + width, gridY);
      ctx.stroke();
    }

    // 扫描线效果
    const scanLineY = decorStartY + decorHeight * 0.4;
    const scanGradient = ctx.createLinearGradient(
      0,
      scanLineY - 30,
      0,
      scanLineY + 30
    );
    scanGradient.addColorStop(0, `${primaryColor}00`);
    scanGradient.addColorStop(0.5, `${primaryColor}40`);
    scanGradient.addColorStop(1, `${primaryColor}00`);
    ctx.fillStyle = scanGradient;
    ctx.fillRect(x, scanLineY - 30, width, 60);

    // 横向扫描线
    ctx.strokeStyle = `${primaryColor}60`;
    ctx.lineWidth = 1;
    ctx.setLineDash([10, 5]);
    ctx.beginPath();
    ctx.moveTo(x, scanLineY);
    ctx.lineTo(x + width, scanLineY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. 绘制趋势折线图（根据盈亏方向）
    const chartData: number[] = isPnlPositive
      ? [0.3, 0.45, 0.4, 0.6, 0.55, 0.75, 0.7, 0.85] // 上升趋势
      : [0.7, 0.65, 0.7, 0.5, 0.55, 0.35, 0.4, 0.25]; // 下降趋势

    const chartStartX = x + 30;
    const chartEndX = x + width - 30;
    const chartStartY = decorStartY + decorHeight * 0.6;
    const chartHeight = decorHeight * 0.3;

    // 绘制折线渐变
    const lineGradient = ctx.createLinearGradient(chartStartX, 0, chartEndX, 0);
    lineGradient.addColorStop(0, `${primaryColor}80`);
    lineGradient.addColorStop(1, primaryColor);

    ctx.strokeStyle = lineGradient;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    chartData.forEach((value, index) => {
      const pointX =
        chartStartX +
        ((chartEndX - chartStartX) / (chartData.length - 1)) * index;
      const pointY = chartStartY - value * chartHeight;

      if (index === 0) {
        ctx.moveTo(pointX, pointY);
      } else {
        ctx.lineTo(pointX, pointY);
      }
    });
    ctx.stroke();

    // 绘制渐变填充区域
    const areaGradient = ctx.createLinearGradient(
      0,
      chartStartY - chartHeight,
      0,
      chartStartY
    );
    areaGradient.addColorStop(0, `${primaryColor}40`);
    areaGradient.addColorStop(1, `${primaryColor}05`);

    ctx.beginPath();
    ctx.moveTo(chartStartX, chartStartY);
    chartData.forEach((value, index) => {
      const pointX =
        chartStartX +
        ((chartEndX - chartStartX) / (chartData.length - 1)) * index;
      const pointY = chartStartY - value * chartHeight;
      ctx.lineTo(pointX, pointY);
    });
    ctx.lineTo(chartEndX, chartStartY);
    ctx.closePath();
    ctx.fillStyle = areaGradient;
    ctx.fill();

    // 绘制数据点
    chartData.forEach((value, index) => {
      const pointX =
        chartStartX +
        ((chartEndX - chartStartX) / (chartData.length - 1)) * index;
      const pointY = chartStartY - value * chartHeight;

      // 外圈光晕
      const glowGradient = ctx.createRadialGradient(
        pointX,
        pointY,
        0,
        pointX,
        pointY,
        8
      );
      glowGradient.addColorStop(0, `${primaryColor}60`);
      glowGradient.addColorStop(1, `${primaryColor}00`);
      ctx.beginPath();
      ctx.arc(pointX, pointY, 8, 0, Math.PI * 2);
      ctx.fillStyle = glowGradient;
      ctx.fill();

      // 内圈实心点
      ctx.beginPath();
      ctx.arc(pointX, pointY, 3, 0, Math.PI * 2);
      ctx.fillStyle = primaryColor;
      ctx.fill();
      ctx.strokeStyle = "#1E2329";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // 3. 绘制中心数据展示（数字屏幕效果）
    const roi =
      (positionData.unrealizedPnl /
        (positionData.entryPrice * positionData.size)) *
      100;

    // 绘制六边形背景
    const hexSize = 90;
    ctx.save();
    ctx.translate(centerX, centerY - 60);

    // 外层六边形光晕
    for (let layer = 3; layer >= 1; layer--) {
      ctx.strokeStyle = `${primaryColor}${Math.floor((0.2 / layer) * 255)
        .toString(16)
        .padStart(2, "0")}`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        const r = hexSize + layer * 15;
        const hx = Math.cos(angle) * r;
        const hy = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // 内层六边形背景
    ctx.fillStyle = "rgba(30, 35, 41, 0.8)";
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      const hx = Math.cos(angle) * hexSize;
      const hy = Math.sin(angle) * hexSize;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 全息投影效果线
    ctx.strokeStyle = `${primaryColor}40`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * hexSize, Math.sin(angle) * hexSize);
      ctx.stroke();
    }

    ctx.restore();

    // ROI 数字显示（屏幕效果）
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // 数字发光效果
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 20;
    ctx.fillStyle = primaryColor;
    ctx.font = "bold 46px 'Courier New', monospace";
    ctx.fillText(
      `${isPnlPositive ? "+" : ""}${roi.toFixed(1)}%`,
      centerX,
      centerY - 70
    );
    ctx.shadowBlur = 0;

    // ROI 标签
    ctx.fillStyle = "#848E9C";
    ctx.font = "bold 14px Arial";
    ctx.fillText("ROI", centerX, centerY - 30);

    // 4. 绘制装饰性科技元素
    // 角落装饰框
    const drawCornerFrame = (
      cx: number,
      cy: number,
      size: number,
      rotation: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);

      ctx.strokeStyle = `${primaryColor}60`;
      ctx.lineWidth = 2;
      ctx.lineCap = "square";

      // L形框
      ctx.beginPath();
      ctx.moveTo(-size, -size);
      ctx.lineTo(-size, -size / 3);
      ctx.moveTo(-size, -size);
      ctx.lineTo(-size / 3, -size);
      ctx.stroke();

      ctx.restore();
    };

    drawCornerFrame(x + 40, decorStartY + 40, 20, 0);
    drawCornerFrame(x + width - 40, decorStartY + 40, 20, Math.PI / 2);
    drawCornerFrame(
      x + width - 40,
      decorStartY + decorHeight - 40,
      20,
      Math.PI
    );
    drawCornerFrame(x + 40, decorStartY + decorHeight - 40, 20, -Math.PI / 2);

    // 5. 绘制光束效果
    const beamGradient = ctx.createLinearGradient(
      x,
      centerY - 60,
      x + width,
      centerY - 60
    );
    beamGradient.addColorStop(0, `${primaryColor}00`);
    beamGradient.addColorStop(0.5, `${primaryColor}30`);
    beamGradient.addColorStop(1, `${primaryColor}00`);

    ctx.fillStyle = beamGradient;
    ctx.fillRect(x, centerY - 65, width, 10);
    ctx.fillRect(x, centerY - 55, width, 5);

    // 6. 绘制数据流动效果
    const drawDataFlow = (
      startX: number,
      startY: number,
      endX: number,
      endY: number
    ) => {
      const flowGradient = ctx.createLinearGradient(startX, startY, endX, endY);
      flowGradient.addColorStop(0, `${primaryColor}00`);
      flowGradient.addColorStop(0.5, `${primaryColor}80`);
      flowGradient.addColorStop(1, `${primaryColor}00`);

      ctx.strokeStyle = flowGradient;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // 流动粒子
      const particles = [0.3, 0.6, 0.9];
      particles.forEach(ratio => {
        const px = startX + (endX - startX) * ratio;
        const py = startY + (endY - startY) * ratio;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fillStyle = primaryColor;
        ctx.fill();
      });
    };

    // 数据流线
    drawDataFlow(x + 40, decorStartY + 30, x + width - 40, decorStartY + 30);
    drawDataFlow(
      x + 40,
      decorStartY + decorHeight - 30,
      x + width - 40,
      decorStartY + decorHeight - 30
    );

    // 7. 绘制科技粒子场
    const particles = [
      { x: x + 50, y: decorStartY + 90, size: 2, pulse: 1 },
      { x: x + width - 70, y: decorStartY + 110, size: 1.5, pulse: 0.8 },
      { x: x + 80, y: decorStartY + decorHeight - 90, size: 2.2, pulse: 1.2 },
      {
        x: x + width - 50,
        y: decorStartY + decorHeight - 110,
        size: 1.8,
        pulse: 0.9,
      },
      { x: x + width / 2 + 30, y: decorStartY + 70, size: 1.3, pulse: 1.1 },
      { x: x + 120, y: decorStartY + decorHeight / 2, size: 1.6, pulse: 0.7 },
      {
        x: x + width - 90,
        y: decorStartY + decorHeight / 2 + 30,
        size: 1.4,
        pulse: 1,
      },
    ];

    particles.forEach(particle => {
      // 外圈脉冲光晕
      const pulseGradient = ctx.createRadialGradient(
        particle.x,
        particle.y,
        0,
        particle.x,
        particle.y,
        particle.size * 4 * particle.pulse
      );
      pulseGradient.addColorStop(0, `${primaryColor}60`);
      pulseGradient.addColorStop(0.5, `${primaryColor}20`);
      pulseGradient.addColorStop(1, `${primaryColor}00`);

      ctx.beginPath();
      ctx.arc(
        particle.x,
        particle.y,
        particle.size * 4 * particle.pulse,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = pulseGradient;
      ctx.fill();

      // 中圈能量环
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * 2, 0, Math.PI * 2);
      ctx.strokeStyle = `${primaryColor}40`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 内核
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fillStyle = primaryColor;
      ctx.fill();
      ctx.strokeStyle = "#1E2329";
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // 粒子连接线
    ctx.strokeStyle = `${primaryColor}15`;
    ctx.lineWidth = 1;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const distance = Math.sqrt(
          Math.pow(particles[i].x - particles[j].x, 2) +
            Math.pow(particles[i].y - particles[j].y, 2)
        );
        if (distance < 150) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }

    // 8. 绘制方向箭头指示器（增强版）
    const arrowX = centerX;
    const arrowY = decorStartY + decorHeight - 70;
    const arrowSize = 35;

    // 箭头背景光晕
    const arrowGlowGradient = ctx.createRadialGradient(
      arrowX,
      arrowY,
      0,
      arrowX,
      arrowY,
      arrowSize * 1.5
    );
    arrowGlowGradient.addColorStop(0, `${primaryColor}40`);
    arrowGlowGradient.addColorStop(1, `${primaryColor}00`);
    ctx.beginPath();
    ctx.arc(arrowX, arrowY, arrowSize * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = arrowGlowGradient;
    ctx.fill();

    // 箭头主体
    ctx.fillStyle = primaryColor;
    ctx.strokeStyle = "#1E2329";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (isPnlPositive) {
      // 向上箭头
      ctx.moveTo(arrowX, arrowY - arrowSize / 2);
      ctx.lineTo(arrowX - arrowSize / 3, arrowY + arrowSize / 3);
      ctx.lineTo(arrowX - arrowSize / 6, arrowY + arrowSize / 3);
      ctx.lineTo(arrowX - arrowSize / 6, arrowY + arrowSize / 2);
      ctx.lineTo(arrowX + arrowSize / 6, arrowY + arrowSize / 2);
      ctx.lineTo(arrowX + arrowSize / 6, arrowY + arrowSize / 3);
      ctx.lineTo(arrowX + arrowSize / 3, arrowY + arrowSize / 3);
    } else {
      // 向下箭头
      ctx.moveTo(arrowX, arrowY + arrowSize / 2);
      ctx.lineTo(arrowX - arrowSize / 3, arrowY - arrowSize / 3);
      ctx.lineTo(arrowX - arrowSize / 6, arrowY - arrowSize / 3);
      ctx.lineTo(arrowX - arrowSize / 6, arrowY - arrowSize / 2);
      ctx.lineTo(arrowX + arrowSize / 6, arrowY - arrowSize / 2);
      ctx.lineTo(arrowX + arrowSize / 6, arrowY - arrowSize / 3);
      ctx.lineTo(arrowX + arrowSize / 3, arrowY - arrowSize / 3);
    }
    ctx.closePath();
    ctx.fill();

    // 9. 绘制其他内容信息（币种、杠杆等）
    const coinY = topContentY + 138;
    ctx.fillStyle = "#EAECEF";
    ctx.font = "bold 28px Arial";
    ctx.textAlign = "left";
    ctx.fillText(positionData.coin, leftInfoX, coinY);

    // 方向（带颜色）
    const sideText =
      positionData.side === "long"
        ? t("trading.long") || "Long"
        : t("trading.short") || "Short";
    const sideColor = positionData.side === "long" ? "#0ECB81" : "#F6465D";
    ctx.fillStyle = sideColor;
    const coinWidth = ctx.measureText(positionData.coin).width;
    ctx.fillText(sideText, leftInfoX + coinWidth + 15, coinY);

    // 开仓价格（在方向后面）
    const sideWidth = ctx.measureText(sideText).width;
    ctx.fillStyle = sideColor;
    ctx.font = "bold 28px Arial";
    const entryPriceText = `$${positionData.entryPrice.toFixed(2)}`;
    ctx.fillText(entryPriceText, leftInfoX + coinWidth + sideWidth + 30, coinY);

    // 杠杆和未实现盈亏（在币种下方）
    const leverageY = coinY + 50;

    // 杠杆
    ctx.fillStyle = "#848E9C";
    ctx.font = "16px Arial";
    ctx.textAlign = "left";
    ctx.fillText(t("traderTabs.leverage"), leftInfoX, leverageY);

    ctx.fillStyle = sideColor;
    ctx.font = "bold 42px Arial";
    ctx.fillText(
      `${positionData.leverage.toFixed(1)}x`,
      leftInfoX,
      leverageY + 45
    );

    // 未实现盈亏（杠杆右侧）
    const pnlX = leftInfoX + 200;
    ctx.fillStyle = "#848E9C";
    ctx.font = "16px Arial";
    ctx.fillText(t("traderTabs.unrealizedPnl"), pnlX, leverageY);

    const pnlColor = positionData.unrealizedPnl >= 0 ? "#0ECB81" : "#F6465D";
    ctx.fillStyle = pnlColor;
    ctx.font = "bold 42px Arial";
    const pnlText = `${positionData.unrealizedPnl >= 0 ? "+" : ""}$${Math.abs(positionData.unrealizedPnl).toFixed(2)}`;
    ctx.fillText(pnlText, pnlX, leverageY + 45);

    // 二维码（左下角）
    const qrSize = 140;
    const qrX = x + 50;
    const qrY = y + height - qrSize - 50;

    try {
      const qrDataUrl = await QRCode.toDataURL(
        `https://demo.bestrader.ai/trader/${userAddress}`,
        {
          width: qrSize,
          margin: 1,
          color: {
            dark: "#1E2329",
            light: "#EAECEF",
          },
        }
      );

      const qrImage = new Image();
      qrImage.src = qrDataUrl;
      await new Promise(resolve => {
        qrImage.onload = resolve;
      });

      // 绘制二维码背景
      ctx.fillStyle = "#EAECEF";
      ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);

      ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);
    } catch (error) {
      console.error("QR Code generation failed:", error);
    }

    // 时间戳（底部右侧）
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    ctx.fillStyle = "#848E9C";
    ctx.font = "16px Arial";
    ctx.textAlign = "right";
    ctx.fillText(
      `${t("wallet.shareModal.canvas.generatedAt") || "Generated at"}: ${timeStr}`,
      x + width - 44,
      y + height - 44
    );
  };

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

    ctx.fillRect(contentX, contentY, contentWidth, contentHeight);

    // 装饰区域占据100%宽度
    await drawDecoration(ctx, contentX, contentY, contentWidth, contentHeight);

    // 转换为图片URL
    const imageUrl = canvas.toDataURL("image/png");
    setShareImageUrl(imageUrl);
  };

  // 当弹窗打开时生成图片
  useEffect(() => {
    if (visible) {
      // 延迟一下确保 canvas 已渲染
      setTimeout(() => {
        generateShareImage();
      }, 100);
    }
  }, [visible]);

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
    link.download = `bestrader-position-${positionData.coin}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    message.success(t("wallet.shareModal.downloadSuccess"));
  };

  // 分享到社交媒体
  const handleShareToSocial = (platform: string) => {
    const pnlText =
      positionData.unrealizedPnl >= 0
        ? `+$${Math.abs(positionData.unrealizedPnl).toFixed(2)}`
        : `-$${Math.abs(positionData.unrealizedPnl).toFixed(2)}`;
    const sideEmoji = positionData.side === "long" ? "📈" : "📉";
    const platformText =
      t("wallet.shareModal.canvas.subtitle") ||
      "Follow top traders, profit easily";

    const text = `${sideEmoji} ${positionData.coin} ${positionData.leverage.toFixed(1)}x | ${pnlText}\n\n${platformText} - Bestrader AI`;

    const urls: Record<string, string> = {
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareLink)}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(shareLink)}&text=${encodeURIComponent(text)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareLink)}&quote=${encodeURIComponent(text)}`,
    };

    if (urls[platform]) {
      window.open(urls[platform], "_blank", "width=600,height=400");
    }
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

          <div className="p-4">
            {/* 操作按钮 */}
            <div
              style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            >
              {/* 第一行：复制链接和下载 */}
              <div style={{ display: "flex", gap: "12px" }}>
                <Button
                  onClick={handleCopyLink}
                  icon={<CopyOutlined />}
                  style={{
                    flex: 1,
                    height: "40px",
                    backgroundColor: "#2B3139",
                    borderColor: "#2B3139",
                    color: "#EAECEF",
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
                    height: "40px",
                    backgroundColor: "#FCD535",
                    borderColor: "#FCD535",
                    color: "#0B0E11",
                  }}
                >
                  {t("wallet.shareModal.downloadButton")}
                </Button>
              </div>

              {/* 第二行：社交分享 */}
              <div style={{ display: "flex", gap: "8px" }}>
                <Button
                  onClick={() => handleShareToSocial("twitter")}
                  icon={<ShareAltOutlined />}
                  style={{
                    flex: 1,
                    height: "40px",
                    backgroundColor: "#1DA1F2",
                    borderColor: "#1DA1F2",
                    color: "#FFFFFF",
                    fontSize: "14px",
                  }}
                >
                  X
                </Button>
                <Button
                  onClick={() => handleShareToSocial("telegram")}
                  icon={<ShareAltOutlined />}
                  style={{
                    flex: 1,
                    height: "40px",
                    backgroundColor: "#0088cc",
                    borderColor: "#0088cc",
                    color: "#FFFFFF",
                    fontSize: "14px",
                  }}
                >
                  Telegram
                </Button>
                <Button
                  onClick={() => handleShareToSocial("facebook")}
                  icon={<ShareAltOutlined />}
                  style={{
                    flex: 1,
                    height: "40px",
                    backgroundColor: "#4267B2",
                    borderColor: "#4267B2",
                    color: "#FFFFFF",
                    fontSize: "14px",
                  }}
                >
                  Facebook
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default SharePositionModal;
