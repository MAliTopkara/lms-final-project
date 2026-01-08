/**
 * Cache Service for Offline Mode
 * Stores data in AsyncStorage for offline access
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = '@cache_';
const CACHE_EXPIRY_KEY = '@cache_expiry_';
const DEFAULT_CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

export interface CacheOptions {
    expiryMs?: number;
}

export const CacheService = {
    /**
     * Store data in cache with optional expiry
     */
    set: async <T>(key: string, data: T, options?: CacheOptions): Promise<void> => {
        try {
            const cacheKey = CACHE_PREFIX + key;
            const expiryKey = CACHE_EXPIRY_KEY + key;
            const expiryMs = options?.expiryMs || DEFAULT_CACHE_DURATION;
            const expiryTime = Date.now() + expiryMs;

            await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
            await AsyncStorage.setItem(expiryKey, expiryTime.toString());
        } catch (error) {
            console.error('Cache set error:', error);
        }
    },

    /**
     * Get data from cache (returns null if expired or not found)
     */
    get: async <T>(key: string): Promise<T | null> => {
        try {
            const cacheKey = CACHE_PREFIX + key;
            const expiryKey = CACHE_EXPIRY_KEY + key;

            // Check expiry
            const expiryStr = await AsyncStorage.getItem(expiryKey);
            if (expiryStr) {
                const expiryTime = parseInt(expiryStr, 10);
                if (Date.now() > expiryTime) {
                    // Cache expired, remove it
                    await CacheService.remove(key);
                    return null;
                }
            }

            // Get cached data
            const dataStr = await AsyncStorage.getItem(cacheKey);
            if (dataStr) {
                return JSON.parse(dataStr) as T;
            }
            return null;
        } catch (error) {
            console.error('Cache get error:', error);
            return null;
        }
    },

    /**
     * Remove item from cache
     */
    remove: async (key: string): Promise<void> => {
        try {
            const cacheKey = CACHE_PREFIX + key;
            const expiryKey = CACHE_EXPIRY_KEY + key;
            await AsyncStorage.multiRemove([cacheKey, expiryKey]);
        } catch (error) {
            console.error('Cache remove error:', error);
        }
    },

    /**
     * Clear all cache
     */
    clearAll: async (): Promise<void> => {
        try {
            const keys = await AsyncStorage.getAllKeys();
            const cacheKeys = keys.filter(
                (k) => k.startsWith(CACHE_PREFIX) || k.startsWith(CACHE_EXPIRY_KEY)
            );
            await AsyncStorage.multiRemove(cacheKeys);
        } catch (error) {
            console.error('Cache clear error:', error);
        }
    },

    /**
     * Get data, falling back to cache if fetch fails
     */
    getWithFallback: async <T>(
        key: string,
        fetchFn: () => Promise<T>,
        options?: CacheOptions
    ): Promise<{ data: T | null; fromCache: boolean }> => {
        try {
            // Try to fetch fresh data
            const freshData = await fetchFn();
            // Cache the fresh data
            await CacheService.set(key, freshData, options);
            return { data: freshData, fromCache: false };
        } catch {
            // Fetch failed, try cache
            const cachedData = await CacheService.get<T>(key);
            if (cachedData) {
                return { data: cachedData, fromCache: true };
            }
            return { data: null, fromCache: true };
        }
    },
};

// Cache keys constants
export const CACHE_KEYS = {
    COURSES: 'courses',
    MY_COURSES: 'my_courses',
    USER_PROFILE: 'user_profile',
    EXAMS: 'exams',
};

export default CacheService;
