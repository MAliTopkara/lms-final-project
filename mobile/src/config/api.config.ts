/**
 * API Configuration for LMS Mobile App
 *
 * This file contains the API configuration settings.
 * Change the API_URL based on your environment:
 * - For iOS Simulator: 'http://localhost:5000/api'
 * - For Android Emulator: 'http://10.0.2.2:5000/api'
 * - For Physical devices: Use your computer's local network IP (e.g., 'http://192.168.1.100:5000/api')
 * - For Production: Use your production API URL
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Get the API URL from environment or use default based on platform
const getDefaultApiUrl = (): string => {
  // In development, use local network IP
  if (__DEV__) {
    // YOUR LOCAL NETWORK IP - Update this if your IP/WiFi changes!
    // Find it with: ipconfig (Windows) or ifconfig (Mac/Linux)
    const LOCAL_IP = '172.20.10.3';

    return `http://${LOCAL_IP}:5000/api`;
  }

  // Production URL - should be set in app.json extra config
  return 'https://api.lms.example.com/api';
};

// You can override this in app.json under extra.apiUrl
const configuredApiUrl = Constants.expoConfig?.extra?.apiUrl;

export const API_CONFIG = {
  // Base URL for API requests
  BASE_URL: configuredApiUrl || getDefaultApiUrl(),

  // Request timeout in milliseconds
  TIMEOUT: 30000,

  // Retry configuration
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000,

  // Token refresh configuration
  TOKEN_REFRESH_THRESHOLD: 60 * 5, // Refresh token 5 minutes before expiry
};

// Web application URL (for redirecting to web for exams)
export const WEB_APP_URL = __DEV__
  ? 'http://localhost:3000'
  : 'https://lms.example.com';

export default API_CONFIG;
