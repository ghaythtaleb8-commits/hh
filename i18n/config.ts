import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Asynchronously fetch translation files. This is more compatible than import assertions.
// جلب ملفات الترجمة بشكل غير متزامن. هذا أكثر توافقية من تأكيدات الاستيراد.
async function fetchTranslations() {
  try {
    const [enResponse, arResponse] = await Promise.all([
      fetch('./i18n/locales/en.json'),
      fetch('./i18n/locales/ar.json')
    ]);
    if (!enResponse.ok || !arResponse.ok) {
      throw new Error('Failed to load translation files');
    }
    const [en, ar] = await Promise.all([enResponse.json(), arResponse.json()]);
    return { en, ar };
  } catch (error) {
    console.error("Could not fetch translation files:", error);
    // Return empty objects as a fallback to prevent app crash
    return { en: {}, ar: {} };
  }
}

// Export an async function to be called from the main entry point of the app.
// تصدير دالة غير متزامنة ليتم استدعاؤها من نقطة الدخول الرئيسية للتطبيق.
export const initI18n = () => {
  return fetchTranslations().then(({ en, ar }) => {
    return i18n
      .use(LanguageDetector)
      .use(initReactI18next)
      .init({
        resources: {
          en: { translation: en },
          ar: { translation: ar },
        },
        fallbackLng: 'ar',
        interpolation: {
          escapeValue: false, // React already safes from xss
        },
        detection: {
          order: ['localStorage', 'navigator'],
          caches: ['localStorage'],
        },
      });
  });
};

export default i18n;