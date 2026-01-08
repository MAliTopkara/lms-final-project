import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    Linking,
    Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { contentApi } from '../../services/api';
import API_CONFIG from '../../config/api.config';

type RouteParams = {
    SubmissionsList: {
        contentId: string;
        contentTitle: string;
    };
};

interface Submission {
    id: string;
    userId: string;
    textResponse?: string;
    fileUrl?: string;
    submittedAt: string;
    status: string;
    grade?: number;
    user?: {
        firstName: string;
        lastName: string;
        email: string;
    };
}

export default function SubmissionsListScreen() {
    const navigation = useNavigation();
    const route = useRoute<RouteProp<RouteParams, 'SubmissionsList'>>();
    const { colors } = useTheme();
    const { contentId, contentTitle } = route.params;

    const [submissions, setSubmissions] = useState<Submission[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchSubmissions();
    }, [contentId]);

    const fetchSubmissions = async () => {
        try {
            setIsLoading(true);
            const response = await contentApi.getSubmissions(contentId) as any;
            // Assuming response matches { submissions: [...] } or is array
            setSubmissions(response.submissions || (Array.isArray(response) ? response : []));
        } catch (err: any) {
            console.error('Error fetching submissions:', err);
            setError(err.message || 'Failed to load submissions');
        } finally {
            setIsLoading(false);
        }
    };

    const getAccessibleUrl = (url: string) => {
        if (!url) return '';
        if (url.startsWith('/')) {
            const baseUrl = API_CONFIG.BASE_URL.replace('/api', '');
            return `${baseUrl}${url}`;
        }
        return url;
    };

    const handleOpenFile = (url: string) => {
        const accessibleUrl = getAccessibleUrl(url);
        Linking.openURL(accessibleUrl).catch(() => {
            Alert.alert('Error', 'Could not open file');
        });
    };

    const renderItem = ({ item }: { item: Submission }) => (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.headerRow}>
                <View style={styles.userInfo}>
                    <Ionicons name="person-circle" size={40} color={colors.textMuted} />
                    <View style={{ marginLeft: 10 }}>
                        <Text style={[styles.userName, { color: colors.text }]}>
                            {item.user ? `${item.user.firstName} ${item.user.lastName}` : 'Unknown User'}
                        </Text>
                        <Text style={[styles.userEmail, { color: colors.textMuted, fontSize: 12 }]}>
                            {item.user?.email}
                        </Text>
                        <Text style={[styles.date, { color: colors.textMuted }]}>
                            {new Date(item.submittedAt).toLocaleDateString()} {new Date(item.submittedAt).toLocaleTimeString()}
                        </Text>
                    </View>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: '#D1FAE5' }]}>
                    <Text style={[styles.statusText, { color: '#065F46' }]}>Submitted</Text>
                </View>
            </View>

            <View style={styles.divider} />

            {!!item.textResponse && (
                <View style={styles.responseContainer}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>Response:</Text>
                    <Text style={[styles.responseText, { color: colors.text }]}>{item.textResponse}</Text>
                </View>
            )}

            {item.fileUrl && (
                <TouchableOpacity
                    style={[styles.fileButton, { backgroundColor: colors.background, borderColor: colors.primary }]}
                    onPress={() => handleOpenFile(item.fileUrl!)}
                >
                    <Ionicons name="document-attach" size={20} color={colors.primary} />
                    <Text style={[styles.fileButtonText, { color: colors.primary }]}>View Attachment</Text>
                </TouchableOpacity>
            )}

            {!item.textResponse && !item.fileUrl && (
                <Text style={{ color: colors.textMuted, fontStyle: 'italic' }}>No content submitted</Text>
            )}
        </View>
    );

    if (isLoading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.primary }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1}>Submissions: {contentTitle}</Text>
                <View style={{ width: 40 }} />
            </View>

            {error ? (
                <View style={styles.center}>
                    <Text style={{ color: colors.error }}>{error}</Text>
                    <TouchableOpacity onPress={fetchSubmissions} style={[styles.retryButton, { backgroundColor: colors.primary }]}>
                        <Text style={{ color: '#FFF' }}>Retry</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <FlatList
                    data={submissions}
                    renderItem={renderItem}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.listContent}
                    ListEmptyComponent={
                        <View style={styles.center}>
                            <Text style={{ color: colors.textMuted, marginTop: 50 }}>No submissions yet.</Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF', flex: 1, textAlign: 'center' },
    listContent: { padding: 16 },
    card: { borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5, elevation: 2 },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    userInfo: { flexDirection: 'row', alignItems: 'center' },
    userName: { fontWeight: 'bold', fontSize: 16 },
    userEmail: { fontSize: 12, color: '#666', marginTop: 2 },
    date: { fontSize: 12, marginTop: 2 },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    statusText: { fontSize: 12, fontWeight: 'bold' },
    divider: { height: 1, backgroundColor: 'rgba(0,0,0,0.05)', marginVertical: 12 },
    responseContainer: { marginBottom: 12 },
    label: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
    responseText: { fontSize: 14, lineHeight: 20 },
    fileButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10, borderRadius: 8, borderWidth: 1, marginTop: 8 },
    fileButtonText: { marginLeft: 8, fontWeight: '600' },
    retryButton: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 }
});
