import { createI18n } from 'vue-i18n'
import zh from './locales/zh.json'
import en from './locales/en.json'

const savedLanguage = localStorage.getItem('language') || 'zh'

const i18n = createI18n({
    legacy: false, // Use Composition API
    locale: savedLanguage,
    fallbackLocale: 'zh',
    messages: {
        zh,
        en
    }
})

export default i18n
