/**
 * i18n Configuration for LMS Mobile App
 * Supports English and Turkish
 */

import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';

import en from './locales/en.json';
import tr from './locales/tr.json';

const LANGUAGE_KEY = 'app_language';

// Create i18n instance
const i18n = new I18n({
    en,
    tr,
});

// Set default locale to device locale
i18n.defaultLocale = 'en';
i18n.enableFallback = true;

// Initialize with device locale or saved preference
export const initializeI18n = async (): Promise<string> => {
    try {
        // Check for saved language preference
        const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
        if (savedLanguage && (savedLanguage === 'en' || savedLanguage === 'tr')) {
            i18n.locale = savedLanguage;
            return savedLanguage;
        }

        // Use device locale
        const deviceLocale = Localization.getLocales()[0]?.languageCode || 'en';
        const locale = deviceLocale === 'tr' ? 'tr' : 'en';
        i18n.locale = locale;
        return locale;
    } catch {
        i18n.locale = 'en';
        return 'en';
    }
};

// Change language
export const setLanguage = async (language: 'en' | 'tr'): Promise<void> => {
    i18n.locale = language;
    await AsyncStorage.setItem(LANGUAGE_KEY, language);
};

// Get current language
export const getLanguage = (): string => {
    return i18n.locale;
};

// Translate function
export const t = (key: string, options?: object): string => {
    return i18n.t(key, options);
};

export default i18n;
