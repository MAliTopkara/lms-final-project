/**
 * Biometric Authentication Service
 * Uses expo-local-authentication for fingerprint/Face ID
 * Uses expo-secure-store for secure credential storage
 */

import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';
const STORED_EMAIL_KEY = 'biometric_email';
const STORED_PASSWORD_KEY = 'biometric_password';

export const BiometricService = {
    /**
     * Check if device supports biometric authentication
     */
    isSupported: async (): Promise<boolean> => {
        try {
            const compatible = await LocalAuthentication.hasHardwareAsync();
            const enrolled = await LocalAuthentication.isEnrolledAsync();
            return compatible && enrolled;
        } catch {
            return false;
        }
    },

    /**
     * Get supported authentication types
     */
    getSupportedTypes: async (): Promise<LocalAuthentication.AuthenticationType[]> => {
        try {
            return await LocalAuthentication.supportedAuthenticationTypesAsync();
        } catch {
            return [];
        }
    },

    /**
     * Check if biometric login is enabled by user
     */
    isEnabled: async (): Promise<boolean> => {
        try {
            const enabled = await AsyncStorage.getItem(BIOMETRIC_ENABLED_KEY);
            return enabled === 'true';
        } catch {
            return false;
        }
    },

    /**
     * Enable biometric login and store credentials securely
     */
    enable: async (email: string, password: string): Promise<void> => {
        await SecureStore.setItemAsync(STORED_EMAIL_KEY, email);
        await SecureStore.setItemAsync(STORED_PASSWORD_KEY, password);
        await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true');
    },

    /**
     * Disable biometric login and clear stored credentials
     */
    disable: async (): Promise<void> => {
        await SecureStore.deleteItemAsync(STORED_EMAIL_KEY);
        await SecureStore.deleteItemAsync(STORED_PASSWORD_KEY);
        await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, 'false');
    },

    /**
     * Get stored credentials (call only after biometric verification!)
     */
    getStoredCredentials: async (): Promise<{ email: string; password: string } | null> => {
        try {
            const email = await SecureStore.getItemAsync(STORED_EMAIL_KEY);
            const password = await SecureStore.getItemAsync(STORED_PASSWORD_KEY);
            if (email && password) {
                return { email, password };
            }
            return null;
        } catch {
            return null;
        }
    },

    /**
     * Legacy setEnabled for compatibility
     */
    setEnabled: async (enabled: boolean): Promise<void> => {
        if (!enabled) {
            await BiometricService.disable();
        } else {
            await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true');
        }
    },

    /**
     * Authenticate using biometrics
     */
    authenticate: async (promptMessage?: string): Promise<{ success: boolean; error?: string }> => {
        try {
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: promptMessage || 'Authenticate to continue',
                disableDeviceFallback: false,
                cancelLabel: 'Cancel',
            });

            if (result.success) {
                return { success: true };
            } else {
                return { success: false, error: result.error || 'Authentication failed' };
            }
        } catch (error: any) {
            return { success: false, error: error.message || 'Authentication error' };
        }
    },

    /**
     * Get human-readable name for auth type
     */
    getAuthTypeName: async (): Promise<string> => {
        const types = await BiometricService.getSupportedTypes();
        if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
            return 'Face ID';
        }
        if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
            return 'Fingerprint';
        }
        if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
            return 'Iris';
        }
        return 'Biometric';
    },
};

export default BiometricService;
