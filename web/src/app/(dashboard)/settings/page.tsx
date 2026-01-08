'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { userApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import {
  Settings,
  Globe,
  Bell,
  Moon,
  Sun,
  Monitor,
  ArrowLeft,
  Save,
  CheckCircle,
  AlertCircle,
  Mail,
  MessageSquare,
  Megaphone,
  Shield,
  Key,
  ChevronRight,
} from 'lucide-react';

interface Preferences {
  language: string;
  emailNotifications: boolean;
  pushNotifications: boolean;
  courseUpdates: boolean;
  marketingEmails: boolean;
}

const LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
];

export default function SettingsPage() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();

  const [preferences, setPreferences] = useState<Preferences>({
    language: 'en',
    emailNotifications: true,
    pushNotifications: true,
    courseUpdates: true,
    marketingEmails: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Initialize language from i18n
  useEffect(() => {
    if (i18n.language) {
      setPreferences(prev => ({ ...prev, language: i18n.language }));
    }
  }, [i18n.language]);

  // Fetch preferences
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }

    const fetchPreferences = async () => {
      try {
        const response = await userApi.getPreferences();
        setPreferences(response.data.preferences);
        // Sync i18n with saved preference
        if (response.data.preferences.language && response.data.preferences.language !== i18n.language) {
          i18n.changeLanguage(response.data.preferences.language);
        }
      } catch (err: any) {
        console.error('Failed to fetch preferences:', err);
        // Use defaults if fetch fails
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading && isAuthenticated) {
      fetchPreferences();
    }
  }, [authLoading, isAuthenticated, router]);

  // Handle save preferences
  const handleSavePreferences = async () => {
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await userApi.updatePreferences(preferences);

      // Update language if changed
      if (preferences.language !== i18n.language) {
        await i18n.changeLanguage(preferences.language);
      }

      setSuccess(t('settings.saveSuccess'));
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || t('settings.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  // Handle notification toggle
  const handleNotificationToggle = (key: keyof Preferences) => {
    setPreferences({
      ...preferences,
      [key]: !preferences[key],
    });
  };

  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard"
          className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('settings.title')}</h1>
          <p className="text-gray-600 dark:text-gray-400">{t('settings.subtitle')}</p>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          <p className="text-green-600 dark:text-green-400">{success}</p>
        </div>
      )}

      {/* Language Settings */}
      <Card variant="bordered">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            {t('settings.language.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t('settings.language.description')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  setPreferences({ ...preferences, language: lang.code });
                  i18n.changeLanguage(lang.code);
                }}
                className={`flex items-center gap-3 p-4 rounded-lg border-2 transition-all ${preferences.language === lang.code
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold ${preferences.language === lang.code
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                  }`}>
                  {lang.code.toUpperCase()}
                </div>
                <div className="text-left">
                  <p className={`font-medium ${preferences.language === lang.code
                    ? 'text-blue-700 dark:text-blue-300'
                    : 'text-gray-900 dark:text-white'
                    }`}>
                    {lang.name}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{lang.nativeName}</p>
                </div>
                {preferences.language === lang.code && (
                  <CheckCircle className="w-5 h-5 text-blue-500 ml-auto" />
                )}
              </button>
            ))}
          </div>
          <p className="text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 p-3 rounded-lg">
            {t('settings.language.note')}
          </p>
        </CardContent>
      </Card>

      {/* Theme Settings */}
      <Card variant="bordered">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Moon className="w-5 h-5" />
            {t('settings.appearance.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t('settings.appearance.description')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { value: 'light', label: t('settings.appearance.light'), icon: Sun, desc: t('settings.appearance.lightDesc') },
              { value: 'dark', label: t('settings.appearance.dark'), icon: Moon, desc: t('settings.appearance.darkDesc') },
              { value: 'system', label: t('settings.appearance.system'), icon: Monitor, desc: t('settings.appearance.systemDesc') },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setTheme(option.value as 'light' | 'dark' | 'system')}
                className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${theme === option.value
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
              >
                <option.icon className={`w-8 h-8 ${theme === option.value
                  ? 'text-blue-500'
                  : 'text-gray-400 dark:text-gray-500'
                  }`} />
                <span className={`font-medium ${theme === option.value
                  ? 'text-blue-700 dark:text-blue-300'
                  : 'text-gray-900 dark:text-white'
                  }`}>
                  {option.label}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">{option.desc}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Notification Settings */}
      <Card variant="bordered">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            {t('settings.notifications.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {/* Email Notifications */}
          <div className="flex items-center justify-between py-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Mail className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{t('settings.notifications.email')}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t('settings.notifications.emailDesc')}
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.emailNotifications}
                onChange={() => handleNotificationToggle('emailNotifications')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Push Notifications */}
          <div className="flex items-center justify-between py-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{t('settings.notifications.push')}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t('settings.notifications.pushDesc')}
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.pushNotifications}
                onChange={() => handleNotificationToggle('pushNotifications')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Course Updates */}
          <div className="flex items-center justify-between py-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Settings className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{t('settings.notifications.course')}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t('settings.notifications.courseDesc')}
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.courseUpdates}
                onChange={() => handleNotificationToggle('courseUpdates')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Marketing Emails */}
          <div className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <Megaphone className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{t('settings.notifications.marketing')}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t('settings.notifications.marketingDesc')}
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.marketingEmails}
                onChange={() => handleNotificationToggle('marketingEmails')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Security Settings */}
      <Card variant="bordered" className="bg-blue-50/50 dark:bg-blue-900/10 border-blue-100 dark:border-blue-900">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-gray-900 dark:text-white">
            <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            Güvenlik
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 bg-white dark:bg-gray-800 rounded-lg border border-blue-100 dark:border-blue-800/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                <Key className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">Şifre ve 2FA Ayarları</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Şifrenizi değiştirin ve İki Faktörlü Doğrulama (2FA) ile hesabınızı koruyun.
                </p>
              </div>
            </div>
            <Link
              href="/settings/security"
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium text-sm whitespace-nowrap"
            >
              Yönet
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSavePreferences} isLoading={isSaving} size="lg">
          <Save className="w-4 h-4 mr-2" />
          {t('common.save')}
        </Button>
      </div>

      {/* Additional Links */}
      <Card variant="bordered">
        <CardContent className="py-4">
          <div className="flex flex-wrap gap-4 justify-center text-sm">
            <Link href="/profile" className="text-blue-600 dark:text-blue-400 hover:underline">
              Edit Profile
            </Link>
            <span className="text-gray-300 dark:text-gray-600">|</span>
            <Link href="/my-learning" className="text-blue-600 dark:text-blue-400 hover:underline">
              My Learning
            </Link>
            <span className="text-gray-300 dark:text-gray-600">|</span>
            <Link href="/courses" className="text-blue-600 dark:text-blue-400 hover:underline">
              Browse Courses
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
