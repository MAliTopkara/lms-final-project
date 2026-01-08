'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { courseApi, gradebookApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface Course {
    id: string;
    title: string;
}

interface Column {
    id: string;
    name: string;
    weight: number;
    maxScore: number;
    orderIndex: number;
}

interface StudentGrade {
    score: number | null;
    maxScore: number;
    percentage: number | null;
}

interface Student {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
    enrolledAt: string;
    grades: { [columnId: string]: StudentGrade };
    weightedAverage: number | null;
}

interface GradebookData {
    course: { id: string; title: string };
    columns: Column[];
    students: Student[];
    totalWeight: number;
}

export default function GradebookPage() {
    const router = useRouter();
    const { isLoading: authLoading, isInstructor } = useAuth();

    const [courses, setCourses] = useState<Course[]>([]);
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [gradebookData, setGradebookData] = useState<GradebookData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Column modal
    const [showColumnModal, setShowColumnModal] = useState(false);
    const [editingColumn, setEditingColumn] = useState<Column | null>(null);
    const [columnForm, setColumnForm] = useState({ name: '', weight: '', maxScore: '100' });

    // Pending grade changes
    const [pendingChanges, setPendingChanges] = useState<{ [key: string]: string }>({});

    // Fetch courses
    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const response = await courseApi.getMyCourses();
                setCourses(response.data.courses || response.data || []);
            } catch (err) {
                console.error('Failed to fetch courses:', err);
            }
        };
        if (!authLoading && isInstructor) {
            fetchCourses();
        }
    }, [authLoading, isInstructor]);

    // Fetch gradebook when course selected
    const fetchGradebook = useCallback(async () => {
        if (!selectedCourseId) {
            setGradebookData(null);
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const response = await gradebookApi.getCourseGradebook(selectedCourseId);
            setGradebookData(response.data);
            setPendingChanges({});
        } catch (err: any) {
            console.error('Failed to fetch gradebook:', err);
            setError(err.response?.data?.message || 'Failed to load gradebook');
        } finally {
            setIsLoading(false);
        }
    }, [selectedCourseId]);

    useEffect(() => {
        fetchGradebook();
    }, [fetchGradebook]);

    // Handle grade input change
    const handleGradeChange = (studentId: string, columnId: string, value: string) => {
        const key = `${studentId}__${columnId}`;
        setPendingChanges(prev => ({ ...prev, [key]: value }));
    };

    // Get display value for a grade cell
    const getGradeValue = (studentId: string, columnId: string): string => {
        const key = `${studentId}__${columnId}`;
        if (pendingChanges[key] !== undefined) {
            return pendingChanges[key];
        }
        const grade = gradebookData?.students.find(s => s.id === studentId)?.grades[columnId];
        return grade?.score !== null && grade?.score !== undefined ? String(grade.score) : '';
    };

    // Save all pending changes
    const handleSaveAll = async () => {
        if (Object.keys(pendingChanges).length === 0) return;

        setIsSaving(true);
        try {
            const promises = Object.entries(pendingChanges).map(([key, value]) => {
                const [studentId, columnId] = key.split('__');
                return gradebookApi.updateGrade(columnId, studentId, { score: value === '' ? null : parseFloat(value) });
            });
            await Promise.all(promises);
            await fetchGradebook();
            setPendingChanges({});
        } catch (err: any) {
            console.error('Failed to save grades:', err);
            setError('Failed to save some grades');
        } finally {
            setIsSaving(false);
        }
    };

    // Add/Update column
    const handleColumnSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedCourseId) return;

        try {
            if (editingColumn) {
                await gradebookApi.updateColumn(editingColumn.id, {
                    name: columnForm.name,
                    weight: parseFloat(columnForm.weight),
                    maxScore: parseFloat(columnForm.maxScore)
                });
            } else {
                await gradebookApi.addColumn(selectedCourseId, {
                    name: columnForm.name,
                    weight: parseFloat(columnForm.weight),
                    maxScore: parseFloat(columnForm.maxScore)
                });
            }
            setShowColumnModal(false);
            setEditingColumn(null);
            setColumnForm({ name: '', weight: '', maxScore: '100' });
            await fetchGradebook();
        } catch (err: any) {
            console.error('Failed to save column:', err);
            setError(err.response?.data?.message || 'Failed to save column');
        }
    };

    // Delete column
    const handleDeleteColumn = async (columnId: string) => {
        if (!confirm('Bu sütunu silmek istediğinize emin misiniz? Tüm notlar silinecek.')) return;

        try {
            await gradebookApi.deleteColumn(columnId);
            await fetchGradebook();
        } catch (err: any) {
            console.error('Failed to delete column:', err);
            setError('Failed to delete column');
        }
    };

    // Export CSV
    const handleExport = async () => {
        if (!selectedCourseId) return;
        try {
            const response = await gradebookApi.exportGradebook(selectedCourseId);
            const blob = new Blob([response.data], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `gradebook-${selectedCourseId}.csv`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (err) {
            console.error('Export failed:', err);
            setError('Failed to export gradebook');
        }
    };

    // Loading/Auth check
    if (authLoading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!isInstructor) {
        router.push('/dashboard');
        return null;
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Gradebook</h1>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">Manage student grades with custom columns and weights</p>
                </div>
            </div>

            {/* Course Selection */}
            <Card>
                <CardContent className="p-4">
                    <div className="flex flex-wrap items-center gap-4">
                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Select Course</label>
                            <select
                                value={selectedCourseId}
                                onChange={(e) => setSelectedCourseId(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                            >
                                <option value="">-- Select a course --</option>
                                {courses.map(course => (
                                    <option key={course.id} value={course.id}>{course.title}</option>
                                ))}
                            </select>
                        </div>

                        {selectedCourseId && (
                            <>
                                <Button
                                    onClick={() => {
                                        setEditingColumn(null);
                                        setColumnForm({ name: '', weight: '', maxScore: '100' });
                                        setShowColumnModal(true);
                                    }}
                                    className="mt-6"
                                >
                                    + Add Column
                                </Button>
                                <Button variant="outline" onClick={handleExport} className="mt-6">
                                    Export CSV
                                </Button>
                            </>
                        )}
                    </div>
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

            {/* Gradebook Table */}
            {gradebookData && !isLoading && (
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>{gradebookData.course.title} - Gradebook</CardTitle>
                        <div className="flex items-center gap-4">
                            <span className={`text-sm ${gradebookData.totalWeight === 100 ? 'text-green-600' : 'text-orange-600'}`}>
                                Total Weight: {gradebookData.totalWeight}%
                                {gradebookData.totalWeight !== 100 && ' (should be 100%)'}
                            </span>
                            {Object.keys(pendingChanges).length > 0 && (
                                <Button onClick={handleSaveAll} isLoading={isSaving}>
                                    Save Changes ({Object.keys(pendingChanges).length})
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent>
                        {gradebookData.columns.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-gray-500 dark:text-gray-400 mb-4">No columns yet. Add a column to start grading.</p>
                                <Button onClick={() => setShowColumnModal(true)}>+ Add First Column</Button>
                            </div>
                        ) : gradebookData.students.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-gray-500 dark:text-gray-400">No students enrolled in this course.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-gray-200 dark:border-gray-700">
                                            <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400 sticky left-0 bg-white dark:bg-gray-800">
                                                Student
                                            </th>
                                            {gradebookData.columns.map(col => (
                                                <th key={col.id} className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400 min-w-[120px]">
                                                    <div className="flex flex-col items-center gap-1">
                                                        <span>{col.name}</span>
                                                        <span className="text-xs text-blue-600 dark:text-blue-400">{col.weight}%</span>
                                                        <div className="flex gap-1">
                                                            <button
                                                                onClick={() => {
                                                                    setEditingColumn(col);
                                                                    setColumnForm({
                                                                        name: col.name,
                                                                        weight: String(col.weight),
                                                                        maxScore: String(col.maxScore)
                                                                    });
                                                                    setShowColumnModal(true);
                                                                }}
                                                                className="text-xs text-gray-400 hover:text-blue-600"
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteColumn(col.id)}
                                                                className="text-xs text-gray-400 hover:text-red-600"
                                                            >
                                                                Delete
                                                            </button>
                                                        </div>
                                                    </div>
                                                </th>
                                            ))}
                                            <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900">
                                                Weighted Avg
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {gradebookData.students.map(student => (
                                            <tr key={student.id} className="border-b border-gray-100 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/25">
                                                <td className="py-3 px-4 sticky left-0 bg-white dark:bg-gray-800">
                                                    <div>
                                                        <p className="font-medium text-gray-900 dark:text-white">
                                                            {student.firstName} {student.lastName}
                                                        </p>
                                                        <p className="text-xs text-gray-500 dark:text-gray-400">{student.email}</p>
                                                    </div>
                                                </td>
                                                {gradebookData.columns.map(col => (
                                                    <td key={col.id} className="py-3 px-4 text-center">
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            max={col.maxScore}
                                                            step="0.1"
                                                            value={getGradeValue(student.id, col.id)}
                                                            onChange={(e) => handleGradeChange(student.id, col.id, e.target.value)}
                                                            className={`w-20 px-2 py-1 text-center border rounded ${pendingChanges[`${student.id}__${col.id}`] !== undefined
                                                                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                                                                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
                                                                } text-gray-900 dark:text-white`}
                                                            placeholder="-"
                                                        />
                                                        <span className="text-xs text-gray-400 ml-1">/{col.maxScore}</span>
                                                    </td>
                                                ))}
                                                <td className="py-3 px-4 text-center bg-gray-50 dark:bg-gray-900">
                                                    <span className={`font-semibold ${student.weightedAverage !== null && student.weightedAverage >= 60
                                                        ? 'text-green-600 dark:text-green-400'
                                                        : 'text-red-600 dark:text-red-400'
                                                        }`}>
                                                        {student.weightedAverage !== null ? `${student.weightedAverage}%` : '-'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Column Modal */}
            {showColumnModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="flex min-h-screen items-center justify-center p-4">
                        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setShowColumnModal(false)} />
                        <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                                {editingColumn ? 'Edit Column' : 'Add New Column'}
                            </h3>
                            <form onSubmit={handleColumnSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Column Name
                                    </label>
                                    <input
                                        type="text"
                                        value={columnForm.name}
                                        onChange={(e) => setColumnForm(prev => ({ ...prev, name: e.target.value }))}
                                        placeholder="e.g., Quiz 1, Midterm, Lab Report"
                                        className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Weight (%)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.1"
                                        value={columnForm.weight}
                                        onChange={(e) => setColumnForm(prev => ({ ...prev, weight: e.target.value }))}
                                        placeholder="e.g., 20"
                                        className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                        required
                                    />
                                    <p className="text-xs text-gray-500 mt-1">Total weights should sum to 100%</p>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Max Score
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={columnForm.maxScore}
                                        onChange={(e) => setColumnForm(prev => ({ ...prev, maxScore: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                        required
                                    />
                                </div>
                                <div className="flex gap-3 justify-end">
                                    <Button type="button" variant="outline" onClick={() => setShowColumnModal(false)}>
                                        Cancel
                                    </Button>
                                    <Button type="submit">
                                        {editingColumn ? 'Update' : 'Add Column'}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
