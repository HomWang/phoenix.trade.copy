import { getStorage, setStorage } from "@/utils";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const LANGUAGE_KEY = "app_language";

// 从 localStorage 获取保存的语言，如果没有则使用浏览器语言
const savedLanguage = getStorage<string>(LANGUAGE_KEY) ?? "";
const browserLanguage = navigator.language.toLowerCase();
const normalizeLanguage = (lng?: string) => {
  if (!lng) return lng;
  const normalized = lng.toLowerCase();
  if (normalized === "zh-cn") return "zh-Hans";
  if (
    normalized === "zh-tw" ||
    normalized === "zh-hk" ||
    normalized === "zh-hant"
  ) {
    return "zh-Hant";
  }
  if (normalized === "ko" || normalized === "ko-kr") return "ko";
  if (normalized === "ja" || normalized === "ja-jp") return "ja";
  if (normalized === "vi" || normalized === "vi-vn") return "vi";
  if (normalized === "id" || normalized === "id-id") return "id";
  if (normalized === "fr" || normalized === "fr-fr") return "fr";
  if (normalized === "es" || normalized.startsWith("es-")) return "es";
  return lng;
};
const normalizedSavedLanguage = normalizeLanguage(savedLanguage);
const defaultLanguage =
  normalizedSavedLanguage ||
  (browserLanguage.startsWith("zh-tw") ||
  browserLanguage.startsWith("zh-hk") ||
  browserLanguage.startsWith("zh-hant")
    ? "zh-Hant"
    : browserLanguage.startsWith("zh")
      ? "zh-Hans"
      : "en-US");

// 懒加载语言包
const loadLanguage = async (lng: string) => {
  const normalizedLng = normalizeLanguage(lng);
  if (normalizedLng === "zh-Hans") {
    const zhHans = await import("./zh-Hans");
    return zhHans.default;
  }
  if (normalizedLng === "zh-Hant") {
    const zhHant = await import("./zh-Hant");
    return zhHant.default;
  }
  if (normalizedLng === "ko") {
    const ko = await import("./ko");
    return ko.default;
  }
  if (normalizedLng === "ja") {
    const ja = await import("./ja");
    return ja.default;
  }
  if (normalizedLng === "vi") {
    const vi = await import("./vi");
    return vi.default;
  }
  if (normalizedLng === "id") {
    const id = await import("./id");
    return id.default;
  }
  if (normalizedLng === "fr") {
    const fr = await import("./fr");
    return fr.default;
  }
  if (normalizedLng === "es") {
    const es = await import("./es");
    return es.default;
  }
  // 默认使用英文
  const enUS = await import("./en-US");
  return enUS.default;
};

i18n.use(initReactI18next).init({
  resources: {}, // 初始为空，按需加载
  lng: defaultLanguage,
  fallbackLng: "zh-Hans",
  interpolation: {
    escapeValue: false,
  },
});

// 预加载所有语言包，避免切换时出现翻译缺失
Promise.all([
  loadLanguage("zh-Hans").then(translation => {
    i18n.addResourceBundle("zh-Hans", "translation", translation, true, true);
  }),
  loadLanguage("zh-Hant").then(translation => {
    i18n.addResourceBundle("zh-Hant", "translation", translation, true, true);
  }),
  loadLanguage("en-US").then(translation => {
    i18n.addResourceBundle("en-US", "translation", translation, true, true);
  }),
  loadLanguage("ko").then(translation => {
    i18n.addResourceBundle("ko", "translation", translation, true, true);
  }),
  loadLanguage("ja").then(translation => {
    i18n.addResourceBundle("ja", "translation", translation, true, true);
  }),
  loadLanguage("vi").then(translation => {
    i18n.addResourceBundle("vi", "translation", translation, true, true);
  }),
  loadLanguage("id").then(translation => {
    i18n.addResourceBundle("id", "translation", translation, true, true);
  }),
  loadLanguage("fr").then(translation => {
    i18n.addResourceBundle("fr", "translation", translation, true, true);
  }),
  loadLanguage("es").then(translation => {
    i18n.addResourceBundle("es", "translation", translation, true, true);
  }),
]).then(() => {
  // 确保当前语言的翻译已加载
  i18n.changeLanguage(defaultLanguage);
});

// 监听语言变化，动态加载和保存到 localStorage
i18n.on("languageChanged", async lng => {
  const normalizedLng = normalizeLanguage(lng) || "en-US";

  // 如果该语言还没有加载资源，动态加载
  if (!i18n.hasResourceBundle(normalizedLng, "translation")) {
    const translation = await loadLanguage(normalizedLng);
    i18n.addResourceBundle(
      normalizedLng,
      "translation",
      translation,
      true,
      true
    );
  }

  setStorage(LANGUAGE_KEY, normalizedLng);
});

export default i18n;
