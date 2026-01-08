'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    Save,
    Settings,
    Plus,
    Trash2,
    GripVertical,
    Search,
    Filter,
    CheckSquare,
    ArrowLeft,
    Clock,
    AlertCircle,
    X
} from 'lucide-react';
import { quizApi, questionApi } from '@/lib/api';
import Button from '@/components/ui/Button';

// Types
interface Question {
    id: string;
    type: string;
    questionText: string;
    points: number;
    difficulty: 'easy' | 'medium' | 'hard';
}

interface Quiz {
    id: string;
    title: string;
    description: string;
    timeLimit: number;
    passingScore: number;
    maxAttempts: number;
    questions: Question[];
    isPublished: boolean;
}

// SortableItem Component
function SortableItem(props: any) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: props.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 1000 : 1,
        opacity: isDragging ? 0.5 : 1,
        position: 'relative' as const,
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes}>
            {props.children(listeners)}
        </div>
    );
}

export default function QuizBuilderPage() {
    const params = useParams();
    const router = useRouter();
    const courseId = params.id as string;
    const quizId = params.quizId as string;

    const [activeTab, setActiveTab] = useState<'questions' | 'settings'>('questions');
    const [quiz, setQuiz] = useState<Quiz | null>(null);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    // Question Bank State
    const [isBankModalOpen, setIsBankModalOpen] = useState(false);
    const [bankQuestions, setBankQuestions] = useState<Question[]>([]);
    const [selectedBankQuestions, setSelectedBankQuestions] = useState<string[]>([]);
    const [bankSearch, setBankSearch] = useState('');
    const [bankLoading, setBankLoading] = useState(false);

    useEffect(() => {
        fetchQuiz();
    }, [quizId]);

    const fetchQuiz = async () => {
        try {
            setLoading(true);
            const response = await quizApi.getById(quizId);
            setQuiz(response.data);
        } catch (error) {
            console.error('Failed to fetch quiz:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchBankQuestions = async () => {
        try {
            setBankLoading(true);
            // Fetch questions from the general bank
            const response = await questionApi.getAll({ search: bankSearch });

            // Filter out questions already in the quiz
            const currentQuestionIds = quiz?.questions.map(q => q.id) || [];
            const available = response.data.questions.filter(
                (q: Question) => !currentQuestionIds.includes(q.id)
            );

            setBankQuestions(available);
        } catch (error) {
            console.error('Failed to fetch bank questions:', error);
        } finally {
            setBankLoading(false);
        }
    };

    const handleAddFromBank = async () => {
        if (selectedBankQuestions.length === 0) return;

        try {
            setIsSaving(true);
            await quizApi.addQuestions(quizId, selectedBankQuestions);
            setIsBankModalOpen(false);
            setSelectedBankQuestions([]);
            fetchQuiz(); // Refresh quiz to show new questions
        } catch (error) {
            console.error('Failed to add questions:', error);
        } finally {
            setIsSaving(false);
        }
    };

    const handleRemoveQuestion = async (questionId: string) => {
        if (!confirm('Are you sure you want to remove this question from the quiz?')) return;

        try {
            await quizApi.removeQuestion(quizId, questionId);
            fetchQuiz();
        } catch (error) {
            console.error('Failed to remove question:', error);
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        if (active.id !== over?.id && quiz) {
            setQuiz((prev) => {
                if (!prev) return null;
                const oldIndex = prev.questions.findIndex((item) => item.id === active.id);
                const newIndex = prev.questions.findIndex((item) => item.id === over?.id);

                const newQuestions = arrayMove(prev.questions, oldIndex, newIndex);
                // API call to persist order would go here
                return {
                    ...prev,
                    questions: newQuestions,
                };
            });
        }
    };

    const toggleBankSelection = (id: string) => {
        setSelectedBankQuestions(prev =>
            prev.includes(id) ? prev.filter(qId => qId !== id) : [...prev, id]
        );
    };

    if (loading) {
        return <div className="p-8 text-center">Loading quiz data...</div>;
    }

    if (!quiz) {
        return <div className="p-8 text-center text-red-500">Quiz not found</div>;
    }

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-20">
            {/* Header */}
            <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.back()}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full"
                        >
                            <ArrowLeft className="w-5 h-5 text-gray-500" />
                        </button>
                        <div>
                            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                                {quiz.title}
                            </h1>
                            <p className="text-sm text-gray-500">
                                {quiz.questions.length} Questions • {quiz.questions.reduce((acc, q) => acc + q.points, 0)} Points
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant={activeTab === 'questions' ? 'primary' : 'ghost'}
                            onClick={() => setActiveTab('questions')}
                        >
                            Questions
                        </Button>
                        <Button
                            variant={activeTab === 'settings' ? 'primary' : 'ghost'}
                            onClick={() => setActiveTab('settings')}
                        >
                            Settings
                        </Button>
                    </div>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 py-8">
                {activeTab === 'questions' ? (
                    <div className="space-y-6">
                        {/* Actions */}
                        <div className="flex justify-between items-center">
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                                Quiz Questions
                            </h2>
                            <div className="flex gap-3">
                                <Button
                                    onClick={() => {
                                        setIsBankModalOpen(true);
                                        fetchBankQuestions();
                                    }}
                                    variant="outline"
                                >
                                    <Search className="w-4 h-4 mr-2" />
                                    Add from Bank
                                </Button>
                                <Button onClick={() => { /* Open create question modal */ }}>
                                    <Plus className="w-4 h-4 mr-2" />
                                    Create New
                                </Button>
                            </div>
                        </div>

                        {/* Questions List */}
                        {quiz.questions.length === 0 ? (
                            <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
                                <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                                    No questions yet
                                </h3>
                                <p className="text-gray-500 mb-6">
                                    Start by adding questions from the bank or create new ones.
                                </p>
                                <Button
                                    onClick={() => {
                                        setIsBankModalOpen(true);
                                        fetchBankQuestions();
                                    }}
                                >
                                    Browse Question Bank
                                </Button>
                            </div>
                        ) : (
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext
                                    items={quiz.questions.map(q => q.id)}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <div className="space-y-4">
                                        {quiz.questions.map((question, index) => (
                                            <SortableItem key={question.id} id={question.id}>
                                                {(listeners: any) => (
                                                    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex items-start gap-4 shadow-sm">
                                                        <div
                                                            {...listeners}
                                                            className="mt-1 text-gray-400 hover:text-gray-600 cursor-grab active:cursor-grabbing hover:bg-gray-100 dark:hover:bg-gray-700 rounded p-1"
                                                        >
                                                            <GripVertical className="w-5 h-5" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <div className="flex justify-between mb-2">
                                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 capitalize">
                                                                    {question.type.replace('_', ' ')}
                                                                </span>
                                                                <span className="text-sm text-gray-500">
                                                                    {question.points} pts
                                                                </span>
                                                            </div>
                                                            <div
                                                                className="text-gray-900 dark:text-white prose dark:prose-invert max-w-none mb-2"
                                                                dangerouslySetInnerHTML={{ __html: question.questionText }}
                                                            />
                                                            <div className="flex items-center gap-4 text-xs text-gray-500">
                                                                <span className="capitalize">Difficulty: {question.difficulty}</span>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => handleRemoveQuestion(question.id)}
                                                            className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                                                        >
                                                            <Trash2 className="w-5 h-5" />
                                                        </button>
                                                    </div>
                                                )}
                                            </SortableItem>
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        )}
                    </div>
                ) : (
                    /* Settings Tab */
                    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-6">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                            Quiz Settings
                        </h3>
                        {/* Add settings form here */}
                        <div className="text-gray-500">Settings form coming soon...</div>
                    </div>
                )}
            </main>

            {/* Question Bank Modal */}
            {isBankModalOpen && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="flex min-h-screen items-center justify-center p-4">
                        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setIsBankModalOpen(false)} />
                        <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-3xl w-full p-6 h-[80vh] flex flex-col">
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                                        Question Bank
                                    </h3>
                                    <p className="text-sm text-gray-500">
                                        Select questions to add to this quiz
                                    </p>
                                </div>
                                <button onClick={() => setIsBankModalOpen(false)}>
                                    <X className="w-6 h-6 text-gray-400/20 hover:text-gray-600" />
                                </button>
                            </div>

                            {/* Toolbar */}
                            <div className="flex gap-4 mb-6">
                                <div className="flex-1 relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <input
                                        type="text"
                                        value={bankSearch}
                                        onChange={(e) => setBankSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && fetchBankQuestions()}
                                        placeholder="Search questions..."
                                        className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                                <Button onClick={fetchBankQuestions} variant="outline" isLoading={bankLoading}>
                                    Search
                                </Button>
                            </div>

                            {/* List */}
                            <div className="flex-1 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg">
                                {bankLoading ? (
                                    <div className="h-full flex items-center justify-center text-gray-500">
                                        Loading questions...
                                    </div>
                                ) : bankQuestions.length === 0 ? (
                                    <div className="h-full flex items-center justify-center text-gray-500">
                                        No questions found
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                                        {bankQuestions.map((q) => (
                                            <div
                                                key={q.id}
                                                className={`p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer ${selectedBankQuestions.includes(q.id) ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                                                    }`}
                                                onClick={() => toggleBankSelection(q.id)}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className={`mt-1 w-5 h-5 rounded border flex items-center justify-center transition-colors ${selectedBankQuestions.includes(q.id)
                                                        ? 'bg-blue-600 border-blue-600 text-white'
                                                        : 'border-gray-300 text-transparent'
                                                        }`}>
                                                        <CheckSquare className="w-3.5 h-3.5" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span className="text-xs font-medium px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 capitalize">
                                                                {q.type}
                                                            </span>
                                                            <span className="text-xs text-gray-500">
                                                                {q.difficulty} • {q.points} pts
                                                            </span>
                                                        </div>
                                                        <div
                                                            className="text-sm text-gray-900 dark:text-white line-clamp-2"
                                                            dangerouslySetInnerHTML={{ __html: q.questionText }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                                <div className="text-sm text-gray-500">
                                    {selectedBankQuestions.length} questions selected
                                </div>
                                <div className="flex gap-3">
                                    <Button variant="outline" onClick={() => setIsBankModalOpen(false)}>
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleAddFromBank}
                                        isLoading={isSaving}
                                        disabled={selectedBankQuestions.length === 0}
                                    >
                                        Add Selected
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
