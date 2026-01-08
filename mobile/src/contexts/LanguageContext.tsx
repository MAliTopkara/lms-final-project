/**
 * Language Context for managing app-wide language state
 * Uses React state to trigger re-renders when language changes
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';

import en from '../i18n/locales/en.json';
import tr from '../i18n/locales/tr.json';
import de from '../i18n/locales/de.json';

const LANGUAGE_KEY = 'app_language';

// Supported languages
export type SupportedLanguage = 'en' | 'tr' | 'de';

export const LANGUAGES = [
    { code: 'en' as const, name: 'English', nativeName: 'English' },
    { code: 'tr' as const, name: 'Turkish', nativeName: 'Türkçe' },
    { code: 'de' as const, name: 'German', nativeName: 'Deutsch' },
];

// Create i18n instance
const i18n = new I18n({ en, tr, de });
i18n.defaultLocale = 'en';
i18n.enableFallback = true;

interface LanguageContextType {
    language: SupportedLanguage;
    setLanguage: (lang: SupportedLanguage) => Promise<void>;
    t: (key: string, options?: object) => string;
    isReady: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

interface LanguageProviderProps {
    children: ReactNode;
}

export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
    const [language, setLanguageState] = useState<SupportedLanguage>('en');
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        initializeLanguage();
    }, []);

    const initializeLanguage = async () => {
        try {
            // Check for saved language preference
            const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
            if (savedLanguage && ['en', 'tr', 'de'].includes(savedLanguage)) {
                i18n.locale = savedLanguage;
                setLanguageState(savedLanguage as SupportedLanguage);
            } else {
                // Use device locale
                const deviceLocale = Localization.getLocales()[0]?.languageCode || 'en';
                const locale = ['tr', 'de'].includes(deviceLocale) ? deviceLocale as SupportedLanguage : 'en';
                i18n.locale = locale;
                setLanguageState(locale);
            }
        } catch {
            i18n.locale = 'en';
            setLanguageState('en');
        }
        setIsReady(true);
    };

    const setLanguage = async (lang: SupportedLanguage) => {
        i18n.locale = lang;
        await AsyncStorage.setItem(LANGUAGE_KEY, lang);
        setLanguageState(lang); // This triggers re-render in all components using t()
    };

    // t() function is recreated when language changes, triggering re-renders
    const t = useCallback((key: string, options?: object): string => {
        return i18n.t(key, options);
    }, [language]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <LanguageContext.Provider value={{ language, setLanguage, t, isReady }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = (): LanguageContextType => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};

export default LanguageContext;
