/**
 * Optical Mark Recognition (OMR) Service
 * Connects to backend API for real OMR processing with Python/OpenCV
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { API_CONFIG } from '../config/api.config';

// Types
export interface Point {
    x: number;
    y: number;
}

export interface FormCorners {
    topLeft: Point;
    topRight: Point;
    bottomLeft: Point;
    bottomRight: Point;
}

export interface BubbleOption {
    option: string;
    filled: boolean;
    confidence: number;
    position: { x: number; y: number };
}

export interface BubbleDetectionResult {
    questionNumber: number;
    options: BubbleOption[];
    selectedOption: string | null;
}

export interface OMRResult {
    success: boolean;
    formDetected: boolean;
    corners: FormCorners | null;
    bubbles: BubbleDetectionResult[];
    totalQuestions: number;
    answeredQuestions: number;
    emptyQuestions: number;
    processingTime: number;
    imageUrl?: string;
    errorMessage?: string;
}

export interface OMRExam {
    id: number;
    examName: string;
    questionCount: number;
    optionsPerQuestion: number;
    answerKey: Record<string, string> | null;
    isActive: boolean;
    createdAt: string;
    resultCount?: number;
}

export interface OMRResultRecord {
    id: number;
    examId: number;
    studentId: string;
    answers: Record<string, string>;
    correctCount: number | null;
    wrongCount: number | null;
    emptyCount: number;
    score: number | null;
    scannedImageUrl: string | null;
    processingTimeMs: number | null;
    scannedAt: string;
    student?: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
    };
}

export interface Student {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    username: string;
}

export interface Course {
    id: number;
    title: string;
    description?: string;
    imageUrl?: string;
    enrollmentCount?: number;
}

// OMR Configuration
export interface OMRConfig {
    questionsCount: number;
    optionsPerQuestion: number;
    options: string[];
}

const DEFAULT_CONFIG: OMRConfig = {
    questionsCount: 20,  // 20 questions for new simplified form
    optionsPerQuestion: 5,  // 5 options (A-E)
    options: ['A', 'B', 'C', 'D', 'E'],
};

/**
 * Get authorization headers
 */
const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const token = await AsyncStorage.getItem('accessToken');
    return {
        'Authorization': `Bearer ${token}`,
    };
};

/**
 * OMR API Service
 */
class OMRService {
    private config: OMRConfig;
    private baseUrl: string;

    constructor(config: Partial<OMRConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        // Remove /api suffix since it's included in BASE_URL
        this.baseUrl = (API_CONFIG.BASE_URL || 'http://localhost:5000/api').replace(/\/api$/, '');
    }

    /**
     * Scan an OMR form image using backend API
     * @param imageUri - URI of the image to scan
     * @param examConfig - Optional exam configuration (question count, options)
     */
    async scanImage(imageUri: string, examConfig?: { questionCount?: number; optionsPerQuestion?: number }): Promise<OMRResult> {
        const startTime = Date.now();

        try {
            // Preprocess image (resize for upload)
            const processed = await manipulateAsync(
                imageUri,
                [{ resize: { width: 1200 } }],
                { compress: 0.8, format: SaveFormat.JPEG }
            );

            // Get auth headers
            const headers = await getAuthHeaders();

            // Create form data for upload
            const formData = new FormData();
            formData.append('image', {
                uri: processed.uri,
                type: 'image/jpeg',
                name: 'omr-scan.jpg',
            } as any);

            // Add config - use exam config if provided, otherwise use default
            formData.append('config', JSON.stringify({
                question_count: examConfig?.questionCount || this.config.questionsCount,
                options_per_question: examConfig?.optionsPerQuestion || this.config.optionsPerQuestion,
                options: this.config.options,
            }));

            // Send to backend - do NOT set Content-Type for multipart
            const response = await fetch(`${this.baseUrl}/api/omr/scan`, {
                method: 'POST',
                headers: {
                    ...headers,
                    // Content-Type is automatically set by fetch for FormData
                },
                body: formData,
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'OMR scan failed');
            }

            const result = await response.json();

            // Debug log
            console.log('OMR Backend Response:', JSON.stringify(result, null, 2));

            return {
                success: result.success,
                formDetected: result.formDetected,
                corners: result.corners,
                bubbles: result.bubbles || [],
                totalQuestions: result.totalQuestions || this.config.questionsCount,
                answeredQuestions: result.answeredQuestions || 0,
                emptyQuestions: result.emptyQuestions || 0,
                processingTime: result.processingTime || (Date.now() - startTime),
                imageUrl: result.imageUrl,
            };
        } catch (error: any) {
            console.error('OMR scan error:', error);
            return {
                success: false,
                formDetected: false,
                corners: null,
                bubbles: [],
                totalQuestions: 0,
                answeredQuestions: 0,
                emptyQuestions: 0,
                processingTime: Date.now() - startTime,
                errorMessage: error.message || 'Network error occurred',
            };
        }
    }

    /**
     * Process image locally (fallback when offline)
     * Uses basic processing - less accurate than backend
     */
    async processImageLocally(imageUri: string): Promise<OMRResult> {
        const startTime = Date.now();

        try {
            // Basic preprocessing
            await manipulateAsync(
                imageUri,
                [{ resize: { width: 800 } }],
                { compress: 1, format: SaveFormat.PNG }
            );

            // Generate placeholder results (user must verify)
            const bubbles: BubbleDetectionResult[] = [];
            for (let q = 0; q < this.config.questionsCount; q++) {
                bubbles.push({
                    questionNumber: q + 1,
                    options: this.config.options.map(opt => ({
                        option: opt,
                        filled: false,
                        confidence: 0,
                        position: { x: 0, y: 0 },
                    })),
                    selectedOption: null,
                });
            }

            return {
                success: true,
                formDetected: true,
                corners: null,
                bubbles,
                totalQuestions: this.config.questionsCount,
                answeredQuestions: 0,
                emptyQuestions: this.config.questionsCount,
                processingTime: Date.now() - startTime,
                errorMessage: 'Offline mode - please verify all answers manually',
            };
        } catch (error: any) {
            return {
                success: false,
                formDetected: false,
                corners: null,
                bubbles: [],
                totalQuestions: 0,
                answeredQuestions: 0,
                emptyQuestions: 0,
                processingTime: Date.now() - startTime,
                errorMessage: error.message,
            };
        }
    }

    // ================== EXAM MANAGEMENT ==================

    /**
     * Create a new OMR exam
     */
    async createExam(data: {
        examName: string;
        questionCount: number;
        optionsPerQuestion?: number;
        answerKey?: Record<string, string>;
    }): Promise<{ success: boolean; exam?: OMRExam; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/exams`, {
                method: 'POST',
                headers: {
                    ...headers,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, exam: result.exam };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get all exams for current instructor
     */
    async getExams(): Promise<{ success: boolean; exams?: OMRExam[]; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/exams`, {
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, exams: result.exams };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get a single exam
     */
    async getExam(examId: number): Promise<{ success: boolean; exam?: OMRExam; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/exams/${examId}`, {
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, exam: result.exam };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Update exam answer key
     */
    async updateExam(examId: number, data: {
        examName?: string;
        answerKey?: Record<string, string>;
    }): Promise<{ success: boolean; exam?: OMRExam; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/exams/${examId}`, {
                method: 'PUT',
                headers: {
                    ...headers,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, exam: result.exam };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete an exam
     */
    async deleteExam(examId: number): Promise<{ success: boolean; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/exams/${examId}`, {
                method: 'DELETE',
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            return { success: true };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    // ================== RESULTS MANAGEMENT ==================

    /**
     * Save scan result to backend
     */
    async saveResult(data: {
        examId: number;
        studentId: string;
        answers: Record<string, string>;
        scannedImageUrl?: string;
        processingTimeMs?: number;
    }): Promise<{ success: boolean; result?: OMRResultRecord; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/results`, {
                method: 'POST',
                headers: {
                    ...headers,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, result: result.result };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get results for an exam
     */
    async getExamResults(examId: number): Promise<{
        success: boolean;
        exam?: OMRExam;
        results?: OMRResultRecord[];
        error?: string
    }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/exams/${examId}/results`, {
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, exam: result.exam, results: result.results };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete a result
     */
    async deleteResult(resultId: number): Promise<{ success: boolean; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/results/${resultId}`, {
                method: 'DELETE',
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            return { success: true };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    // ================== STUDENTS ==================

    /**
     * Get students for exam (enrolled in instructor's courses)
     */
    async getStudents(): Promise<{ success: boolean; students?: Student[]; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/omr/students`, {
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, students: result.students };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    // ================== COURSES ==================

    /**
     * Get instructor's courses
     */
    async getInstructorCourses(): Promise<{ success: boolean; courses?: Course[]; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/courses/instructor/my-courses`, {
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();
            return { success: true, courses: result.courses || result };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get students enrolled in a specific course
     */
    async getStudentsByCourse(courseId: number): Promise<{ success: boolean; students?: Student[]; error?: string }> {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${this.baseUrl}/api/enrollments/course/${courseId}/students`, {
                headers,
            });

            if (!response.ok) {
                const error = await response.json();
                return { success: false, error: error.message };
            }

            const result = await response.json();

            // API returns enrollments with nested user object
            // Map to flat Student array
            const enrollments = result.students || result || [];
            const students: Student[] = enrollments.map((enrollment: any) => {
                const user = enrollment.user || enrollment;
                return {
                    id: user.id,
                    firstName: user.firstName || user.first_name || '',
                    lastName: user.lastName || user.last_name || '',
                    email: user.email || '',
                    username: user.username || '',
                };
            });

            return { success: true, students };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    // ================== UTILITIES ==================

    /**
     * Convert bubbles to answers object
     */
    bubblesToAnswers(bubbles: BubbleDetectionResult[]): Record<string, string> {
        const answers: Record<string, string> = {};
        bubbles.forEach(bubble => {
            if (bubble.selectedOption) {
                answers[bubble.questionNumber.toString()] = bubble.selectedOption;
            }
        });
        return answers;
    }

    /**
     * Export results as JSON string
     */
    exportResultsAsJSON(data: {
        exam: OMRExam;
        results: OMRResultRecord[];
    }): string {
        return JSON.stringify(data, null, 2);
    }

    /**
     * Update configuration
     */
    updateConfig(config: Partial<OMRConfig>) {
        this.config = { ...this.config, ...config };
    }

    /**
     * Get current configuration
     */
    getConfig(): OMRConfig {
        return { ...this.config };
    }
}

// Export singleton instance
export const omrService = new OMRService();

// Export class for custom instances
export default OMRService;
