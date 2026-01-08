'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { enrollmentApi, gradebookApi } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface Course {
    id: string;
    title: string;
}

interface GradeItem {
    columnId: string;
    name: string;
    weight: number;
    maxScore: number;
    score: number | null;
    percentage: number | null;
}

interface GradesData {
    course: {
        id: string;
        title: string;
        instructor: string | null;
    };
    grades: GradeItem[];
    summary: {
        totalWeight: number;
        weightedAverage: number | null;
    };
}

export default function MyGradesPage() {
    const router = useRouter();
    const { user, isLoading: authLoading } = useAuth();

    const [courses, setCourses] = useState<Course[]>([]);
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [gradesData, setGradesData] = useState<GradesData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fetch enrolled courses
    useEffect(() => {
        const fetchCourses = async () => {
            try {
                // Fetch all enrollments (not just active)
                const response = await enrollmentApi.getMyEnrollments({});
                const enrollments = response.data.enrollments || response.data || [];

                // Filter and map courses
                const courseList = enrollments
                    .filter((e: any) => e.course && e.status !== 'dropped')
                    .map((e: any) => ({
                        id: e.course.id,
                        title: e.course.title
                    }));

                // Remove duplicates by course id
                const uniqueCourses = courseList.filter((course: Course, index: number, self: Course[]) =>
                    index === self.findIndex((c) => c.id === course.id)
                );

                setCourses(uniqueCourses);
            } catch (err) {
                console.error('Failed to fetch courses:', err);
            }
        };
        if (!authLoading && user) {
            fetchCourses();
        }
    }, [authLoading, user]);

    // Fetch grades when course selected
    const fetchGrades = useCallback(async () => {
        if (!selectedCourseId) {
            setGradesData(null);
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const response = await gradebookApi.getStudentGrades(selectedCourseId);
            setGradesData(response.data);
        } catch (err: any) {
            console.error('Failed to fetch grades:', err);
            if (err.response?.status === 403) {
                setError('Bu derse kayıtlı değilsiniz.');
            } else {
                setError('Notlar yüklenemedi. Lütfen tekrar deneyin.');
            }
        } finally {
            setIsLoading(false);
        }
    }, [selectedCourseId]);

    useEffect(() => {
        fetchGrades();
    }, [fetchGrades]);

    // Get letter grade
    const getLetterGrade = (percentage: number | null): string => {
        if (percentage === null) return '-';
        if (percentage >= 90) return 'AA';
        if (percentage >= 85) return 'BA';
        if (percentage >= 80) return 'BB';
        if (percentage >= 75) return 'CB';
        if (percentage >= 70) return 'CC';
        if (percentage >= 65) return 'DC';
        if (percentage >= 60) return 'DD';
        if (percentage >= 50) return 'FD';
        return 'FF';
    };

    // Loading state
    if (authLoading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">📊 Notlarım</h1>
                <p className="text-gray-600 dark:text-gray-400 mt-1">Derslerinizden aldığınız notları görüntüleyin</p>
            </div>

            {/* Course Selection */}
            <Card>
                <CardContent className="p-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Ders Seçin
                    </label>
                    <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="w-full max-w-md px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    >
                        <option value="">-- Bir ders seçin --</option>
                        {courses.map(course => (
                            <option key={course.id} value={course.id}>{course.title}</option>
                        ))}
                    </select>
                </CardContent>
            </Card>

            {/* Error */}
            {error && (
                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
                    <p className="text-red-600 dark:text-red-400">{error}</p>
                </div>
            )}

            {/* Loading */}
            {isLoading && (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
            )}

            {/* Grades Table */}
            {gradesData && !isLoading && (
                <Card>
                    <CardHeader>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div>
                                <CardTitle>{gradesData.course.title}</CardTitle>
                                {gradesData.course.instructor && (
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        Eğitmen: {gradesData.course.instructor}
                                    </p>
                                )}
                            </div>
                            {gradesData.summary.weightedAverage !== null && (
                                <div className="text-right">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Ağırlıklı Ortalama</p>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-2xl font-bold ${gradesData.summary.weightedAverage >= 60
                                            ? 'text-green-600 dark:text-green-400'
                                            : 'text-red-600 dark:text-red-400'
                                            }`}>
                                            {gradesData.summary.weightedAverage}%
                                        </span>
                                        <span className="text-lg font-semibold text-gray-600 dark:text-gray-400">
                                            ({getLetterGrade(gradesData.summary.weightedAverage)})
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent>
                        {gradesData.grades.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-gray-500 dark:text-gray-400">
                                    Bu ders için henüz not girişi yapılmamış.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-gray-200 dark:border-gray-700">
                                            <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Değerlendirme</th>
                                            <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Ağırlık</th>
                                            <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Puan</th>
                                            <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Yüzde</th>
                                            <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Harf Notu</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {gradesData.grades.map(grade => (
                                            <tr key={grade.columnId} className="border-b border-gray-100 dark:border-gray-700/50">
                                                <td className="py-4 px-4">
                                                    <span className="font-medium text-gray-900 dark:text-white">{grade.name}</span>
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    <span className="text-sm text-blue-600 dark:text-blue-400">{grade.weight}%</span>
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    {grade.score !== null ? (
                                                        <span className="font-medium text-gray-900 dark:text-white">
                                                            {grade.score} / {grade.maxScore}
                                                        </span>
                                                    ) : (
                                                        <span className="text-gray-400">-</span>
                                                    )}
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    {grade.percentage !== null ? (
                                                        <span className={`font-medium ${grade.percentage >= 60 ? 'text-green-600' : 'text-red-600'
                                                            }`}>
                                                            {grade.percentage}%
                                                        </span>
                                                    ) : (
                                                        <span className="text-gray-400">-</span>
                                                    )}
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    <span className={`inline-flex items-center justify-center w-10 h-10 rounded-full font-bold ${grade.percentage === null ? 'bg-gray-100 text-gray-400 dark:bg-gray-700' :
                                                        grade.percentage >= 60 ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                                            'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                                        }`}>
                                                        {getLetterGrade(grade.percentage)}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Summary */}
                        {gradesData.grades.length > 0 && (
                            <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                                <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                                    <span>Toplam Ağırlık: {gradesData.summary.totalWeight}%</span>
                                    {gradesData.summary.totalWeight !== 100 && (
                                        <span className="text-orange-600 dark:text-orange-400">
                                            ⚠️ Toplam ağırlık %100 olmalı
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* No Course Selected */}
            {!selectedCourseId && !isLoading && (
                <Card>
                    <CardContent className="p-12 text-center">
                        <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                            Notlarınızı Görüntüleyin
                        </h3>
                        <p className="text-gray-500 dark:text-gray-400">
                            Yukarıdan bir ders seçerek notlarınızı görüntüleyebilirsiniz.
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
