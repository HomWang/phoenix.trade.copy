import { languageAtom } from "@/stores";
import { CheckOutlined, GlobalOutlined } from "@ant-design/icons";
import { Modal } from "antd";
import { useAtom } from "jotai";
import { useState } from "react";
import { useTranslation } from "react-i18next";

const languages = [
  { value: "en-US", label: "English" },
  { value: "zh-Hans", label: "简体中文" },
  { value: "zh-Hant", label: "繁體中文" },
  { value: "ko", label: "한국어" },
  { value: "ja", label: "日本語" },
  { value: "vi", label: "Tiếng Việt" },
  { value: "id", label: "Bahasa Indonesia" },
  { value: "fr", label: "Français" },
  { value: "es", label: "Español" },
];

export default function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const [language, setLanguage] = useAtom(languageAtom);
  const [modalOpen, setModalOpen] = useState(false);

  const handleChange = (value: string) => {
    setLanguage(value);
    i18n.changeLanguage(value);
    setModalOpen(false);
  };

  const currentLang = languages.find(l => l.value === language);

  return (
    <>
      <button
        onClick={() => setModalOpen(true)}
        className="flex h-9 cursor-pointer items-center gap-2 rounded transition-colors hover:opacity-80"
      >
        <GlobalOutlined className="text-fs24 text-text-secondary" />
      </button>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <GlobalOutlined />
            <span>{t("settings.language")}</span>
          </div>
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={600}
        styles={{
          body: {
            padding: "16px 0",
          },
        }}
      >
        <div className="grid gap-2 sm:grid-cols-4">
          {languages.map(lang => (
            <button
              key={lang.value}
              onClick={() => handleChange(lang.value)}
              className={`flex cursor-pointer items-center justify-between rounded-lg px-2 py-3 transition-all ${
                language === lang.value
                  ? "bg-primary/10 text-primary"
                  : "hover:bg-btn-default text-text-secondary hover:text-text-primary"
              }`}
            >
              <span className="text-sm font-medium">{lang.label}</span>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}
