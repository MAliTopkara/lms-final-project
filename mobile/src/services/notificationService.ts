/**
 * Push Notification Service
 * Handles registration, permissions, and notification display
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PUSH_TOKEN_KEY = 'push_token';

// Configure how notifications behave when app is in foreground
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export const NotificationService = {
    /**
     * Register for push notifications and get the token
     */
    registerForPushNotifications: async (): Promise<string | null> => {
        let token: string | null = null;

        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('default', {
                name: 'default',
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#FF231F7C',
            });
        }

        if (Device.isDevice) {
            const { status: existingStatus } = await Notifications.getPermissionsAsync();
            let finalStatus = existingStatus;

            if (existingStatus !== 'granted') {
                const { status } = await Notifications.requestPermissionsAsync();
                finalStatus = status;
            }

            if (finalStatus !== 'granted') {
                console.log('Push notification permission not granted');
                return null;
            }

            try {
                const projectId = Constants.expoConfig?.extra?.eas?.projectId;
                const tokenData = await Notifications.getExpoPushTokenAsync({
                    projectId,
                });
                token = tokenData.data;

                // Save token locally
                await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
                console.log('Push token:', token);
            } catch (error) {
                console.log('Error getting push token:', error);
            }
        } else {
            console.log('Push notifications require a physical device');
        }

        return token;
    },

    /**
     * Get stored push token
     */
    getStoredToken: async (): Promise<string | null> => {
        try {
            return await AsyncStorage.getItem(PUSH_TOKEN_KEY);
        } catch {
            return null;
        }
    },

    /**
     * Schedule a local notification (for testing)
     */
    scheduleLocalNotification: async (
        title: string,
        body: string,
        seconds: number = 2
    ): Promise<string> => {
        const id = await Notifications.scheduleNotificationAsync({
            content: {
                title,
                body,
                sound: true,
                priority: Notifications.AndroidNotificationPriority.HIGH,
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                seconds,
            },
        });
        return id;
    },

    /**
     * Cancel all scheduled notifications
     */
    cancelAllNotifications: async (): Promise<void> => {
        await Notifications.cancelAllScheduledNotificationsAsync();
    },

    /**
     * Get badge count
     */
    getBadgeCount: async (): Promise<number> => {
        return await Notifications.getBadgeCountAsync();
    },

    /**
     * Set badge count
     */
    setBadgeCount: async (count: number): Promise<void> => {
        await Notifications.setBadgeCountAsync(count);
    },

    /**
     * Add notification received listener
     */
    addNotificationReceivedListener: (
        callback: (notification: Notifications.Notification) => void
    ): Notifications.EventSubscription => {
        return Notifications.addNotificationReceivedListener(callback);
    },

    /**
     * Add notification response listener (when user taps notification)
     */
    addNotificationResponseListener: (
        callback: (response: Notifications.NotificationResponse) => void
    ): Notifications.EventSubscription => {
        return Notifications.addNotificationResponseReceivedListener(callback);
    },
};

export default NotificationService;
