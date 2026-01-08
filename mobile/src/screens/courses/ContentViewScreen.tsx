import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Linking,
    Alert,
    TextInput,
    KeyboardAvoidingView,
    Platform,
    Modal,
    FlatList,
    Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import { Video, ResizeMode } from 'expo-av';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { contentApi } from '../../services/api';
import API_CONFIG from '../../config/api.config';
import { downloadService, DownloadProgress } from '../../services/downloadService';
import { notesService, Note } from '../../services/notesService';
import { progressTrackingService } from '../../services/progressTrackingService';

type RouteParams = {
    ContentView: {
        contentId: string;
    };
};

interface ContentData {
    id: string;
    title: string;
    type: string;
    url?: string;
    content?: string;
    description?: string;
    duration?: number;
    requiresSubmission?: boolean;
    userProgress?: any;
    userSubmission?: any;
}

export default function ContentViewScreen() {
    const navigation = useNavigation<any>();
    const route = useRoute<RouteProp<RouteParams, 'ContentView'>>();
    const { colors } = useTheme();
    const { user, isInstructor, isAdmin } = useAuth();

    const isCreator = isInstructor || isAdmin;

    const { contentId } = route.params;

    const [content, setContent] = useState<ContentData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [isCompleted, setIsCompleted] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Submission state
    const [submissionText, setSubmissionText] = useState('');
    const [selectedFile, setSelectedFile] = useState<any>(null);

    // New features state
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadProgress, setDownloadProgress] = useState(0);
    const [isDownloaded, setIsDownloaded] = useState(false);
    const [showNotesModal, setShowNotesModal] = useState(false);
    const [notes, setNotes] = useState<Note[]>([]);
    const [newNoteText, setNewNoteText] = useState('');
    const [savedProgress, setSavedProgress] = useState<number | null>(null);

    useEffect(() => {
        const fetchContent = async () => {
            try {
                setIsLoading(true);
                const response = await contentApi.getById(contentId);
                setContent(response.content);

                // Check if progress or submission exists
                const hasProgress = (response as any).userProgress && ((response as any).userProgress.status === 'completed' || (response as any).userProgress.progress === 100);
                const hasSubmission = (response as any).userSubmission && (response as any).userSubmission.status !== 'pending';

                if (hasProgress || hasSubmission) {
                    setIsCompleted(true);
                }

                // Load additional features
                const downloaded = await downloadService.isDownloaded(contentId);
                setIsDownloaded(downloaded);

                const contentNotes = await notesService.getNotesForContent(contentId);
                setNotes(contentNotes);

                const progress = await progressTrackingService.getProgress(contentId);
                if (progress) {
                    setSavedProgress(progress.position);
                }
            } catch (err: any) {
                console.error('Error fetching content:', err);
                setError(err.message || 'Failed to load content');
            } finally {
                setIsLoading(false);
            }
        };

        fetchContent();
    }, [contentId]);

    // Download content for offline use
    const handleDownload = async () => {
        if (!content || !content.url || isDownloading) return;

        setIsDownloading(true);
        setDownloadProgress(0);

        const contentType = content.type === 'pdf' ? 'pdf' :
            content.type === 'video' ? 'video' : 'document';

        const result = await downloadService.downloadContent(
            contentId,
            content.title,
            getAccessibleUrl(content.url),
            contentType,
            (progress) => {
                setDownloadProgress(progress.progress);
                if (progress.status === 'completed') {
                    setIsDownloaded(true);
                    Alert.alert('✅ Download Complete', `${content.title} has been saved for offline use.`);
                } else if (progress.status === 'failed') {
                    Alert.alert('❌ Download Failed', progress.error || 'Could not download content.');
                }
            }
        );

        setIsDownloading(false);
    };

    // Add a note
    const handleAddNote = async () => {
        if (!newNoteText.trim() || !content) return;

        try {
            const note = await notesService.addNote(contentId, newNoteText.trim(), {
                contentTitle: content.title,
            });
            setNotes([note, ...notes]);
            setNewNoteText('');
            Alert.alert('✅ Note Saved', 'Your note has been added.');
        } catch (err) {
            Alert.alert('Error', 'Failed to save note.');
        }
    };

    // Delete a note
    const handleDeleteNote = async (noteId: string) => {
        Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    await notesService.deleteNote(contentId, noteId);
                    setNotes(notes.filter(n => n.id !== noteId));
                },
            },
        ]);
    };

    const getAccessibleUrl = (url: string) => {
        if (!url) return '';

        // Decode HTML entities
        let cleanUrl = url.replace(/&#x2F;/g, '/').replace(/&#x3A;/g, ':').replace(/&amp;/g, '&');

        if (cleanUrl.startsWith('/')) {
            const baseUrl = API_CONFIG.BASE_URL.replace('/api', '');
            return `${baseUrl}${cleanUrl}`;
        }
        if (cleanUrl.includes('localhost') || cleanUrl.includes('127.0.0.1')) {
            const match = API_CONFIG.BASE_URL.match(/https?:\/\/([^:]+)/);
            const apiHost = match ? match[1] : null;
            if (apiHost && apiHost !== 'localhost' && apiHost !== '127.0.0.1') {
                return cleanUrl.replace('localhost', apiHost).replace('127.0.0.1', apiHost);
            }
        }
        return cleanUrl;
    };

    const handleOpenExternal = () => {
        if (content?.url) {
            const accessibleUrl = getAccessibleUrl(content.url);
            Linking.openURL(accessibleUrl).catch(() => {
                Alert.alert('Error', 'Could not open link');
            });
        }
    };

    const handleSelectFile = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: true,
            });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                const file = result.assets[0];
                setSelectedFile({
                    uri: file.uri,
                    name: file.name,
                    mimeType: file.mimeType || 'application/octet-stream',
                    size: file.size
                });
            }
        } catch (err) {
            Alert.alert('Error', 'Failed to pick file');
        }
    };

    const handleComplete = async (isSubmission = false) => {
        if (!content) return;

        // Prevent instructors from submitting check
        if (isCreator && isSubmission) {
            Alert.alert('Info', 'Instructors cannot submit assignments.');
            return;
        }

        if (isSubmission && !submissionText.trim() && !selectedFile) {
            Alert.alert('Error', 'Please enter text or select a file to submit.');
            return;
        }

        setSubmitting(true);
        try {
            let fileUrl = null;
            if (isSubmission && selectedFile) {
                const uploadRes = await contentApi.uploadFile({
                    uri: selectedFile.uri,
                    name: selectedFile.name,
                    type: selectedFile.mimeType,
                });
                fileUrl = uploadRes.url;
            }

            // Call complete API
            await contentApi.complete(content.id, isSubmission ? {
                submissionText: submissionText,
                submissionFileUrl: fileUrl
            } : undefined);

            setIsCompleted(true);

            if (isSubmission) {
                Alert.alert('Success', 'Assignment submitted successfully!');
            } else {
                // Removed success alert for simple completion to be less intrusive, or keep it short
            }
            // Optional: navigate back or stay
            // navigation.goBack(); 

        } catch (error: any) {
            console.error('Completion error:', error);
            Alert.alert('Error', error.message || 'Failed to complete content');
        } finally {
            setSubmitting(false);
        }
    };

    const getTypeLabel = (type: string) => {
        const labels: Record<string, string> = {
            video: 'Video',
            pdf: 'PDF Document',
            document: 'Document',
            external_link: 'External Link',
            embed: 'Embedded Content',
            scorm: 'SCORM Package',
            h5p: 'Interactive Content',
            text: 'Text / Assignment'
        };
        return labels[type] || type;
    };

    // Check if URL is embeddable (YouTube, Vimeo, etc.)
    const isEmbeddableUrl = (url: string): boolean => {
        if (!url) return false;
        const embedPatterns = [
            /youtube\.com/i,
            /youtu\.be/i,
            /vimeo\.com/i,
            /dailymotion\.com/i,
            /player\./i,
            /embed/i
        ];
        return embedPatterns.some(pattern => pattern.test(url));
    };

    const renderMedia = () => {
        if (!content) return null;

        const accessibleUrl = content.url ? getAccessibleUrl(content.url) : '';

        if (content.type === 'video' || content.type === 'embed') {
            // Use WebView for embeddable URLs (YouTube, Vimeo, etc.)
            if (isEmbeddableUrl(content.url || '')) {
                return (
                    <View style={styles.mediaContainer}>
                        <WebView
                            source={{ uri: accessibleUrl }}
                            style={styles.webview}
                            startInLoadingState
                            allowsFullscreenVideo
                            javaScriptEnabled
                            domStorageEnabled
                            renderLoading={() => (
                                <ActivityIndicator size="large" color={colors.primary} style={styles.webviewLoading} />
                            )}
                            onError={(e) => console.log('WebView Error', e.nativeEvent)}
                        />
                    </View>
                );
            }

            // Use native Video player for local/server MP4 files
            return (
                <View style={styles.mediaContainer}>
                    <Video
                        source={{ uri: accessibleUrl }}
                        style={styles.webview}
                        useNativeControls
                        resizeMode={ResizeMode.CONTAIN}
                        shouldPlay={false}
                        isLooping={false}
                        onError={(error) => {
                            console.log('Video Error:', error);
                            Alert.alert('Video Error', 'Could not play this video. The format may not be supported.');
                        }}
                    />
                </View>
            );
        }

        if (content.type === 'image') { // If implemented
            // return <Image ... />
        }

        // For PDF or External Link, show a nice card
        if (content.type === 'pdf' || content.type === 'external_link') {
            return (
                <View style={[styles.linkCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Ionicons
                        name={content.type === 'pdf' ? "document-text" : "link"}
                        size={40}
                        color={colors.primary}
                    />
                    <Text style={[styles.linkUrl, { color: colors.text }]} numberOfLines={1}>
                        {content.url}
                    </Text>
                    <TouchableOpacity
                        style={[styles.openButton, { backgroundColor: colors.primary }]}
                        onPress={handleOpenExternal}
                    >
                        <Text style={styles.openButtonText}>
                            {content.type === 'pdf' ? 'Open PDF' : 'Visit Link'}
                        </Text>
                    </TouchableOpacity>
                </View>
            );
        }

        return null;
    };

    // Render content toolbar
    const renderToolbar = () => (
        <View style={[styles.toolbar, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Download Button */}
            <TouchableOpacity
                style={[styles.toolbarButton, isDownloaded && styles.toolbarButtonActive]}
                onPress={handleDownload}
                disabled={isDownloading || !content?.url}
            >
                {isDownloading ? (
                    <View style={styles.downloadProgress}>
                        <ActivityIndicator size="small" color={colors.primary} />
                        <Text style={[styles.progressText, { color: colors.primary }]}>
                            {Math.round(downloadProgress * 100)}%
                        </Text>
                    </View>
                ) : (
                    <>
                        <Text style={[styles.toolbarIcon, { color: isDownloaded ? colors.success : colors.text }]}>
                            {isDownloaded ? '✓' : '↓'}
                        </Text>
                        <Text style={[styles.toolbarLabel, { color: isDownloaded ? colors.success : colors.text }]}>
                            {isDownloaded ? 'Downloaded' : 'Download'}
                        </Text>
                    </>
                )}
            </TouchableOpacity>

            {/* Notes Button */}
            <TouchableOpacity
                style={styles.toolbarButton}
                onPress={() => setShowNotesModal(true)}
            >
                <Text style={[styles.toolbarIcon, { color: colors.text }]}>📝</Text>
                <Text style={[styles.toolbarLabel, { color: colors.text }]}>
                    Notes {notes.length > 0 ? `(${notes.length})` : ''}
                </Text>
            </TouchableOpacity>

            {/* PDF Viewer (for PDF content) */}
            {content?.type === 'pdf' && content?.url && (
                <TouchableOpacity
                    style={styles.toolbarButton}
                    onPress={() => {
                        const pdfUrl = getAccessibleUrl(content.url!);
                        // Open in external browser for best compatibility
                        Linking.openURL(pdfUrl).catch(() => {
                            Alert.alert('Error', 'Could not open PDF');
                        });
                    }}
                >
                    <Text style={[styles.toolbarIcon, { color: colors.text }]}>📄</Text>
                    <Text style={[styles.toolbarLabel, { color: colors.text }]}>Open PDF</Text>
                </TouchableOpacity>
            )}
        </View>
    );

    if (isLoading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            </SafeAreaView>
        );
    }

    if (error || !content) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.errorContainer}>
                    <Text style={[styles.errorText, { color: colors.error }]}>{error || 'Content not found'}</Text>
                    <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.primary }]} onPress={() => navigation.goBack()}>
                        <Text style={styles.backButtonText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.primary }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack}>
                    <Ionicons name="arrow-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1}>{content.title}</Text>
                <View style={styles.headerBack} />
            </View>

            {/* Content Toolbar */}
            {renderToolbar()}

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                <ScrollView contentContainerStyle={styles.scrollContent}>

                    {/* Media Section (Video, etc) */}
                    {content.url && renderMedia()}

                    <View style={styles.bodyContainer}>
                        {/* Title & Meta */}
                        <Text style={[styles.contentTitle, { color: colors.text }]}>{content.title}</Text>
                        <View style={styles.metaRow}>
                            <View style={[styles.badge, { backgroundColor: colors.card }]}>
                                <Text style={[styles.badgeText, { color: colors.primary }]}>{getTypeLabel(content.type)}</Text>
                            </View>
                            {!!content.duration && (
                                <Text style={[styles.metaText, { color: colors.textMuted }]}>
                                    <Ionicons name="time-outline" size={14} /> {content.duration} min
                                </Text>
                            )}
                        </View>

                        {/* Instructor Actions */}
                        {isCreator && (
                            <TouchableOpacity
                                style={[styles.submitButton, { backgroundColor: colors.primary, marginBottom: 20 }]}
                                onPress={() => navigation.navigate('SubmissionsList', { contentId: content.id, contentTitle: content.title })}
                            >
                                <Ionicons name="list" size={20} color="#FFF" style={{ marginRight: 8 }} />
                                <Text style={styles.submitButtonText}>View Student Submissions</Text>
                            </TouchableOpacity>
                        )}

                        {/* Description / Text Content */}
                        {(!!content.description || !!content.content) && (
                            <View style={[styles.descriptionBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.descriptionText, { color: colors.text }]}>
                                    {content.description || content.content}
                                </Text>
                            </View>
                        )}

                        {/* Submission Section */}
                        {content.requiresSubmission && !isCompleted && !isCreator && (
                            <View style={[styles.submissionContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.sectionTitle, { color: colors.primary }]}>Your Assignment</Text>
                                <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
                                    Please submit your response to complete this lesson.
                                </Text>

                                {/* File Upload */}
                                <Text style={[styles.label, { color: colors.text }]}>Attachment (Optional)</Text>
                                <TouchableOpacity
                                    style={[styles.fileButton, { borderColor: colors.border, backgroundColor: colors.background }]}
                                    onPress={handleSelectFile}
                                >
                                    <Ionicons name={selectedFile ? "document" : "cloud-upload-outline"} size={24} color={colors.text} />
                                    <Text style={[styles.fileButtonText, { color: colors.text }]} numberOfLines={1}>
                                        {selectedFile ? selectedFile.name : 'Choose specific file...'}
                                    </Text>
                                    {selectedFile && (
                                        <TouchableOpacity onPress={() => setSelectedFile(null)}>
                                            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                                        </TouchableOpacity>
                                    )}
                                </TouchableOpacity>

                                {/* Text Input */}
                                <Text style={[styles.label, { color: colors.text, marginTop: 15 }]}>Your Answer</Text>
                                <TextInput
                                    style={[styles.textInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                    value={submissionText}
                                    onChangeText={setSubmissionText}
                                    placeholder="Type your answer here..."
                                    placeholderTextColor={colors.textMuted}
                                    multiline
                                    numberOfLines={4}
                                    textAlignVertical="top"
                                />

                                <TouchableOpacity
                                    style={[styles.submitButton, { backgroundColor: colors.primary, opacity: submitting ? 0.7 : 1 }]}
                                    onPress={() => handleComplete(true)} // isSubmission = true
                                    disabled={submitting}
                                >
                                    {submitting ? (
                                        <ActivityIndicator color="#FFF" />
                                    ) : (
                                        <Text style={styles.submitButtonText}>Submit Assignment</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        )}

                        {/* Completion Section (For non-submission content) */}
                        {!content.requiresSubmission && !isCompleted && !isCreator && (
                            <TouchableOpacity
                                style={[styles.completeButton, { backgroundColor: colors.success || '#10B981', opacity: submitting ? 0.7 : 1 }]}
                                onPress={() => handleComplete(false)} // isSubmission = false
                                disabled={submitting}
                            >
                                {submitting ? <ActivityIndicator color="#FFF" /> : (
                                    <Text style={styles.completeButtonText}>Mark as Complete</Text>
                                )}
                            </TouchableOpacity>
                        )}

                        {/* Completed State */}
                        {isCompleted && (
                            <View style={styles.completedContainer}>
                                <View style={[styles.checkCircle, { backgroundColor: '#D1FAE5' }]}>
                                    <Ionicons name="checkmark-circle" size={40} color="#10B981" />
                                </View>
                                <Text style={styles.completedTitle}>Completed!</Text>
                                <Text style={styles.completedSubtitle}>You have finished this lesson.</Text>
                            </View>
                        )}

                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* Notes Modal */}
            <Modal visible={showNotesModal} transparent animationType="slide">
                <TouchableOpacity
                    style={styles.notesModalOverlay}
                    activeOpacity={1}
                    onPress={() => {
                        Keyboard.dismiss();
                    }}
                >
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                        style={styles.notesKeyboardView}
                    >
                        <TouchableOpacity
                            activeOpacity={1}
                            style={[styles.notesModalContent, { backgroundColor: colors.card }]}
                            onPress={(e) => e.stopPropagation()}
                        >
                            <View style={styles.notesHeader}>
                                <Text style={[styles.notesTitle, { color: colors.text }]}>📝 Notes</Text>
                                <TouchableOpacity onPress={() => {
                                    Keyboard.dismiss();
                                    setShowNotesModal(false);
                                }}>
                                    <Text style={[styles.notesCloseBtn, { color: colors.primary }]}>Close</Text>
                                </TouchableOpacity>
                            </View>

                            {/* Add Note Input - AT TOP */}
                            <View style={styles.noteInputRow}>
                                <TextInput
                                    style={[styles.noteInput, { color: colors.text, backgroundColor: colors.background, borderColor: colors.border }]}
                                    placeholder="Add a note..."
                                    placeholderTextColor={colors.textMuted}
                                    value={newNoteText}
                                    onChangeText={setNewNoteText}
                                    returnKeyType="done"
                                    blurOnSubmit={true}
                                    onSubmitEditing={() => {
                                        if (newNoteText.trim()) {
                                            handleAddNote();
                                        }
                                        Keyboard.dismiss();
                                    }}
                                />
                                <TouchableOpacity
                                    style={[styles.addNoteBtn, { backgroundColor: colors.primary }]}
                                    onPress={() => {
                                        handleAddNote();
                                        Keyboard.dismiss();
                                    }}
                                >
                                    <Text style={styles.addNoteBtnText}>Add</Text>
                                </TouchableOpacity>
                            </View>

                            {/* Notes List */}
                            {notes.length === 0 ? (
                                <View style={styles.emptyNotes}>
                                    <Text style={[styles.emptyNotesText, { color: colors.textMuted }]}>
                                        No notes yet. Add your first note!
                                    </Text>
                                </View>
                            ) : (
                                <FlatList
                                    data={notes}
                                    keyExtractor={(item) => item.id}
                                    style={{ maxHeight: 300 }}
                                    keyboardShouldPersistTaps="handled"
                                    renderItem={({ item }) => (
                                        <View style={[styles.noteItem, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                            <Text style={[styles.noteText, { color: colors.text }]}>{item.text}</Text>
                                            <Text style={[styles.noteDate, { color: colors.textMuted }]}>
                                                {new Date(item.createdAt).toLocaleDateString()}
                                            </Text>
                                            <TouchableOpacity
                                                style={styles.noteDeleteBtn}
                                                onPress={() => handleDeleteNote(item.id)}
                                            >
                                                <Text style={{ color: colors.error }}>🗑</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                />
                            )}
                        </TouchableOpacity>
                    </KeyboardAvoidingView>
                </TouchableOpacity>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { flexGrow: 1, paddingBottom: 40 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
    errorText: { marginBottom: 20, fontSize: 16 },
    webviewLoading: { position: 'absolute', alignSelf: 'center', top: '40%' },

    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
    headerBack: { width: 40, alignItems: 'center' },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF', flex: 1, textAlign: 'center' },

    mediaContainer: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
    webview: { flex: 1 },

    bodyContainer: { padding: 20 },
    contentTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 10 },
    metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginRight: 10 },
    badgeText: { fontSize: 12, fontWeight: 'bold' },
    metaText: { fontSize: 14 },

    descriptionBox: { padding: 16, borderRadius: 12, borderWidth: 1, marginBottom: 24 },
    descriptionText: { fontSize: 16, lineHeight: 24 },

    linkCard: { padding: 20, borderRadius: 12, borderWidth: 1, alignItems: 'center', marginBottom: 24 },
    linkUrl: { marginVertical: 10, fontSize: 16 },
    openButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
    openButtonText: { color: '#FFF', fontWeight: '600' },
    backButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
    backButtonText: { color: '#FFF', fontWeight: '600' },

    submissionContainer: { padding: 20, borderRadius: 16, borderWidth: 1, marginTop: 10 },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
    sectionSubtitle: { fontSize: 14, marginBottom: 20 },
    label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
    textInput: { height: 120, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16, textAlignVertical: 'top', marginBottom: 16 },
    fileButton: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', marginBottom: 24, justifyContent: 'center' },
    fileButtonText: { marginLeft: 10, fontSize: 16, fontWeight: '500' },

    submitButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 12, marginTop: 10 },
    submitButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },

    completeButton: { marginHorizontal: 20, marginTop: 10, paddingVertical: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    completeButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },

    // Completed View Styles
    completedContainer: { padding: 30, alignItems: 'center', justifyContent: 'center' },
    checkCircle: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
    completedTitle: { fontSize: 24, fontWeight: 'bold', marginBottom: 8, color: '#10B981' },
    completedSubtitle: { fontSize: 16, color: '#666', textAlign: 'center' },

    videoContainer: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
    video: { flex: 1 },

    // Toolbar Styles
    toolbar: { flexDirection: 'row', justifyContent: 'space-around', padding: 12, borderBottomWidth: 1 },
    toolbarButton: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
    toolbarButtonActive: { opacity: 0.7 },
    toolbarIcon: { fontSize: 24, marginBottom: 4 },
    toolbarLabel: { fontSize: 12, fontWeight: '500' },
    downloadProgress: { alignItems: 'center' },
    progressText: { fontSize: 12, fontWeight: '600', marginTop: 4 },

    // Notes Modal Styles  
    notesModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    notesKeyboardView: { justifyContent: 'flex-end' },
    notesModalContent: { maxHeight: '80%', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
    notesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    notesTitle: { fontSize: 20, fontWeight: 'bold' },
    notesCloseBtn: { fontSize: 16, fontWeight: '600' },
    noteInputRow: { flexDirection: 'row', marginBottom: 16 },
    noteInput: { flex: 1, borderWidth: 1, borderRadius: 8, padding: 12, marginRight: 8, height: 44 },
    addNoteBtn: { paddingHorizontal: 16, borderRadius: 8, justifyContent: 'center' },
    addNoteBtnText: { color: '#FFF', fontWeight: '600' },
    noteItem: { padding: 12, borderRadius: 8, marginBottom: 8, borderWidth: 1 },
    noteText: { fontSize: 14, marginBottom: 8 },
    noteDate: { fontSize: 12 },
    noteDeleteBtn: { position: 'absolute', right: 8, top: 8 },
    emptyNotes: { padding: 40, alignItems: 'center' },
    emptyNotesText: { fontSize: 14, textAlign: 'center' },
});
