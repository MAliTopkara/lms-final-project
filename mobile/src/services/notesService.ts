/**
 * Notes Service
 * Save and manage notes on content
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTES_KEY_PREFIX = 'content_notes_';
const ALL_NOTES_KEY = 'all_content_notes';

export interface Note {
    id: string;
    contentId: string;
    contentTitle?: string;
    text: string;
    timestamp?: number; // For video notes (seconds)
    page?: number; // For PDF notes
    createdAt: string;
    updatedAt: string;
}

class NotesService {
    /**
     * Add a new note
     */
    async addNote(
        contentId: string,
        text: string,
        options?: {
            contentTitle?: string;
            timestamp?: number;
            page?: number;
        }
    ): Promise<Note> {
        try {
            const now = new Date().toISOString();
            const note: Note = {
                id: Date.now().toString(),
                contentId,
                contentTitle: options?.contentTitle,
                text,
                timestamp: options?.timestamp,
                page: options?.page,
                createdAt: now,
                updatedAt: now,
            };

            // Get existing notes for this content
            const notes = await this.getNotesForContent(contentId);
            notes.push(note);

            // Save notes
            await AsyncStorage.setItem(
                `${NOTES_KEY_PREFIX}${contentId}`,
                JSON.stringify(notes)
            );

            // Update index
            await this.updateNotesIndex(contentId);

            return note;
        } catch (error) {
            console.error('Error adding note:', error);
            throw error;
        }
    }

    /**
     * Update an existing note
     */
    async updateNote(contentId: string, noteId: string, newText: string): Promise<Note | null> {
        try {
            const notes = await this.getNotesForContent(contentId);
            const noteIndex = notes.findIndex(n => n.id === noteId);

            if (noteIndex === -1) {
                return null;
            }

            notes[noteIndex].text = newText;
            notes[noteIndex].updatedAt = new Date().toISOString();

            await AsyncStorage.setItem(
                `${NOTES_KEY_PREFIX}${contentId}`,
                JSON.stringify(notes)
            );

            return notes[noteIndex];
        } catch (error) {
            console.error('Error updating note:', error);
            return null;
        }
    }

    /**
     * Delete a note
     */
    async deleteNote(contentId: string, noteId: string): Promise<void> {
        try {
            const notes = await this.getNotesForContent(contentId);
            const filtered = notes.filter(n => n.id !== noteId);

            if (filtered.length === 0) {
                await AsyncStorage.removeItem(`${NOTES_KEY_PREFIX}${contentId}`);
                await this.removeFromNotesIndex(contentId);
            } else {
                await AsyncStorage.setItem(
                    `${NOTES_KEY_PREFIX}${contentId}`,
                    JSON.stringify(filtered)
                );
            }
        } catch (error) {
            console.error('Error deleting note:', error);
        }
    }

    /**
     * Get all notes for a content item
     */
    async getNotesForContent(contentId: string): Promise<Note[]> {
        try {
            const stored = await AsyncStorage.getItem(`${NOTES_KEY_PREFIX}${contentId}`);
            if (stored) {
                return JSON.parse(stored);
            }
            return [];
        } catch (error) {
            console.error('Error getting notes:', error);
            return [];
        }
    }

    /**
     * Get all notes across all content
     */
    async getAllNotes(): Promise<Note[]> {
        try {
            const stored = await AsyncStorage.getItem(ALL_NOTES_KEY);
            if (stored) {
                const index = JSON.parse(stored) as string[];
                const allNotes: Note[] = [];

                for (const contentId of index) {
                    const notes = await this.getNotesForContent(contentId);
                    allNotes.push(...notes);
                }

                return allNotes.sort(
                    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
                );
            }
            return [];
        } catch (error) {
            console.error('Error getting all notes:', error);
            return [];
        }
    }

    /**
     * Get total note count
     */
    async getNoteCount(): Promise<number> {
        const all = await this.getAllNotes();
        return all.length;
    }

    /**
     * Search notes
     */
    async searchNotes(query: string): Promise<Note[]> {
        try {
            const all = await this.getAllNotes();
            const lowerQuery = query.toLowerCase();
            return all.filter(note =>
                note.text.toLowerCase().includes(lowerQuery) ||
                note.contentTitle?.toLowerCase().includes(lowerQuery)
            );
        } catch (error) {
            console.error('Error searching notes:', error);
            return [];
        }
    }

    /**
     * Format timestamp for display
     */
    formatTimestamp(seconds: number): string {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    // Private methods

    private async updateNotesIndex(contentId: string): Promise<void> {
        try {
            const stored = await AsyncStorage.getItem(ALL_NOTES_KEY);
            let index: string[] = stored ? JSON.parse(stored) : [];

            if (!index.includes(contentId)) {
                index.push(contentId);
            }

            await AsyncStorage.setItem(ALL_NOTES_KEY, JSON.stringify(index));
        } catch (error) {
            console.error('Error updating notes index:', error);
        }
    }

    private async removeFromNotesIndex(contentId: string): Promise<void> {
        try {
            const stored = await AsyncStorage.getItem(ALL_NOTES_KEY);
            if (stored) {
                let index: string[] = JSON.parse(stored);
                index = index.filter(id => id !== contentId);
                await AsyncStorage.setItem(ALL_NOTES_KEY, JSON.stringify(index));
            }
        } catch (error) {
            console.error('Error removing from notes index:', error);
        }
    }
}

// Export singleton instance
export const notesService = new NotesService();

export default NotesService;
