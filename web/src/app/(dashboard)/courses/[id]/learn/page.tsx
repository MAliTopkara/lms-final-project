'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import ScormPlayer from '@/components/ScormPlayer';

// Helper to get full URL for uploaded files
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';
const getFullUrl = (url: string | undefined): string => {
    if (!url) return '';

    let cleanUrl = url;
    // Recursive decode to handle double encoding (max 3 loops to prevent infinite)
    for (let i = 0; i < 3; i++) {
        const decoded = cleanUrl.replace(/&#x2F;/g, '/').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
        if (decoded === cleanUrl) break;
        cleanUrl = decoded;
    }

    // Remove leading garbage characters if present (like & from double encoding artifacts)
    if (cleanUrl.startsWith('&')) {
        cleanUrl = cleanUrl.substring(1);
    }

    console.log('Processing URL:', cleanUrl); // Debug

    // If it's a blob or data URL, return as is
    if (cleanUrl.startsWith('blob:') || cleanUrl.startsWith('data:')) return cleanUrl;

    // If it has protocol, return as is
    if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')) return cleanUrl;

    // If it starts with / (relative path), prepend backend URL
    if (cleanUrl.startsWith('/')) return `${BACKEND_URL}${cleanUrl}`;

    // If it looks like a domain but missing protocol (e.g. "google.com"), prepend https://
    if (cleanUrl.includes('.') && !cleanUrl.includes('/')) return `https://${cleanUrl}`;

    // Otherwise assume relative path (though usually should start with /)
    return `${BACKEND_URL}/${cleanUrl}`;
};

interface Content {
    id: string;
    title: string;
    description?: string;
    type: string;
    url?: string;
    duration?: number;
    orderIndex: number;
    isPublished: boolean;
    requiresSubmission?: boolean;
}

interface Module {
    id: string;
    title: string;
    description?: string;
    orderIndex: number;
    contents: Content[];
}

interface Course {
    id: string;
    title: string;
    modules: Module[];
}

interface Progress {
    contentId: string;
    completed: boolean;
    progress: number;
}

export default function LearnPage() {
    const params = useParams();
    const router = useRouter();
    const { user, isAuthenticated, isLoading: authLoading } = useAuth();
    const courseId = params?.id as string;

    const [course, setCourse] = useState<Course | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedContent, setSelectedContent] = useState<Content | null>(null);
    const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
    const [completedContents, setCompletedContents] = useState<Set<string>>(new Set());
    const [sidebarOpen, setSidebarOpen] = useState(true);

    // Submission states
    const [submissionFile, setSubmissionFile] = useState<File | null>(null);
    const [submissionText, setSubmissionText] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submissionSuccess, setSubmissionSuccess] = useState(false);

    // Fetch course with enrollment check
    const fetchCourse = useCallback(async () => {
        if (!courseId) return;

        try {
            setIsLoading(true);
            setError(null);

            const response = await api.get(`/courses/${courseId}`);

            if (!response.data.isEnrolled) {
                router.push(`/courses/${courseId}`);
                return;
            }

            setCourse(response.data.course);

            // Set first content as selected
            const modules = response.data.course?.modules || [];
            if (modules.length > 0 && modules[0].contents?.length > 0) {
                const sortedModules = [...modules].sort((a: Module, b: Module) => a.orderIndex - b.orderIndex);
                const firstModule = sortedModules[0];
                const sortedContents = [...(firstModule.contents || [])].sort((a: Content, b: Content) => a.orderIndex - b.orderIndex);
                if (sortedContents.length > 0) {
                    setSelectedContent(sortedContents[0]);
                    setSelectedModuleId(firstModule.id);
                }
            }

            // Fetch progress
            try {
                const progressRes = await api.get(`/enrollments/my-courses`);
                const enrollment = progressRes.data.enrollments?.find((e: any) => e.courseId === courseId);
                if (enrollment?.completedContents) {
                    setCompletedContents(new Set(enrollment.completedContents));
                }
            } catch (err) {
                console.error('Error fetching progress:', err);
            }
        } catch (err: any) {
            console.error('Error fetching course:', err);
            setError(err.response?.data?.message || 'Failed to load course');
        } finally {
            setIsLoading(false);
        }
    }, [courseId, router]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/login');
            return;
        }
        if (!authLoading && isAuthenticated) {
            fetchCourse();
        }
    }, [authLoading, isAuthenticated, fetchCourse, router]);

    // Mark content as complete
    const markAsComplete = async (contentId: string) => {
        try {
            await api.post(`/enrollments/progress/${contentId}`, { completed: true });
            setCompletedContents(prev => new Set(Array.from(prev).concat(contentId)));
            alert('İçerik tamamlandı olarak işaretlendi!');
        } catch (err: any) {
            console.error('Error marking as complete:', err);
            alert(err.response?.data?.message || 'Bir hata oluştu');
        }
    };

    // Submit response (for PDF/document assignments)
    const submitResponse = async (contentId: string) => {
        if (!submissionFile && !submissionText.trim()) {
            alert('Lütfen bir dosya yükleyin veya metin girin');
            return;
        }

        setIsSubmitting(true);
        try {
            let fileUrl = '';

            // Upload file if exists
            if (submissionFile) {
                const formData = new FormData();
                formData.append('file', submissionFile);
                const uploadRes = await api.post('/uploads/file', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                fileUrl = uploadRes.data.url;
            }

            // Submit to backend (save submission)
            await api.post(`/contents/${contentId}/submit`, {
                fileUrl,
                textResponse: submissionText,
                submittedAt: new Date().toISOString()
            });

            // Mark as complete
            await api.post(`/enrollments/progress/${contentId}`, { completed: true });
            setCompletedContents(prev => new Set(Array.from(prev).concat(contentId)));

            // Reset form
            setSubmissionFile(null);
            setSubmissionText('');
            setSubmissionSuccess(true);
            alert('Cevabınız başarıyla gönderildi!');
        } catch (err: any) {
            console.error('Error submitting response:', err);
            alert(err.response?.data?.message || 'Gönderim sırasında bir hata oluştu');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Navigate to next content
    const goToNextContent = () => {
        if (!course || !selectedContent) return;

        const allContents: { content: Content; moduleId: string }[] = [];
        course.modules
            .sort((a, b) => a.orderIndex - b.orderIndex)
            .forEach(m => {
                (m.contents || [])
                    .sort((a, b) => a.orderIndex - b.orderIndex)
                    .forEach(c => allContents.push({ content: c, moduleId: m.id }));
            });

        const currentIndex = allContents.findIndex(c => c.content.id === selectedContent.id);
        if (currentIndex < allContents.length - 1) {
            const next = allContents[currentIndex + 1];
            setSelectedContent(next.content);
            setSelectedModuleId(next.moduleId);
        }
    };

    // Render content based on type
    const renderContent = () => {
        if (!selectedContent) {
            return (
                <div className="flex items-center justify-center h-full">
                    <p className="text-gray-500 dark:text-gray-400">Select a lesson to start learning</p>
                </div>
            );
        }

        switch (selectedContent.type) {
            case 'scorm':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                        )}
                        {selectedContent.url ? (
                            <ScormPlayer
                                contentId={selectedContent.id}
                                launchUrl={selectedContent.url}
                                onComplete={() => {
                                    setCompletedContents(prev => new Set(Array.from(prev).concat(selectedContent.id)));
                                }}
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                </svg>
                                <p className="text-gray-500 dark:text-gray-400">SCORM content not available</p>
                            </div>
                        )}

                        {/* Mark as complete button */}
                        {!completedContents.has(selectedContent.id) && (
                            <button
                                onClick={() => markAsComplete(selectedContent.id)}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                                ✓ Tamamlandı Olarak İşaretle
                            </button>
                        )}

                        {completedContents.has(selectedContent.id) && (
                            <div className="p-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg">
                                <p className="text-green-700 dark:text-green-400 flex items-center gap-2">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    Bu içeriği tamamladınız!
                                </p>
                            </div>
                        )}
                    </div>
                );

            case 'h5p':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                        )}
                        {selectedContent.url ? (
                            <iframe
                                src={getFullUrl(selectedContent.url)}
                                className="w-full h-[600px] rounded-lg border border-gray-200 dark:border-gray-700"
                                title="H5P Content"
                                allow="fullscreen"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                <p className="text-gray-500 dark:text-gray-400">H5P content not available</p>
                            </div>
                        )}

                        {!completedContents.has(selectedContent.id) && (
                            <button
                                onClick={() => markAsComplete(selectedContent.id)}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                                ✓ Tamamlandı Olarak İşaretle
                            </button>
                        )}
                    </div>
                );

            case 'video':
                // Check if it's a direct video file we can play
                const isDirectVideo = selectedContent.url && (
                    selectedContent.url.endsWith('.mp4') ||
                    selectedContent.url.endsWith('.webm') ||
                    selectedContent.url.endsWith('.ogg') ||
                    selectedContent.url.startsWith('/uploads/videos')
                );

                return (
                    <div className="space-y-4">
                        {isDirectVideo ? (
                            <div className="aspect-video bg-black rounded-lg overflow-hidden">
                                <video src={getFullUrl(selectedContent.url)} controls className="w-full h-full" />
                            </div>
                        ) : (
                            <div className="p-8 bg-gray-50 dark:bg-gray-800 rounded-lg text-center border border-gray-200 dark:border-gray-700">
                                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Video Content</h3>
                                <p className="text-gray-500 mb-4">Click below to watch this video.</p>
                                {selectedContent.url && (
                                    <a
                                        href={getFullUrl(selectedContent.url)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 transition-colors"
                                    >
                                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        Watch Video
                                    </a>
                                )}
                            </div>
                        )}
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                                {selectedContent.title}
                            </h2>
                            {selectedContent.description && (
                                <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                            )}
                        </div>
                    </div>
                );

            case 'pdf':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <p className="text-gray-600 dark:text-gray-400 mb-4">{selectedContent.description}</p>
                        )}
                        {selectedContent.url ? (
                            <div className="space-y-4">
                                {/* PDF viewer using embed */}
                                <embed
                                    src={getFullUrl(selectedContent.url)}
                                    type="application/pdf"
                                    className="w-full h-[600px] rounded-lg border border-gray-200 dark:border-gray-700"
                                />
                                {/* Fallback/alternative: Open in new tab */}
                                <div className="flex items-center justify-center gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                        PDF görünmüyor mu?
                                    </p>
                                    <a
                                        href={getFullUrl(selectedContent.url)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                                    >
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                        </svg>
                                        Yeni Sekmede Aç
                                    </a>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                <p className="text-gray-500 dark:text-gray-400">No PDF file available</p>
                            </div>
                        )}

                        {/* Student Response Section - Only show if content requires submission */}
                        {!completedContents.has(selectedContent.id) && selectedContent.requiresSubmission && (
                            <div className="mt-6 p-6 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg">
                                <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-300 mb-3">
                                    📝 Cevabınızı Gönderin
                                </h3>
                                <p className="text-sm text-blue-700 dark:text-blue-400 mb-4">
                                    Bu içerik için cevabınızı PDF olarak yükleyin veya metin olarak yazın.
                                </p>

                                <div className="space-y-4">
                                    {/* File Upload */}
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Dosya Yükle (PDF, Word, vb.)
                                        </label>
                                        <input
                                            type="file"
                                            accept=".pdf,.doc,.docx,.ppt,.pptx"
                                            onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200 dark:file:bg-blue-800 dark:file:text-blue-300"
                                        />
                                        {submissionFile && (
                                            <p className="mt-1 text-sm text-green-600 dark:text-green-400">
                                                ✓ {submissionFile.name} seçildi
                                            </p>
                                        )}
                                    </div>

                                    {/* Text Response */}
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Veya Metin Yanıtı
                                        </label>
                                        <textarea
                                            value={submissionText}
                                            onChange={(e) => setSubmissionText(e.target.value)}
                                            rows={4}
                                            placeholder="Cevabınızı buraya yazın..."
                                            className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>

                                    {/* Submit Button */}
                                    <button
                                        onClick={() => submitResponse(selectedContent.id)}
                                        disabled={isSubmitting || (!submissionFile && !submissionText.trim())}
                                        className="w-full px-6 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                    >
                                        {isSubmitting ? 'Gönderiliyor...' : '📤 Cevabı Gönder ve Tamamla'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Already Submitted - Only show if content required submission */}
                        {completedContents.has(selectedContent.id) && selectedContent.requiresSubmission && (
                            <div className="mt-6 p-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg">
                                <p className="text-green-700 dark:text-green-400 font-medium">
                                    ✓ Bu içerik için cevabınız gönderildi ve tamamlandı olarak işaretlendi.
                                </p>
                            </div>
                        )}
                    </div>
                );

            case 'text':
            case 'document':
                return (
                    <div className="space-y-6">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        <div className="prose dark:prose-invert max-w-none bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
                            {selectedContent.description && <p>{selectedContent.description}</p>}
                            {selectedContent.url && (
                                <a href={getFullUrl(selectedContent.url)} target="_blank" rel="noopener noreferrer"
                                    className="text-blue-600 hover:underline">
                                    Download Document
                                </a>
                            )}
                        </div>

                        {/* Submission section for requiresSubmission contents */}
                        {selectedContent.requiresSubmission && !completedContents.has(selectedContent.id) && (
                            <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                                <h3 className="font-semibold text-blue-900 dark:text-blue-300 mb-2">📝 Cevabınızı Gönderin</h3>
                                <p className="text-blue-700 dark:text-blue-400 text-sm mb-4">
                                    Bu içerik için cevabınızı PDF olarak yükleyin veya metin olarak yazın.
                                </p>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Dosya Yükle (PDF, Word, vb.)
                                        </label>
                                        <input
                                            type="file"
                                            onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
                                        />
                                        {submissionFile && <p className="text-sm text-gray-500 mt-1">{submissionFile.name}</p>}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Veya Metin Yanıtı Yazın
                                        </label>
                                        <textarea
                                            rows={4}
                                            value={submissionText}
                                            onChange={(e) => setSubmissionText(e.target.value)}
                                            className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                                            placeholder="Cevabınızı buraya yazın..."
                                        />
                                    </div>
                                    <button
                                        onClick={() => submitResponse(selectedContent.id)}
                                        disabled={isSubmitting || (!submissionFile && !submissionText.trim())}
                                        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {isSubmitting ? 'Gönderiliyor...' : 'Cevabı Gönder ve Tamamla'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Show completed message */}
                        {completedContents.has(selectedContent.id) && (
                            <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
                                <p className="text-green-700 dark:text-green-400 flex items-center gap-2">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    Bu içeriği tamamladınız!
                                </p>
                            </div>
                        )}

                        {/* Mark as complete button if no submission required */}
                        {!selectedContent.requiresSubmission && !completedContents.has(selectedContent.id) && (
                            <button
                                onClick={() => markAsComplete(selectedContent.id)}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                                ✓ Tamamlandı Olarak İşaretle
                            </button>
                        )}
                    </div>
                );


            case 'url':
            case 'link':
            case 'external_link':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                        )}
                        {selectedContent.url && (
                            <a
                                href={selectedContent.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                                Open External Link
                            </a>
                        )}
                    </div>
                );



            case 'assignment':
                return (
                    <div className="space-y-6">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
                                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Instructions</h3>
                                <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                            </div>
                        )}
                        <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                            <h3 className="font-semibold text-blue-900 dark:text-blue-300 mb-2">Submit Your Work</h3>
                            <p className="text-blue-700 dark:text-blue-400 text-sm mb-4">
                                Upload your assignment files or write your response below.
                            </p>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Upload Files
                                    </label>
                                    <input
                                        type="file"
                                        multiple
                                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Or Write Your Response
                                    </label>
                                    <textarea
                                        rows={6}
                                        className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                                        placeholder="Type your response here..."
                                    />
                                </div>
                                <button className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                                    Submit Assignment
                                </button>
                            </div>
                        </div>
                    </div>
                );

            case 'scorm':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                        )}
                        {selectedContent.url ? (
                            <ScormPlayer
                                contentId={selectedContent.id}
                                launchUrl={selectedContent.url}
                                onComplete={() => {
                                    setCompletedContents(prev => new Set(Array.from(prev).concat(selectedContent.id)));
                                }}
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                </svg>
                                <p className="text-gray-500 dark:text-gray-400">SCORM content not available</p>
                            </div>
                        )}

                        {!completedContents.has(selectedContent.id) && (
                            <button
                                onClick={() => markAsComplete(selectedContent.id)}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                                ✓ Tamamlandı Olarak İşaretle
                            </button>
                        )}

                        {completedContents.has(selectedContent.id) && (
                            <div className="p-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg">
                                <p className="text-green-700 dark:text-green-400 flex items-center gap-2">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    Bu içeriği tamamladınız!
                                </p>
                            </div>
                        )}
                    </div>
                );

            case 'h5p':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                        )}
                        {selectedContent.url ? (
                            <iframe
                                src={getFullUrl(selectedContent.url)}
                                className="w-full h-[600px] rounded-lg border border-gray-200 dark:border-gray-700"
                                title="H5P Content"
                                allow="fullscreen"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                <p className="text-gray-500 dark:text-gray-400">H5P content not available</p>
                            </div>
                        )}

                        {!completedContents.has(selectedContent.id) && (
                            <button
                                onClick={() => markAsComplete(selectedContent.id)}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                                ✓ Tamamlandı Olarak İşaretle
                            </button>
                        )}
                    </div>
                );

            default:
                return (
                    <div className="space-y-6">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {selectedContent.title}
                        </h2>
                        {selectedContent.description && (
                            <div className="prose dark:prose-invert max-w-none bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
                                <p className="text-gray-600 dark:text-gray-400">{selectedContent.description}</p>
                            </div>
                        )}
                        {selectedContent.url ? (
                            <div className="p-6 bg-gray-50 dark:bg-gray-800 rounded-lg text-center my-6">
                                <p className="text-gray-500 mb-4">Preview not available for this content type.</p>
                                <a
                                    href={getFullUrl(selectedContent.url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                                >
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                    </svg>
                                    Download / View Content
                                </a>
                            </div>
                        ) : (
                            <div className="p-6 bg-gray-50 dark:bg-gray-800 rounded-lg text-center my-6">
                                <p className="text-gray-500">No content available to display.</p>
                            </div>
                        )}

                        {/* Submission section for requiresSubmission contents */}
                        {selectedContent.requiresSubmission && !completedContents.has(selectedContent.id) && (
                            <div className="mt-6 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                                <h3 className="font-semibold text-blue-900 dark:text-blue-300 mb-2">📝 Cevabınızı Gönderin</h3>
                                <p className="text-blue-700 dark:text-blue-400 text-sm mb-4">
                                    Bu içerik için cevabınızı PDF olarak yükleyin veya metin olarak yazın.
                                </p>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Dosya Yükle (PDF, Word, vb.)
                                        </label>
                                        <input
                                            type="file"
                                            onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
                                        />
                                        {submissionFile && <p className="text-sm text-gray-500 mt-1">{submissionFile.name}</p>}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Veya Metin Yanıtı Yazın
                                        </label>
                                        <textarea
                                            rows={4}
                                            value={submissionText}
                                            onChange={(e) => setSubmissionText(e.target.value)}
                                            className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                                            placeholder="Cevabınızı buraya yazın..."
                                        />
                                    </div>
                                    <button
                                        onClick={() => submitResponse(selectedContent.id)}
                                        disabled={isSubmitting || (!submissionFile && !submissionText.trim())}
                                        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {isSubmitting ? 'Gönderiliyor...' : 'Cevabı Gönder ve Tamamla'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Show completed message */}
                        {completedContents.has(selectedContent.id) && (
                            <div className="mt-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
                                <p className="text-green-700 dark:text-green-400 flex items-center gap-2">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    Bu içeriği tamamladınız!
                                </p>
                            </div>
                        )}

                        {/* Mark as complete button if no submission required */}
                        {!selectedContent.requiresSubmission && !completedContents.has(selectedContent.id) && (
                            <button
                                onClick={() => markAsComplete(selectedContent.id)}
                                className="mt-4 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                                ✓ Tamamlandı Olarak İşaretle
                            </button>
                        )}
                    </div>
                );
        }
    };

    // Helper functions for video embeds
    const getYouTubeEmbedUrl = (url: string): string => {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
        const match = url.match(regExp);
        const videoId = match && match[2].length === 11 ? match[2] : null;
        return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
    };

    const getVimeoEmbedUrl = (url: string): string => {
        const regExp = /vimeo\.com\/(\d+)/;
        const match = url.match(regExp);
        const videoId = match ? match[1] : null;
        return videoId ? `https://player.vimeo.com/video/${videoId}` : url;
    };

    // Get content type icon
    const getContentIcon = (type: string) => {
        switch (type) {
            case 'video':
                return (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                );
            case 'pdf':
                return (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                );
            case 'assignment':
                return (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                );
            default:
                return (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                );
        }
    };

    if (authLoading || isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (error || !course) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                    {error || 'Course not found'}
                </h2>
                <Link href="/courses" className="text-blue-600 hover:underline">
                    Back to Courses
                </Link>
            </div>
        );
    }

    // Calculate progress
    const totalContents = course.modules.reduce((acc, m) => acc + (m.contents?.length || 0), 0);
    const progressPercent = totalContents > 0 ? Math.round((completedContents.size / totalContents) * 100) : 0;

    return (
        <div className="flex h-[calc(100vh-64px)]">
            {/* Sidebar */}
            <aside className={`${sidebarOpen ? 'w-80' : 'w-0'} flex-shrink-0 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 overflow-hidden transition-all duration-300`}>
                <div className="h-full flex flex-col w-80">
                    {/* Course Header */}
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                        <Link href={`/courses/${courseId}`} className="text-sm text-blue-600 hover:underline mb-2 block">
                            ← Back to Course
                        </Link>
                        <h2 className="font-semibold text-gray-900 dark:text-white line-clamp-2">{course.title}</h2>
                        <div className="mt-2">
                            <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400 mb-1">
                                <span>Progress</span>
                                <span>{progressPercent}%</span>
                            </div>
                            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${progressPercent}%` }} />
                            </div>
                        </div>
                    </div>

                    {/* Module List */}
                    <div className="flex-1 overflow-y-auto">
                        {course.modules
                            .sort((a, b) => a.orderIndex - b.orderIndex)
                            .map((module, moduleIndex) => (
                                <div key={module.id} className="border-b border-gray-200 dark:border-gray-700">
                                    <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700/50">
                                        <h3 className="font-medium text-gray-900 dark:text-white text-sm">
                                            Module {moduleIndex + 1}: {module.title}
                                        </h3>
                                    </div>
                                    <ul>
                                        {(module.contents || [])
                                            .sort((a, b) => a.orderIndex - b.orderIndex)
                                            .map((content) => (
                                                <li key={content.id}>
                                                    <button
                                                        onClick={() => {
                                                            setSelectedContent(content);
                                                            setSelectedModuleId(module.id);
                                                        }}
                                                        className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors ${selectedContent?.id === content.id
                                                            ? 'bg-blue-50 dark:bg-blue-900/30 border-l-4 border-blue-600'
                                                            : ''
                                                            }`}
                                                    >
                                                        <span className={`flex-shrink-0 ${completedContents.has(content.id)
                                                            ? 'text-green-500'
                                                            : 'text-gray-400 dark:text-gray-500'
                                                            }`}>
                                                            {completedContents.has(content.id) ? (
                                                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                                </svg>
                                                            ) : (
                                                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                    <circle cx="12" cy="12" r="10" strokeWidth={2} />
                                                                </svg>
                                                            )}
                                                        </span>
                                                        <div className="flex-1 min-w-0">
                                                            <p className={`text-sm truncate ${selectedContent?.id === content.id
                                                                ? 'text-blue-600 dark:text-blue-400 font-medium'
                                                                : 'text-gray-700 dark:text-gray-300'
                                                                }`}>
                                                                {content.title}
                                                            </p>
                                                            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                                                {getContentIcon(content.type)}
                                                                <span className="capitalize">{content.type}</span>
                                                                {content.duration && <span>• {content.duration} min</span>}
                                                            </div>
                                                        </div>
                                                    </button>
                                                </li>
                                            ))}
                                    </ul>
                                </div>
                            ))}
                    </div>
                </div>
            </aside>

            {/* Toggle Sidebar Button */}
            <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="absolute top-20 left-0 z-10 p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-r-lg shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700"
                style={{ left: sidebarOpen ? '320px' : '0' }}
            >
                <svg className={`w-5 h-5 text-gray-600 dark:text-gray-400 transition-transform ${sidebarOpen ? '' : 'rotate-180'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
            </button>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900">
                <div className="max-w-4xl mx-auto p-6">
                    {renderContent()}

                    {/* Actions */}
                    {selectedContent && (
                        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
                            <button
                                onClick={() => markAsComplete(selectedContent.id)}
                                disabled={completedContents.has(selectedContent.id)}
                                className={`px-4 py-2 rounded-lg font-medium ${completedContents.has(selectedContent.id)
                                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                    : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                                    }`}
                            >
                                {completedContents.has(selectedContent.id) ? '✓ Completed' : 'Mark as Complete'}
                            </button>
                            <button
                                onClick={goToNextContent}
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                            >
                                Next Lesson →
                            </button>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
