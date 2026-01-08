import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';

// Theme types
type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeColors {
  // Primary colors
  primary: string;
  primaryLight: string;
  primaryDark: string;

  // Background colors
  background: string;
  surface: string;
  card: string;

  // Text colors
  text: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  // Border colors
  border: string;
  borderLight: string;

  // Status colors
  success: string;
  error: string;
  warning: string;
  info: string;

  // Interactive
  link: string;
  disabled: string;
  placeholder: string;

  // Specific UI elements
  inputBackground: string;
  buttonPrimary: string;
  buttonSecondary: string;
  tabBar: string;
  tabBarInactive: string;
  shadow: string;
}

interface ThemeContextType {
  mode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  colors: ThemeColors;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  isDark: boolean;
}

interface ThemeProviderProps {
  children: ReactNode;
}

// Light theme colors
const lightColors: ThemeColors = {
  // Primary colors
  primary: '#3B82F6',
  primaryLight: '#60A5FA',
  primaryDark: '#2563EB',

  // Background colors
  background: '#F9FAFB',
  surface: '#FFFFFF',
  card: '#FFFFFF',

  // Text colors
  text: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#9CA3AF',
  textInverse: '#FFFFFF',

  // Border colors
  border: '#E5E7EB',
  borderLight: '#F3F4F6',

  // Status colors
  success: '#10B981',
  error: '#EF4444',
  warning: '#F59E0B',
  info: '#3B82F6',

  // Interactive
  link: '#3B82F6',
  disabled: '#D1D5DB',
  placeholder: '#9CA3AF',

  // Specific UI elements
  inputBackground: '#F9FAFB',
  buttonPrimary: '#3B82F6',
  buttonSecondary: '#6B7280',
  tabBar: '#FFFFFF',
  tabBarInactive: '#9CA3AF',
  shadow: 'rgba(0, 0, 0, 0.1)',
};

// Dark theme colors
const darkColors: ThemeColors = {
  // Primary colors
  primary: '#60A5FA',
  primaryLight: '#93C5FD',
  primaryDark: '#3B82F6',

  // Background colors
  background: '#111827',
  surface: '#1F2937',
  card: '#1F2937',

  // Text colors
  text: '#F9FAFB',
  textSecondary: '#D1D5DB',
  textMuted: '#6B7280',
  textInverse: '#111827',

  // Border colors
  border: '#374151',
  borderLight: '#4B5563',

  // Status colors
  success: '#34D399',
  error: '#F87171',
  warning: '#FBBF24',
  info: '#60A5FA',

  // Interactive
  link: '#60A5FA',
  disabled: '#4B5563',
  placeholder: '#6B7280',

  // Specific UI elements
  inputBackground: '#374151',
  buttonPrimary: '#3B82F6',
  buttonSecondary: '#4B5563',
  tabBar: '#1F2937',
  tabBarInactive: '#6B7280',
  shadow: 'rgba(0, 0, 0, 0.3)',
};

// Storage key
const THEME_STORAGE_KEY = 'theme_mode';

// Create context
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: ThemeProviderProps) {
  const systemColorScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');
  const [isInitialized, setIsInitialized] = useState(false);

  // Load saved theme preference
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme && ['light', 'dark', 'system'].includes(savedTheme)) {
          setMode(savedTheme as ThemeMode);
        }
      } catch (error) {
        console.error('Error loading theme:', error);
      } finally {
        setIsInitialized(true);
      }
    };

    loadTheme();
  }, []);

  // Resolve the actual theme based on mode
  const resolvedTheme: 'light' | 'dark' =
    mode === 'system'
      ? (systemColorScheme || 'light')
      : mode;

  const isDark = resolvedTheme === 'dark';
  const colors = isDark ? darkColors : lightColors;

  // Set theme mode
  const setTheme = useCallback(async (newMode: ThemeMode) => {
    setMode(newMode);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newMode);
    } catch (error) {
      console.error('Error saving theme:', error);
    }
  }, []);

  // Toggle between light and dark (skips system)
  const toggleTheme = useCallback(() => {
    const newMode = isDark ? 'light' : 'dark';
    setTheme(newMode);
  }, [isDark, setTheme]);

  // Don't render until theme is loaded
  if (!isInitialized) {
    return null;
  }

  return (
    <ThemeContext.Provider
      value={{
        mode,
        resolvedTheme,
        colors,
        setTheme,
        toggleTheme,
        isDark,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// Hook to use theme context
export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

// Helper hook to get colors directly
export function useColors() {
  const { colors } = useTheme();
  return colors;
}

export default ThemeContext;
