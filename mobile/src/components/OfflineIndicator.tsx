/**
 * Offline Indicator Component
 * Shows a banner when device is offline
 */

import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useNetwork } from '../contexts/NetworkContext';
import { useTheme } from '../contexts/ThemeContext';

export const OfflineIndicator: React.FC = () => {
    const { isConnected } = useNetwork();
    const { colors } = useTheme();

    if (isConnected) {
        return null;
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.error }]}>
            <Text style={styles.text}>📡 No Internet Connection</Text>
            <Text style={styles.subtext}>Showing cached data</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingVertical: 8,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    text: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    subtext: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 12,
        marginTop: 2,
    },
});

export default OfflineIndicator;
