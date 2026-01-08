/**
 * Progress Tracking Service
 * Saves and retrieves video/content playback positions
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const PROGRESS_KEY_PREFIX = 'content_progress_';
const ALL_PROGRESS_KEY = 'all_content_progress';

export interface ContentProgress {
    contentId: string;
    position: number; // seconds for video, page for PDF
    duration: number; // total seconds for video, total pages for PDF
    percentage: number; // 0-100
    type: 'video' | 'pdf' | 'document';
    lastUpdated: string;
    completed: boolean;
}

class ProgressTrackingService {
    /**
     * Save progress for a content item
     */
    async saveProgress(
        contentId: string,
        position: number,
        duration: number,
        type: ContentProgress['type'] = 'video'
    ): Promise<void> {
        try {
            const percentage = duration > 0 ? Math.round((position / duration) * 100) : 0;
            const completed = percentage >= 95; // Consider 95%+ as completed

            const progress: ContentProgress = {
                contentId,
                position,
                duration,
                percentage,
                type,
                lastUpdated: new Date().toISOString(),
                completed,
            };

            // Save individual progress
            await AsyncStorage.setItem(
                `${PROGRESS_KEY_PREFIX}${contentId}`,
                JSON.stringify(progress)
            );

            // Update all progress index
            await this.updateProgressIndex(contentId, progress);
        } catch (error) {
            console.error('Error saving progress:', error);
        }
    }

    /**
     * Get progress for a specific content item
     */
    async getProgress(contentId: string): Promise<ContentProgress | null> {
        try {
            const stored = await AsyncStorage.getItem(`${PROGRESS_KEY_PREFIX}${contentId}`);
            if (stored) {
                return JSON.parse(stored);
            }
            return null;
        } catch (error) {
            console.error('Error getting progress:', error);
            return null;
        }
    }

    /**
     * Get all progress items
     */
    async getAllProgress(): Promise<ContentProgress[]> {
        try {
            const stored = await AsyncStorage.getItem(ALL_PROGRESS_KEY);
            if (stored) {
                const index = JSON.parse(stored) as string[];
                const progressItems: ContentProgress[] = [];

                for (const contentId of index) {
                    const progress = await this.getProgress(contentId);
                    if (progress) {
                        progressItems.push(progress);
                    }
                }

                return progressItems.sort(
                    (a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime()
                );
            }
            return [];
        } catch (error) {
            console.error('Error getting all progress:', error);
            return [];
        }
    }

    /**
     * Get recently watched content
     */
    async getRecentlyWatched(limit: number = 5): Promise<ContentProgress[]> {
        try {
            const all = await this.getAllProgress();
            return all.filter(p => !p.completed).slice(0, limit);
        } catch (error) {
            console.error('Error getting recently watched:', error);
            return [];
        }
    }

    /**
     * Clear progress for a content item
     */
    async clearProgress(contentId: string): Promise<void> {
        try {
            await AsyncStorage.removeItem(`${PROGRESS_KEY_PREFIX}${contentId}`);
            await this.removeFromProgressIndex(contentId);
        } catch (error) {
            console.error('Error clearing progress:', error);
        }
    }

    /**
     * Clear all progress
     */
    async clearAllProgress(): Promise<void> {
        try {
            const all = await this.getAllProgress();
            for (const progress of all) {
                await AsyncStorage.removeItem(`${PROGRESS_KEY_PREFIX}${progress.contentId}`);
            }
            await AsyncStorage.removeItem(ALL_PROGRESS_KEY);
        } catch (error) {
            console.error('Error clearing all progress:', error);
        }
    }

    /**
     * Format position for display (e.g., "12:34")
     */
    formatPosition(seconds: number): string {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    /**
     * Get resume text (e.g., "Continue from 12:34")
     */
    getResumeText(progress: ContentProgress): string {
        if (progress.type === 'video') {
            return `Continue from ${this.formatPosition(progress.position)}`;
        } else if (progress.type === 'pdf') {
            return `Continue from page ${progress.position}`;
        }
        return `${progress.percentage}% completed`;
    }

    // Private methods

    private async updateProgressIndex(contentId: string, progress: ContentProgress): Promise<void> {
        try {
            const stored = await AsyncStorage.getItem(ALL_PROGRESS_KEY);
            let index: string[] = stored ? JSON.parse(stored) : [];

            if (!index.includes(contentId)) {
                index.push(contentId);
            }

            await AsyncStorage.setItem(ALL_PROGRESS_KEY, JSON.stringify(index));
        } catch (error) {
            console.error('Error updating progress index:', error);
        }
    }

    private async removeFromProgressIndex(contentId: string): Promise<void> {
        try {
            const stored = await AsyncStorage.getItem(ALL_PROGRESS_KEY);
            if (stored) {
                let index: string[] = JSON.parse(stored);
                index = index.filter(id => id !== contentId);
                await AsyncStorage.setItem(ALL_PROGRESS_KEY, JSON.stringify(index));
            }
        } catch (error) {
            console.error('Error removing from progress index:', error);
        }
    }
}

// Export singleton instance
export const progressTrackingService = new ProgressTrackingService();

export default ProgressTrackingService;
