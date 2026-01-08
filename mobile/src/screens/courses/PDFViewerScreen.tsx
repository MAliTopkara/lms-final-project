import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    TextInput,
    Alert,
    FlatList,
    Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../../contexts/ThemeContext';
import { contentApi } from '../../services/api';
import API_CONFIG from '../../config/api.config';

type RouteParams = {
    PDFViewer: {
        contentId: string;
        title?: string;
        pdfUrl?: string;
    };
};

interface Bookmark {
    id: string;
    page: number;
    title: string;
    createdAt: string;
}

export default function PDFViewerScreen() {
    const navigation = useNavigation<any>();
    const route = useRoute<RouteProp<RouteParams, 'PDFViewer'>>();
    const { colors, isDark } = useTheme();

    const { contentId, title: initialTitle, pdfUrl: initialUrl } = route.params;

    const [pdfUrl, setPdfUrl] = useState<string | null>(initialUrl || null);
    const [title, setTitle] = useState<string>(initialTitle || 'PDF Viewer');
    const [isLoading, setIsLoading] = useState(!initialUrl);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [zoom, setZoom] = useState(100);
    const [showBookmarks, setShowBookmarks] = useState(false);
    const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
    const [showPageInput, setShowPageInput] = useState(false);
    const [pageInputValue, setPageInputValue] = useState('');

    const webViewRef = useRef<WebView>(null);

    // Load bookmarks from storage
    useEffect(() => {
        loadBookmarks();
    }, [contentId]);

    // Fetch PDF URL if not provided
    useEffect(() => {
        if (!initialUrl && contentId) {
            fetchPdfUrl();
        }
    }, [contentId, initialUrl]);

    const loadBookmarks = async () => {
        try {
            const stored = await AsyncStorage.getItem(`pdf_bookmarks_${contentId}`);
            if (stored) {
                setBookmarks(JSON.parse(stored));
            }
        } catch (error) {
            console.error('Error loading bookmarks:', error);
        }
    };

    const saveBookmarks = async (newBookmarks: Bookmark[]) => {
        try {
            await AsyncStorage.setItem(`pdf_bookmarks_${contentId}`, JSON.stringify(newBookmarks));
            setBookmarks(newBookmarks);
        } catch (error) {
            console.error('Error saving bookmarks:', error);
        }
    };

    const fetchPdfUrl = async () => {
        try {
            setIsLoading(true);
            const response = await contentApi.getById(contentId);
            if (response.content?.url) {
                const url = getAccessibleUrl(response.content.url);
                setPdfUrl(url);
                setTitle(response.content.title || 'PDF Viewer');
            } else {
                Alert.alert('Error', 'PDF URL not found');
                navigation.goBack();
            }
        } catch (error) {
            console.error('Error fetching PDF:', error);
            Alert.alert('Error', 'Failed to load PDF');
            navigation.goBack();
        } finally {
            setIsLoading(false);
        }
    };

    const getAccessibleUrl = (url: string): string => {
        if (!url) return '';
        let cleanUrl = url.replace(/&#x2F;/g, '/').replace(/&#x3A;/g, ':').replace(/&amp;/g, '&');
        if (cleanUrl.startsWith('/')) {
            const baseUrl = API_CONFIG.BASE_URL.replace('/api', '');
            return `${baseUrl}${cleanUrl}`;
        }
        return cleanUrl;
    };

    // Zoom controls
    const handleZoomIn = () => {
        const newZoom = Math.min(zoom + 25, 200);
        setZoom(newZoom);
        injectZoom(newZoom);
    };

    const handleZoomOut = () => {
        const newZoom = Math.max(zoom - 25, 50);
        setZoom(newZoom);
        injectZoom(newZoom);
    };

    const injectZoom = (zoomLevel: number) => {
        webViewRef.current?.injectJavaScript(`
            document.body.style.zoom = '${zoomLevel}%';
            true;
        `);
    };

    // Page navigation
    const goToPage = (page: number) => {
        if (page >= 1 && page <= totalPages) {
            setCurrentPage(page);
            webViewRef.current?.injectJavaScript(`
                PDFViewerApplication?.pdfViewer?.scrollPageIntoView({ pageNumber: ${page} });
                true;
            `);
        }
    };

    const handlePageInput = () => {
        const page = parseInt(pageInputValue, 10);
        if (!isNaN(page) && page >= 1 && page <= totalPages) {
            goToPage(page);
            setShowPageInput(false);
            setPageInputValue('');
        } else {
            Alert.alert('Invalid Page', `Please enter a number between 1 and ${totalPages}`);
        }
    };

    // Bookmark management
    const addBookmark = () => {
        const newBookmark: Bookmark = {
            id: Date.now().toString(),
            page: currentPage,
            title: `Page ${currentPage}`,
            createdAt: new Date().toISOString(),
        };

        // Check if already bookmarked
        if (bookmarks.some(b => b.page === currentPage)) {
            Alert.alert('Already Bookmarked', 'This page is already bookmarked');
            return;
        }

        saveBookmarks([...bookmarks, newBookmark]);
        Alert.alert('Bookmark Added', `Page ${currentPage} has been bookmarked`);
    };

    const removeBookmark = (id: string) => {
        const updated = bookmarks.filter(b => b.id !== id);
        saveBookmarks(updated);
    };

    const goToBookmark = (page: number) => {
        goToPage(page);
        setShowBookmarks(false);
    };

    // Mozilla PDF.js Viewer (more reliable than Google Docs)
    const getPdfViewerUrl = (url: string): string => {
        // Try multiple PDF viewers for compatibility
        // Option 1: Mozilla PDF.js viewer (most reliable)
        const pdfJsUrl = `https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(url)}`;
        return pdfJsUrl;
    };

    // Alternative: Direct URL for native viewing
    const getDirectPdfUrl = (url: string): string => {
        return url;
    };

    if (isLoading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.text }]}>Loading PDF...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.primary }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <Text style={styles.headerButtonText}>✕</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
                <TouchableOpacity onPress={addBookmark} style={styles.headerButton}>
                    <Text style={styles.headerButtonText}>🔖</Text>
                </TouchableOpacity>
            </View>

            {/* Toolbar */}
            <View style={[styles.toolbar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                {/* Zoom Controls */}
                <View style={styles.toolGroup}>
                    <TouchableOpacity onPress={handleZoomOut} style={styles.toolButton}>
                        <Text style={[styles.toolButtonText, { color: colors.text }]}>−</Text>
                    </TouchableOpacity>
                    <Text style={[styles.zoomText, { color: colors.text }]}>{zoom}%</Text>
                    <TouchableOpacity onPress={handleZoomIn} style={styles.toolButton}>
                        <Text style={[styles.toolButtonText, { color: colors.text }]}>+</Text>
                    </TouchableOpacity>
                </View>

                {/* Page Navigation */}
                <TouchableOpacity
                    style={styles.pageIndicator}
                    onPress={() => setShowPageInput(true)}
                >
                    <Text style={[styles.pageText, { color: colors.text }]}>
                        Page {currentPage} / {totalPages}
                    </Text>
                </TouchableOpacity>

                {/* Bookmarks */}
                <TouchableOpacity
                    onPress={() => setShowBookmarks(true)}
                    style={[styles.bookmarkButton, { backgroundColor: colors.primary + '20' }]}
                >
                    <Text style={[styles.bookmarkButtonText, { color: colors.primary }]}>
                        📚 {bookmarks.length}
                    </Text>
                </TouchableOpacity>
            </View>

            {/* PDF WebView */}
            {pdfUrl && (
                <WebView
                    ref={webViewRef}
                    source={{ uri: getPdfViewerUrl(pdfUrl) }}
                    style={styles.webview}
                    startInLoadingState
                    renderLoading={() => (
                        <View style={styles.webviewLoading}>
                            <ActivityIndicator size="large" color={colors.primary} />
                        </View>
                    )}
                    onError={(e) => {
                        console.error('WebView error:', e.nativeEvent);
                        Alert.alert('Error', 'Failed to load PDF viewer');
                    }}
                    javaScriptEnabled
                    domStorageEnabled
                    scalesPageToFit
                />
            )}

            {/* Page Navigation Buttons */}
            <View style={[styles.navButtons, { backgroundColor: colors.card }]}>
                <TouchableOpacity
                    onPress={() => goToPage(currentPage - 1)}
                    disabled={currentPage <= 1}
                    style={[
                        styles.navButton,
                        { backgroundColor: colors.primary },
                        currentPage <= 1 && styles.navButtonDisabled
                    ]}
                >
                    <Text style={styles.navButtonText}>◀ Prev</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={() => goToPage(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                    style={[
                        styles.navButton,
                        { backgroundColor: colors.primary },
                        currentPage >= totalPages && styles.navButtonDisabled
                    ]}
                >
                    <Text style={styles.navButtonText}>Next ▶</Text>
                </TouchableOpacity>
            </View>

            {/* Page Input Modal */}
            <Modal visible={showPageInput} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Go to Page</Text>
                        <TextInput
                            style={[styles.pageInput, { color: colors.text, borderColor: colors.border }]}
                            placeholder={`1 - ${totalPages}`}
                            placeholderTextColor={colors.textSecondary}
                            keyboardType="number-pad"
                            value={pageInputValue}
                            onChangeText={setPageInputValue}
                            autoFocus
                        />
                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                onPress={() => setShowPageInput(false)}
                                style={[styles.modalButton, { backgroundColor: colors.border }]}
                            >
                                <Text style={[styles.modalButtonText, { color: colors.text }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handlePageInput}
                                style={[styles.modalButton, { backgroundColor: colors.primary }]}
                            >
                                <Text style={styles.modalButtonText}>Go</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Bookmarks Modal */}
            <Modal visible={showBookmarks} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={[styles.bookmarksModal, { backgroundColor: colors.card }]}>
                        <View style={styles.bookmarksHeader}>
                            <Text style={[styles.bookmarksTitle, { color: colors.text }]}>
                                📚 Bookmarks ({bookmarks.length})
                            </Text>
                            <TouchableOpacity onPress={() => setShowBookmarks(false)}>
                                <Text style={[styles.closeButton, { color: colors.primary }]}>Close</Text>
                            </TouchableOpacity>
                        </View>

                        {bookmarks.length === 0 ? (
                            <View style={styles.emptyBookmarks}>
                                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                                    No bookmarks yet. Tap 🔖 to add one.
                                </Text>
                            </View>
                        ) : (
                            <FlatList
                                data={bookmarks.sort((a, b) => a.page - b.page)}
                                keyExtractor={(item) => item.id}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={[styles.bookmarkItem, { borderBottomColor: colors.border }]}
                                        onPress={() => goToBookmark(item.page)}
                                    >
                                        <View>
                                            <Text style={[styles.bookmarkPage, { color: colors.primary }]}>
                                                Page {item.page}
                                            </Text>
                                            <Text style={[styles.bookmarkDate, { color: colors.textSecondary }]}>
                                                {new Date(item.createdAt).toLocaleDateString()}
                                            </Text>
                                        </View>
                                        <TouchableOpacity onPress={() => removeBookmark(item.id)}>
                                            <Text style={styles.deleteBookmark}>🗑</Text>
                                        </TouchableOpacity>
                                    </TouchableOpacity>
                                )}
                            />
                        )}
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
    loadingText: {
        marginTop: 16,
        fontSize: 16,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 12,
    },
    headerButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerButtonText: {
        color: '#fff',
        fontSize: 20,
    },
    headerTitle: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
        marginHorizontal: 8,
    },
    toolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 8,
        borderBottomWidth: 1,
    },
    toolGroup: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    toolButton: {
        width: 36,
        height: 36,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 18,
        backgroundColor: 'rgba(0,0,0,0.05)',
    },
    toolButtonText: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    zoomText: {
        marginHorizontal: 12,
        fontSize: 14,
        fontWeight: '600',
    },
    pageIndicator: {
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    pageText: {
        fontSize: 14,
    },
    bookmarkButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
    },
    bookmarkButtonText: {
        fontSize: 14,
        fontWeight: '600',
    },
    webview: {
        flex: 1,
    },
    webviewLoading: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
    },
    navButtons: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        padding: 12,
    },
    navButton: {
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 8,
    },
    navButtonDisabled: {
        opacity: 0.5,
    },
    navButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        width: 280,
        padding: 20,
        borderRadius: 12,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 16,
        textAlign: 'center',
    },
    pageInput: {
        borderWidth: 1,
        borderRadius: 8,
        padding: 12,
        fontSize: 18,
        textAlign: 'center',
        marginBottom: 16,
    },
    modalButtons: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    modalButton: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 8,
        marginHorizontal: 4,
    },
    modalButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
    },
    bookmarksModal: {
        width: '90%',
        maxHeight: '70%',
        borderRadius: 12,
        overflow: 'hidden',
    },
    bookmarksHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.1)',
    },
    bookmarksTitle: {
        fontSize: 18,
        fontWeight: '600',
    },
    closeButton: {
        fontSize: 16,
        fontWeight: '600',
    },
    emptyBookmarks: {
        padding: 40,
        alignItems: 'center',
    },
    emptyText: {
        fontSize: 14,
        textAlign: 'center',
    },
    bookmarkItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
    },
    bookmarkPage: {
        fontSize: 16,
        fontWeight: '600',
    },
    bookmarkDate: {
        fontSize: 12,
        marginTop: 4,
    },
    deleteBookmark: {
        fontSize: 20,
    },
});
