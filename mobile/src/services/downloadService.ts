/**
 * Download Service
 * Download and manage offline content
 */

// Use legacy API for Expo SDK 54+ (new File/Directory API is experimental)
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DOWNLOADS_KEY = 'downloaded_content';
const DOWNLOAD_DIR = FileSystem.documentDirectory + 'downloads/';

export interface DownloadedContent {
    id: string;
    contentId: string;
    title: string;
    type: 'pdf' | 'video' | 'document' | 'image';
    originalUrl: string;
    localPath: string;
    fileSize: number;
    downloadedAt: string;
}

export interface DownloadProgress {
    contentId: string;
    progress: number; // 0-1
    status: 'pending' | 'downloading' | 'completed' | 'failed';
    error?: string;
}

class DownloadService {
    private downloadCallbacks: Map<string, (progress: DownloadProgress) => void> = new Map();

    /**
     * Initialize download directory
     */
    async initialize(): Promise<void> {
        try {
            const dirInfo = await FileSystem.getInfoAsync(DOWNLOAD_DIR);
            if (!dirInfo.exists) {
                await FileSystem.makeDirectoryAsync(DOWNLOAD_DIR, { intermediates: true });
            }
        } catch (error) {
            console.error('Error initializing download directory:', error);
        }
    }

    /**
     * Download content for offline use
     */
    async downloadContent(
        contentId: string,
        title: string,
        url: string,
        type: DownloadedContent['type'],
        onProgress?: (progress: DownloadProgress) => void
    ): Promise<DownloadedContent | null> {
        try {
            await this.initialize();

            // Check if already downloaded
            const existing = await this.getDownloadedContent(contentId);
            if (existing) {
                return existing;
            }

            // Set progress callback
            if (onProgress) {
                this.downloadCallbacks.set(contentId, onProgress);
            }

            // Notify start
            this.notifyProgress(contentId, { contentId, progress: 0, status: 'downloading' });

            // Generate local filename
            const extension = this.getExtension(url, type);
            const localFilename = `${contentId}_${Date.now()}${extension}`;
            const localPath = DOWNLOAD_DIR + localFilename;

            // Download file
            const downloadResumable = FileSystem.createDownloadResumable(
                url,
                localPath,
                {},
                (downloadProgress) => {
                    const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
                    this.notifyProgress(contentId, { contentId, progress, status: 'downloading' });
                }
            );

            const result = await downloadResumable.downloadAsync();

            if (!result) {
                throw new Error('Download failed');
            }

            // Get file info
            const fileInfo = await FileSystem.getInfoAsync(result.uri);
            const fileSize = (fileInfo as any).size || 0;

            // Save to index
            const downloadedContent: DownloadedContent = {
                id: Date.now().toString(),
                contentId,
                title,
                type,
                originalUrl: url,
                localPath: result.uri,
                fileSize,
                downloadedAt: new Date().toISOString(),
            };

            await this.saveToDownloadsIndex(downloadedContent);

            // Notify completion
            this.notifyProgress(contentId, { contentId, progress: 1, status: 'completed' });
            this.downloadCallbacks.delete(contentId);

            return downloadedContent;
        } catch (error: any) {
            console.error('Download error:', error);
            this.notifyProgress(contentId, {
                contentId,
                progress: 0,
                status: 'failed',
                error: error.message || 'Download failed',
            });
            this.downloadCallbacks.delete(contentId);
            return null;
        }
    }

    /**
     * Get downloaded content by contentId
     */
    async getDownloadedContent(contentId: string): Promise<DownloadedContent | null> {
        try {
            const all = await this.getAllDownloads();
            return all.find(d => d.contentId === contentId) || null;
        } catch (error) {
            console.error('Error getting downloaded content:', error);
            return null;
        }
    }

    /**
     * Get all downloaded content
     */
    async getAllDownloads(): Promise<DownloadedContent[]> {
        try {
            const stored = await AsyncStorage.getItem(DOWNLOADS_KEY);
            if (stored) {
                return JSON.parse(stored);
            }
            return [];
        } catch (error) {
            console.error('Error getting all downloads:', error);
            return [];
        }
    }

    /**
     * Delete downloaded content
     */
    async deleteDownload(contentId: string): Promise<void> {
        try {
            const content = await this.getDownloadedContent(contentId);
            if (content) {
                // Delete file
                await FileSystem.deleteAsync(content.localPath, { idempotent: true });

                // Remove from index
                const all = await this.getAllDownloads();
                const filtered = all.filter(d => d.contentId !== contentId);
                await AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(filtered));
            }
        } catch (error) {
            console.error('Error deleting download:', error);
        }
    }

    /**
     * Clear all downloads
     */
    async clearAllDownloads(): Promise<void> {
        try {
            const all = await this.getAllDownloads();
            for (const content of all) {
                await FileSystem.deleteAsync(content.localPath, { idempotent: true });
            }
            await AsyncStorage.removeItem(DOWNLOADS_KEY);
        } catch (error) {
            console.error('Error clearing downloads:', error);
        }
    }

    /**
     * Get total download size
     */
    async getTotalDownloadSize(): Promise<number> {
        const all = await this.getAllDownloads();
        return all.reduce((total, item) => total + item.fileSize, 0);
    }

    /**
     * Format file size for display
     */
    formatFileSize(bytes: number): string {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
        return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
    }

    /**
     * Check if content is downloaded
     */
    async isDownloaded(contentId: string): Promise<boolean> {
        const content = await this.getDownloadedContent(contentId);
        if (content) {
            // Verify file still exists
            const fileInfo = await FileSystem.getInfoAsync(content.localPath);
            return fileInfo.exists;
        }
        return false;
    }

    // Private methods

    private getExtension(url: string, type: DownloadedContent['type']): string {
        // Try to get from URL
        const urlMatch = url.match(/\.([a-zA-Z0-9]+)(\?|$)/);
        if (urlMatch) {
            return '.' + urlMatch[1];
        }

        // Default by type
        switch (type) {
            case 'pdf': return '.pdf';
            case 'video': return '.mp4';
            case 'image': return '.jpg';
            default: return '.bin';
        }
    }

    private async saveToDownloadsIndex(content: DownloadedContent): Promise<void> {
        try {
            const all = await this.getAllDownloads();
            all.push(content);
            await AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(all));
        } catch (error) {
            console.error('Error saving to downloads index:', error);
        }
    }

    private notifyProgress(contentId: string, progress: DownloadProgress): void {
        const callback = this.downloadCallbacks.get(contentId);
        if (callback) {
            callback(progress);
        }
    }
}

// Export singleton instance
export const downloadService = new DownloadService();

export default DownloadService;
