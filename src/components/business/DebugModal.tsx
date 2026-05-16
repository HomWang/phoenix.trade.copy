import { Modal, Button, Card, Typography, Space, Divider } from "antd";
import { CopyOutlined } from "@ant-design/icons";
import { useState } from "react";

const { Text, Paragraph } = Typography;

interface DebugModalProps {
  open: boolean;
  onCancel: () => void;
  data: {
    agentWalletList?: any;
    isConnected?: boolean;
    userWalletAddress?: string;
    authToken?: string;
    selectedExchange?: string;
    agentWalletReady?: boolean;
    isLoggedIn?: boolean;
  };
}

export default function DebugModal({ open, onCancel, data }: DebugModalProps) {
  const [copySuccess, setCopySuccess] = useState(false);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const formatJson = (obj: any) => {
    return JSON.stringify(obj, null, 2);
  };

  return (
    <Modal
      title="🔍 调试信息"
      open={open}
      onCancel={onCancel}
      footer={[
        <Button
          key="copy"
          icon={<CopyOutlined />}
          onClick={() => handleCopy(formatJson(data))}
        >
          {copySuccess ? "已复制!" : "复制全部"}
        </Button>,
        <Button key="close" type="primary" onClick={onCancel}>
          关闭
        </Button>,
      ]}
      width={700}
      style={{ maxHeight: "80vh" }}
    >
      <div className="max-h-[60vh] space-y-4 overflow-y-auto">
        {/* 连接状态 */}
        <Card size="small" title="连接状态">
          <Space direction="vertical" className="w-full">
            <div className="flex justify-between">
              <Text>钱包已连接:</Text>
              <Text
                strong
                className={data.isConnected ? "text-green-500" : "text-red-500"}
              >
                {data.isConnected ? "✓ 是" : "✗ 否"}
              </Text>
            </div>
            <div className="flex justify-between">
              <Text>已登录:</Text>
              <Text
                strong
                className={data.isLoggedIn ? "text-green-500" : "text-red-500"}
              >
                {data.isLoggedIn ? "✓ 是" : "✗ 否"}
              </Text>
            </div>
            <div className="flex justify-between">
              <Text>Agent钱包就绪:</Text>
              <Text
                strong
                className={
                  data.agentWalletReady ? "text-green-500" : "text-red-500"
                }
              >
                {data.agentWalletReady ? "✓ 是" : "✗ 否"}
              </Text>
            </div>
          </Space>
        </Card>

        {/* 钱包信息 */}
        <Card size="small" title="钱包信息">
          <Space direction="vertical" className="w-full">
            <div>
              <Text type="secondary">用户钱包地址:</Text>
              <Paragraph
                copyable
                code
                className="mt-1 mb-0"
                ellipsis={{ rows: 1, expandable: true }}
              >
                {data.userWalletAddress || "未连接"}
              </Paragraph>
            </div>
            <div>
              <Text type="secondary">当前交易所:</Text>
              <Paragraph code className="mt-1 mb-0">
                {data.selectedExchange || "未选择"}
              </Paragraph>
            </div>
            <div>
              <Text type="secondary">Auth Token:</Text>
              <Paragraph
                copyable
                code
                className="mt-1 mb-0"
                ellipsis={{ rows: 1, expandable: true }}
              >
                {data.authToken
                  ? `${data.authToken.substring(0, 20)}...`
                  : "未获取"}
              </Paragraph>
            </div>
          </Space>
        </Card>

        {/* Agent钱包列表 */}
        <Card
          size="small"
          title="Agent钱包列表"
          extra={
            <Text type="secondary" className="text-xs">
              {Array.isArray(data.agentWalletList)
                ? `${data.agentWalletList.length} 项`
                : "无数据"}
            </Text>
          }
        >
          {data.agentWalletList ? (
            <div>
              {Array.isArray(data.agentWalletList) &&
              data.agentWalletList.length > 0 ? (
                <Space direction="vertical" className="w-full">
                  {data.agentWalletList.map((wallet: any, index: number) => (
                    <Card
                      key={index}
                      size="small"
                      className="bg-gray-50"
                      type="inner"
                    >
                      <Space
                        direction="vertical"
                        size="small"
                        className="w-full"
                      >
                        <div className="flex justify-between">
                          <Text type="secondary">交易所:</Text>
                          <Text strong>{wallet.exchange || "未知"}</Text>
                        </div>
                        <div className="flex justify-between">
                          <Text type="secondary">API Key:</Text>
                          <Text code className="text-xs">
                            {wallet.api_key
                              ? `${wallet.api_key.substring(0, 10)}...`
                              : "未设置"}
                          </Text>
                        </div>
                        <div className="flex justify-between">
                          <Text type="secondary">钱包地址:</Text>
                          <Text code className="text-xs">
                            {wallet.wallet_address
                              ? `${wallet.wallet_address.substring(0, 10)}...`
                              : "未设置"}
                          </Text>
                        </div>
                        <div className="flex justify-between">
                          <Text type="secondary">状态:</Text>
                          <Text
                            strong
                            className={
                              wallet.expired && Date.now() > wallet.expired
                                ? "text-red-500"
                                : "text-green-500"
                            }
                          >
                            {wallet.expired && Date.now() > wallet.expired
                              ? "已过期"
                              : "正常"}
                          </Text>
                        </div>
                        {wallet.expired && (
                          <div className="flex justify-between">
                            <Text type="secondary">过期时间:</Text>
                            <Text className="text-xs">
                              {new Date(wallet.expired).toLocaleString(
                                "zh-Hans"
                              )}
                            </Text>
                          </div>
                        )}
                      </Space>
                    </Card>
                  ))}
                </Space>
              ) : (
                <Text type="secondary">Agent钱包列表为空</Text>
              )}

              <Divider className="my-2" />

              <details>
                <summary className="cursor-pointer text-xs text-gray-500">
                  查看原始JSON数据
                </summary>
                <pre className="mt-2 max-h-40 overflow-auto rounded bg-gray-100 p-2 text-xs">
                  {formatJson(data.agentWalletList)}
                </pre>
              </details>
            </div>
          ) : (
            <Text type="secondary">agentWalletList 数据为 null/undefined</Text>
          )}
        </Card>

        {/* 原始数据 */}
        <Card size="small" title="完整调试数据">
          <pre className="max-h-60 overflow-auto rounded bg-gray-100 p-2 text-xs">
            {formatJson(data)}
          </pre>
        </Card>
      </div>
    </Modal>
  );
}
