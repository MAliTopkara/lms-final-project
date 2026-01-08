import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import { useTheme } from '../../contexts/ThemeContext';
import { contentApi } from '../../services/api';
import API_CONFIG from '../../config/api.config';

type RouteParams = {
    VideoPlayer: {
        contentId: string;
    };
};

export default function VideoPlayerScreen() {
    const navigation = useNavigation<any>();
    const route = useRoute<RouteProp<RouteParams, 'VideoPlayer'>>();
    const { colors } = useTheme();

    const { contentId } = route.params;

    const [videoUrl, setVideoUrl] = useState<string | null>(null);
    const [title, setTitle] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);

    // Reuse accessible URL logic locally
    const getAccessibleUrl = (url: string) => {
        if (!url) return '';

        // Decode HTML entities (simple replace for common ones observed)
        let cleanUrl = url.replace(/&#x2F;/g, '/').replace(/&#x3A;/g, ':').replace(/&amp;/g, '&');

        // Handle relative URLs
        if (cleanUrl.startsWith('/')) {
            const baseUrl = API_CONFIG.BASE_URL.replace('/api', '');
            return `${baseUrl}${cleanUrl}`;
        }

        // Handle localhost URLs
        if (cleanUrl.includes('localhost') || cleanUrl.includes('127.0.0.1')) {
            const match = API_CONFIG.BASE_URL.match(/https?:\/\/([^:]+)/);
            const apiHost = match ? match[1] : null;

            if (apiHost && apiHost !== 'localhost' && apiHost !== '127.0.0.1') {
                return cleanUrl.replace('localhost', apiHost).replace('127.0.0.1', apiHost);
            }
        }
        return cleanUrl;
    };

    useEffect(() => {
        const fetchContent = async () => {
            if (!contentId) {
                Alert.alert('Error', 'No content ID provided');
                navigation.goBack();
                return;
            }

            try {
                setIsLoading(true);
                const response = await contentApi.getById(contentId);
                if (response.content && response.content.url) {
                    const accessible = getAccessibleUrl(response.content.url);
                    console.log('Original Video URL:', response.content.url);
                    console.log('Accessible Video URL:', accessible);
                    setVideoUrl(accessible);
                    setTitle(response.content.title);
                } else {
                    Alert.alert('Error', 'Video URL not found');
                    navigation.goBack();
                }
            } catch (err: any) {
                console.error('Error fetching video:', err);
                Alert.alert('Error', 'Failed to load video');
                navigation.goBack();
            } finally {
                setIsLoading(false);
            }
        };

        fetchContent();
    }, [contentId]);

    if (isLoading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: '#000' }]}>
                <ActivityIndicator size="large" color="#fff" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: '#000' }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeButton}>
                    <Text style={styles.closeText}>Close</Text>
                </TouchableOpacity>
                <Text style={styles.title} numberOfLines={1}>{title}</Text>
                <View style={styles.placeholder} />
            </View>

            {videoUrl ? (
                <WebView
                    source={{ uri: videoUrl }}
                    style={styles.webview}
                    allowsFullscreenVideo
                    javaScriptEnabled
                    domStorageEnabled
                    startInLoadingState
                    renderLoading={() => (
                        <ActivityIndicator size="large" color="#fff" style={styles.errorContainer} />
                    )}
                    onError={(syntheticEvent) => {
                        const { nativeEvent } = syntheticEvent;
                        console.warn('WebView error: ', nativeEvent);
                        Alert.alert('Video Error', 'Could not play video.');
                    }}
                />
            ) : (
                <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>Video not available</Text>
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    closeButton: {
        padding: 8,
    },
    closeText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    title: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        flex: 1,
        textAlign: 'center',
        marginHorizontal: 16,
    },
    placeholder: {
        width: 50,
    },
    webview: {
        flex: 1,
        backgroundColor: '#000',
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    errorText: {
        color: '#fff',
        fontSize: 16,
    },
});
