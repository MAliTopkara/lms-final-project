import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';

interface SettingItemProps {
  icon: string;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  showArrow?: boolean;
  danger?: boolean;
}

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { user, logout, isLoading, isAdmin, isInstructor, isStudent } = useAuth();
  const { colors, mode, setTheme, toggleTheme, isDark } = useTheme();
  const { t } = useLanguage();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = () => {
    Alert.alert(
      t('auth.logout'),
      t('profile.logoutConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('auth.logout'),
          style: 'destructive',
          onPress: async () => {
            setIsLoggingOut(true);
            try {
              await logout();
            } catch (error) {
              Alert.alert('Error', 'Failed to logout. Please try again.');
            } finally {
              setIsLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  const getRoleBadge = () => {
    if (isAdmin) return { label: 'Administrator', color: '#EF4444' };
    if (isInstructor) return { label: 'Instructor', color: '#F59E0B' };
    if (isStudent) return { label: 'Student', color: '#3B82F6' };
    return { label: 'User', color: '#6B7280' };
  };

  const roleBadge = getRoleBadge();

  const SettingItem = ({
    icon,
    title,
    subtitle,
    onPress,
    rightElement,
    showArrow = true,
    danger = false,
  }: SettingItemProps) => (
    <TouchableOpacity
      style={[styles.settingItem, { backgroundColor: colors.card }]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.settingIcon, { backgroundColor: danger ? '#FEE2E2' : colors.primary + '20' }]}>
        <Text style={[styles.settingIconText, { color: danger ? '#EF4444' : colors.primary }]}>
          {icon}
        </Text>
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingTitle, { color: danger ? '#EF4444' : colors.text }]}>
          {title}
        </Text>
        {subtitle && (
          <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {rightElement || (showArrow && onPress && (
        <Text style={[styles.arrowIcon, { color: colors.textMuted }]}>&gt;</Text>
      ))}
    </TouchableOpacity>
  );

  if (isLoggingOut) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Logging out...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <View style={[styles.profileHeader, { backgroundColor: colors.card }]}>
          <View style={[styles.avatarLarge, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarLargeText}>
              {(user?.firstName?.[0] || user?.username?.[0] || 'U').toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.userName, { color: colors.text }]}>
            {user?.firstName && user?.lastName
              ? `${user.firstName} ${user.lastName}`
              : user?.username || 'User'}
          </Text>
          <Text style={[styles.userEmail, { color: colors.textSecondary }]}>
            {user?.email || 'No email'}
          </Text>
          <View style={[styles.roleBadge, { backgroundColor: roleBadge.color + '20' }]}>
            <Text style={[styles.roleBadgeText, { color: roleBadge.color }]}>
              {roleBadge.label}
            </Text>
          </View>
        </View>

        {/* Account Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            {t('profile.myProfile').toUpperCase()}
          </Text>
          <View style={styles.settingsGroup}>
            <SettingItem
              icon="[U]"
              title={t('profile.editProfile')}
              subtitle=""
              onPress={() => navigation.navigate('EditProfile')}
            />
            <SettingItem
              icon="[K]"
              title={t('profile.changePassword')}
              subtitle=""
              onPress={() => navigation.navigate('ChangePassword')}
            />
            <SettingItem
              icon="[@]"
              title="Change Email"
              subtitle="Update your email address"
              onPress={() => navigation.navigate('ChangeEmail')}
            />
            <SettingItem
              icon="[G]"
              title={t('profile.settings')}
              subtitle=""
              onPress={() => navigation.navigate('Settings')}
            />
          </View>
        </View>

        {/* Appearance Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            APPEARANCE
          </Text>
          <View style={styles.settingsGroup}>
            <SettingItem
              icon="[D]"
              title={t('profile.darkMode')}
              subtitle={isDark ? t('settings.darkModeEnabled') : t('settings.darkModeDisabled')}
              showArrow={false}
              rightElement={
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#fff"
                />
              }
            />
            <SettingItem
              icon="[T]"
              title="Theme"
              subtitle={`Current: ${mode.charAt(0).toUpperCase() + mode.slice(1)}`}
              onPress={() => {
                Alert.alert(
                  'Select Theme',
                  'Choose your preferred theme',
                  [
                    { text: 'Light', onPress: () => setTheme('light') },
                    { text: 'Dark', onPress: () => setTheme('dark') },
                    { text: 'System', onPress: () => setTheme('system') },
                    { text: 'Cancel', style: 'cancel' },
                  ]
                );
              }}
            />
          </View>
        </View>

        {/* Support Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            SUPPORT
          </Text>
          <View style={styles.settingsGroup}>
            <SettingItem
              icon="[?]"
              title="Help & FAQ"
              subtitle="Get help and find answers"
              onPress={() => Alert.alert('Help', 'Visit our website for help and FAQ.')}
            />
            <SettingItem
              icon="[M]"
              title="Contact Support"
              subtitle="Reach out to our support team"
              onPress={() => Alert.alert('Contact', 'Email: support@lms.com')}
            />
            <SettingItem
              icon="[i]"
              title="About"
              subtitle="App version 1.0.0"
              onPress={() => Alert.alert('About', 'LMS Mobile App\nVersion 1.0.0\n\nBuilt with React Native & Expo')}
            />
          </View>
        </View>

        {/* Logout Section */}
        <View style={styles.section}>
          <View style={styles.settingsGroup}>
            <SettingItem
              icon="[X]"
              title={t('auth.logout')}
              subtitle=""
              onPress={handleLogout}
              danger
            />
          </View>
        </View>

        {/* User Info Debug (only in development) */}
        {__DEV__ && (
          <View style={styles.debugSection}>
            <Text style={[styles.debugTitle, { color: colors.textMuted }]}>
              Debug Info
            </Text>
            <Text style={[styles.debugText, { color: colors.textMuted }]}>
              User ID: {user?.id || 'N/A'}
            </Text>
            <Text style={[styles.debugText, { color: colors.textMuted }]}>
              Roles: {user?.roles?.map((r: any) => r.name).join(', ') || 'N/A'}
            </Text>
          </View>
        )}
      </ScrollView>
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
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  profileHeader: {
    alignItems: 'center',
    padding: 24,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarLargeText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
  },
  userName: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    marginBottom: 12,
  },
  roleBadge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 4,
  },
  settingsGroup: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingIconText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  settingSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  arrowIcon: {
    fontSize: 18,
  },
  debugSection: {
    margin: 16,
    padding: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  debugTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  debugText: {
    fontSize: 11,
    marginBottom: 4,
    fontFamily: 'monospace',
  },
});
