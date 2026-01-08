import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { userApi } from '../../services/api';
import BiometricService from '../../services/biometricService';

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

export default function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { colors, mode, setTheme, isDark } = useTheme();
  const { user } = useAuth();
  const { language: currentLanguage, setLanguage: setAppLanguage, t } = useLanguage();

  const [preferences, setPreferences] = useState<Preferences>({
    language: 'en',
    emailNotifications: true,
    pushNotifications: true,
    courseUpdates: true,
    marketingEmails: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);

  // Biometric state
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricTypeName, setBiometricTypeName] = useState('Biometric');

  // Password prompt modal state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');

  useEffect(() => {
    fetchPreferences();
    initBiometrics();
  }, []);

  const initBiometrics = async () => {
    const supported = await BiometricService.isSupported();
    setBiometricSupported(supported);
    if (supported) {
      const enabled = await BiometricService.isEnabled();
      setBiometricEnabled(enabled);
      const typeName = await BiometricService.getAuthTypeName();
      setBiometricTypeName(typeName);
    }
  };

  const toggleBiometric = async (value: boolean) => {
    if (value) {
      // Show password modal to save credentials
      setPasswordInput('');
      setShowPasswordModal(true);
    } else {
      await BiometricService.disable();
      setBiometricEnabled(false);
      Alert.alert('Disabled', `${biometricTypeName} login disabled`);
    }
  };

  const handleConfirmPassword = async () => {
    if (!passwordInput.trim()) {
      Alert.alert('Error', 'Please enter your password');
      return;
    }

    setShowPasswordModal(false);

    // Test biometric before enabling
    const result = await BiometricService.authenticate(`Authenticate to enable ${biometricTypeName}`);
    if (result.success) {
      // Save credentials securely
      const email = user?.email || '';
      await BiometricService.enable(email, passwordInput);
      setBiometricEnabled(true);
      setPasswordInput('');
      Alert.alert('Success', `${biometricTypeName} login enabled! You can now login with ${biometricTypeName.toLowerCase()}.`);
    } else {
      setPasswordInput('');
      Alert.alert('Failed', result.error || 'Authentication failed');
    }
  };

  const fetchPreferences = async () => {
    try {
      const response = await userApi.getPreferences();
      setPreferences(response.preferences);
    } catch (error) {
      console.error('Failed to load preferences:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await userApi.updatePreferences(preferences);
      Alert.alert('Success', 'Settings saved successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const togglePreference = (key: keyof Preferences) => {
    setPreferences({
      ...preferences,
      [key]: !preferences[key],
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>{t('common.back')}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('settings.title')}</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveText}>{t('common.save')}</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {/* Security Section - Biometric */}
        {biometricSupported && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('settings.security')}</Text>
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              <View style={styles.settingRow}>
                <View style={styles.settingInfo}>
                  <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.biometricLogin', { type: biometricTypeName })}</Text>
                  <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>
                    {t('settings.biometricDescription', { type: biometricTypeName.toLowerCase() })}
                  </Text>
                </View>
                <Switch
                  value={biometricEnabled}
                  onValueChange={toggleBiometric}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#fff"
                />
              </View>
            </View>
          </View>
        )}

        {/* Language Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('settings.language')}</Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => setShowLanguageSelector(!showLanguageSelector)}
            >
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('profile.language')}</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>
                  {LANGUAGES.find(l => l.code === currentLanguage)?.nativeName || 'English'}
                </Text>
              </View>
              <Text style={[styles.arrow, { color: colors.textMuted }]}>
                {showLanguageSelector ? '▼' : '▶'}
              </Text>
            </TouchableOpacity>

            {showLanguageSelector && (
              <View style={[styles.languageList, { borderTopColor: colors.border }]}>
                {LANGUAGES.map((lang) => (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.languageItem,
                      currentLanguage === lang.code && { backgroundColor: colors.primary + '20' },
                    ]}
                    onPress={async () => {
                      await setAppLanguage(lang.code as 'en' | 'tr' | 'de');
                      setPreferences({ ...preferences, language: lang.code });
                      setShowLanguageSelector(false);
                    }}
                  >
                    <Text style={[
                      styles.languageText,
                      { color: currentLanguage === lang.code ? colors.primary : colors.text },
                    ]}>
                      {lang.nativeName}
                    </Text>
                    {currentLanguage === lang.code && (
                      <Text style={[styles.checkmark, { color: colors.primary }]}>✓</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Appearance Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('settings.appearance')}</Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('profile.darkMode')}</Text>
                <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>
                  {isDark ? t('settings.darkModeEnabled') : t('settings.darkModeDisabled')}
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={() => setTheme(isDark ? 'light' : 'dark')}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#fff"
              />
            </View>

            <TouchableOpacity
              style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => {
                Alert.alert(
                  t('settings.theme'),
                  '',
                  [
                    { text: t('settings.themeLight'), onPress: () => setTheme('light') },
                    { text: t('settings.themeDark'), onPress: () => setTheme('dark') },
                    { text: t('settings.themeSystem'), onPress: () => setTheme('system') },
                    { text: t('common.cancel'), style: 'cancel' },
                  ]
                );
              }}
            >
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.theme')}</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>
                  {mode === 'light' ? t('settings.themeLight') : mode === 'dark' ? t('settings.themeDark') : t('settings.themeSystem')}
                </Text>
              </View>
              <Text style={[styles.arrow, { color: colors.textMuted }]}>{'>'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Notifications Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('settings.notifications')}</Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.emailNotifications')}</Text>
                <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>
                  {t('settings.emailNotificationsDesc')}
                </Text>
              </View>
              <Switch
                value={preferences.emailNotifications}
                onValueChange={() => togglePreference('emailNotifications')}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#fff"
              />
            </View>

            <View style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.pushNotifications')}</Text>
                <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>
                  {t('settings.pushNotificationsDesc')}
                </Text>
              </View>
              <Switch
                value={preferences.pushNotifications}
                onValueChange={() => togglePreference('pushNotifications')}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#fff"
              />
            </View>

            <View style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.courseUpdates')}</Text>
                <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>
                  {t('settings.courseUpdatesDesc')}
                </Text>
              </View>
              <Switch
                value={preferences.courseUpdates}
                onValueChange={() => togglePreference('courseUpdates')}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#fff"
              />
            </View>

            <View style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.marketingEmails')}</Text>
                <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>
                  {t('settings.marketingEmailsDesc')}
                </Text>
              </View>
              <Switch
                value={preferences.marketingEmails}
                onValueChange={() => togglePreference('marketingEmails')}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#fff"
              />
            </View>

            <TouchableOpacity
              style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={async () => {
                try {
                  const NotificationService = require('../../services/notificationService').default;
                  await NotificationService.scheduleLocalNotification(
                    'Test Notification 🔔',
                    'Push notifications are working! This is a test message.',
                    2
                  );
                  Alert.alert('Scheduled!', 'A test notification will appear in 2 seconds');
                } catch (error: any) {
                  Alert.alert('Error', error.message || 'Failed to send notification');
                }
              }}
            >
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: colors.primary }]}>Test Notification</Text>
                <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>
                  Send a test push notification
                </Text>
              </View>
              <Text style={[styles.arrow, { color: colors.primary }]}>🔔</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* About Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('profile.about').toUpperCase()}</Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.settingRow}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>{t('profile.version')}</Text>
              <Text style={[styles.settingValue, { color: colors.textSecondary }]}>1.0.0</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Password Modal for Biometric Setup */}
      <Modal
        visible={showPasswordModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Enter Your Password
            </Text>
            <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
              Your password will be securely saved for {biometricTypeName} login
            </Text>
            <TextInput
              style={[styles.modalInput, {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
                color: colors.text
              }]}
              placeholder="Password"
              placeholderTextColor={colors.placeholder}
              secureTextEntry
              value={passwordInput}
              onChangeText={setPasswordInput}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: colors.border }]}
                onPress={() => {
                  setShowPasswordModal(false);
                  setPasswordInput('');
                }}
              >
                <Text style={[styles.modalButtonText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: colors.primary }]}
                onPress={handleConfirmPassword}
              >
                <Text style={[styles.modalButtonText, { color: '#fff' }]}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  backText: {
    color: '#fff',
    fontSize: 16,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  saveText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  settingInfo: {
    flex: 1,
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  settingDescription: {
    fontSize: 13,
    marginTop: 2,
  },
  settingValue: {
    fontSize: 14,
    marginTop: 2,
  },
  arrow: {
    fontSize: 18,
  },
  languageList: {
    borderTopWidth: 1,
    paddingVertical: 8,
  },
  languageItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  languageText: {
    fontSize: 15,
  },
  checkmark: {
    fontWeight: 'bold',
  },
  hint: {
    fontSize: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    borderRadius: 16,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
