'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { courseApi, plagiarismApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

interface Course {
    id: string;
    title: string;
}

interface GradeableItem {
    id: string;
    title: string;
    type: 'assignment' | 'content';
}

interface PlagiarismResult {
    submissionId: string;
    student: { id: string; firstName: string; lastName: string };
    highestSimilarity: number;
    matchedWith: { id: string; firstName: string; lastName: string } | null;
    flagged: boolean;
}

interface SubmissionItem {
    id: string;
    student: { id: string; firstName: string; lastName: string };
    textLength: number;
    preview: string;
    submittedAt: string;
}

export default function PlagiarismPage() {
    const router = useRouter();
    const { isLoading: authLoading, isInstructor } = useAuth();

    const [courses, setCourses] = useState<Course[]>([]);
    const [selectedCourseId, setSelectedCourseId] = useState('');
    const [items, setItems] = useState<GradeableItem[]>([]);
    const [selectedItemId, setSelectedItemId] = useState('');
    const [threshold, setThreshold] = useState(70);
    const [isChecking, setIsChecking] = useState(false);

    const [results, setResults] = useState<PlagiarismResult[]>([]);
    const [allSubmissions, setAllSubmissions] = useState<SubmissionItem[]>([]);

    const [summary, setSummary] = useState<{ totalSubmissions: number; flaggedCount: number } | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Fetch courses
    const fetchCourses = useCallback(async () => {
        try {
            const response = await courseApi.getMyCourses();
            setCourses(response.data.courses || response.data || []);
        } catch (err) {
            console.error('Failed to fetch courses:', err);
        }
    }, []);

    // Fetch items based on course modules
    const fetchItems = useCallback(async () => {
        if (!selectedCourseId) return;
        try {
            const response = await courseApi.getById(selectedCourseId);
            const course = response.data.course || response.data;
            const validItems: GradeableItem[] = [];

            if (course.modules) {
                course.modules.forEach((module: any) => {
                    if (module.contents) {
                        module.contents.forEach((content: any) => {
                            // Check for content that requires submission OR is explicitly an assignment
                            // Using 'content' type for course contents to query ContentSubmission
                            if (content.requiresSubmission || content.type === 'assignment') {
                                validItems.push({
                                    id: content.id,
                                    title: content.title,
                                    type: 'content'
                                });
                            }
                        });
                    }
                    // If modules have separate assignments array (unlikely based on Controller, but safe to check if API changes)
                    if (module.assignments) {
                        module.assignments.forEach((assign: any) => {
                            validItems.push({
                                id: assign.id,
                                title: assign.title,
                                type: 'assignment'
                            });
                        });
                    }
                });
            }
            setItems(validItems);
        } catch (err) {
            console.error('Failed to fetch items:', err);
        }
    }, [selectedCourseId]);

    useEffect(() => {
        if (!authLoading && !isInstructor) {
            router.push('/dashboard');
            return;
        }
        if (!authLoading && isInstructor) {
            fetchCourses();
        }
    }, [authLoading, isInstructor, router, fetchCourses]);

    useEffect(() => {
        if (selectedCourseId) {
            fetchItems();
            setSelectedItemId('');
            setResults([]);
            setAllSubmissions([]);
            setSummary(null);
        }
    }, [selectedCourseId, fetchItems]);

    // Run plagiarism check
    const runCheck = async () => {
        if (!selectedItemId) {
            setError('Lütfen bir içerik seçin');
            return;
        }

        const selectedItem = items.find(i => i.id === selectedItemId);
        if (!selectedItem) return;

        setIsChecking(true);
        setError(null);
        try {
            const response = await plagiarismApi.batchCheck(selectedItem.type, selectedItem.id, threshold);
            setResults(response.data.results || []);
            setAllSubmissions(response.data.allSubmissions || []);
            setSummary({
                totalSubmissions: response.data.totalSubmissions,
                flaggedCount: response.data.flaggedCount || 0
            });
        } catch (err: any) {
            setError(err.response?.data?.message || 'Kontrol başarısız oldu');
            setResults([]);
            setAllSubmissions([]);
            setSummary(null);
        } finally {
            setIsChecking(false);
        }
    };

    if (authLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">🔍 Plagiarism Kontrolü</h1>
                <p className="text-gray-600 dark:text-gray-400">Yanıt gerektiren içerikleri ve ödevleri karşılaştırın.</p>
            </div>

            {/* Selection Controls */}
            <Card>
                <CardContent className="p-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Ders</label>
                            <select
                                value={selectedCourseId}
                                onChange={(e) => setSelectedCourseId(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                            >
                                <option value="">-- Ders Seçin --</option>
                                {courses.map((course) => (
                                    <option key={course.id} value={course.id}>{course.title}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">İçerik / Ödev</label>
                            <select
                                value={selectedItemId}
                                onChange={(e) => setSelectedItemId(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                disabled={!selectedCourseId}
                            >
                                <option value="">-- Seçiniz --</option>
                                {items.map((item) => (
                                    <option key={item.id} value={item.id}>{item.title}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Eşik Değeri (%)</label>
                            <input
                                type="number"
                                value={threshold}
                                onChange={(e) => setThreshold(parseInt(e.target.value) || 70)}
                                min={10}
                                max={100}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <Button onClick={runCheck} isLoading={isChecking} disabled={isChecking || !selectedItemId}>
                            🔍 Kontrol Et & Yanıtları Getir
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Error */}
            {error && (
                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
                    <p className="text-red-600 dark:text-red-400">{error}</p>
                </div>
            )}

            {/* Results Summary */}
            {summary && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card>
                        <CardContent className="p-4 text-center">
                            <div className="text-3xl font-bold text-gray-900 dark:text-white">{summary.totalSubmissions}</div>
                            <div className="text-sm text-gray-500">Toplam Yanıt</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4 text-center">
                            <div className="text-3xl font-bold text-red-600">{summary.flaggedCount}</div>
                            <div className="text-sm text-gray-500">Benzerlik Şüphesi (%{threshold}+)</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4 text-center">
                            <div className="text-3xl font-bold text-green-600">
                                {summary.totalSubmissions - summary.flaggedCount}
                            </div>
                            <div className="text-sm text-gray-500">Şüphesiz</div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Plagiarism Matches Table */}
            {results.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>⚠️ Benzerlik Tespiti Sonuçları</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-red-50 dark:bg-red-900/10">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Öğrenci</th>
                                        <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-400">Benzerlik %</th>
                                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">En Çok Benzeyen</th>
                                        <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-400">Durum</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                    {results.map((result) => (
                                        <tr key={result.submissionId} className={result.flagged ? 'bg-red-50 dark:bg-red-900/20' : ''}>
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-gray-900 dark:text-white">
                                                    {result.student.firstName} {result.student.lastName}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`px-3 py-1 rounded-full text-sm font-bold ${result.highestSimilarity >= threshold
                                                    ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                                    : result.highestSimilarity >= 50
                                                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                                                        : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                                    }`}>
                                                    %{result.highestSimilarity.toFixed(1)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                {result.matchedWith ? (
                                                    <span className="text-gray-600 dark:text-gray-400">
                                                        {result.matchedWith.firstName} {result.matchedWith.lastName}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400">-</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                {result.flagged ? (
                                                    <span className="px-2 py-1 bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 rounded text-xs">
                                                        ⚠️ Şüpheli
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 rounded text-xs">
                                                        ✓ Temiz
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* All Submissions List (Requested Feature) */}
            {allSubmissions.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>📄 Gelen Yanıtlar ({allSubmissions.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 dark:bg-gray-800">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Öğrenci</th>
                                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Yanıt Özeti</th>
                                        <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-400">Uzunluk</th>
                                        <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Tarih</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                    {allSubmissions.map((sub) => (
                                        <tr key={sub.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                            <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                                                {sub.student.firstName} {sub.student.lastName}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-md truncate">
                                                {sub.preview || <span className="italic text-gray-400">Önizleme yok</span>}
                                            </td>
                                            <td className="px-4 py-3 text-center text-gray-500">
                                                {sub.textLength} krk
                                            </td>
                                            <td className="px-4 py-3 text-right text-gray-500">
                                                {new Date(sub.submittedAt).toLocaleDateString()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Empty State */}
            {selectedItemId && allSubmissions.length === 0 && !isChecking && !error && (
                <Card>
                    <CardContent className="p-8 text-center">
                        <p className="text-gray-500 dark:text-gray-400">
                            Bu içerik için henüz hiç yanıt gönderilmemiş.
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
