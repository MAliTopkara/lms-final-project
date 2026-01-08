'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { courseApi, questionApi, examApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

// Types
interface Course {
  id: string;
  title: string;
}

interface Question {
  id: string;
  questionText?: string;
  text?: string;
  type: string;
  difficulty: string;
  points: number;
  tags: string[];
  options?: any;
}

interface ExamFormData {
  title: string;
  description: string;
  courseId: string;
  duration: number;
  passingScore: number;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showResults: boolean;
  showCorrectAnswers: boolean;
  startDate: string;
  endDate: string;
  requireSEB: boolean;
  sebConfigKey: string;
  allowedBrowserKeys: string[];
  enableProctoring: boolean;
  proctoringSettings: {
    webcamRequired: boolean;
    screenRecording: boolean;
    tabSwitchDetection: boolean;
    faceDetection: boolean;
  };
  isPublished: boolean;
  instructions: string;
}

const QUESTION_TYPES = [
  { value: 'multiple_choice', label: 'Multiple Choice' },
  { value: 'multiple_select', label: 'Multiple Select' },
  { value: 'true_false', label: 'True/False' },
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'essay', label: 'Essay' },
  { value: 'fill_blank', label: 'Fill in the Blank' },
  { value: 'matching', label: 'Matching' },
  { value: 'ordering', label: 'Ordering' },
  { value: 'calculation', label: 'Calculation' },
  { value: 'hotspot', label: 'Hotspot' },
  { value: 'code_runner', label: 'Code Runner' },
  { value: 'file_upload', label: 'File Upload' },
];

const DIFFICULTY_LEVELS = [
  { value: 'easy', label: 'Easy', color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' },
  { value: 'medium', label: 'Medium', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' },
  { value: 'hard', label: 'Hard', color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' },
];

export default function EditExamPage() {
  const router = useRouter();
  const params = useParams();
  const examId = params.id as string;
  const { user, isLoading: authLoading, isInstructor } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Data
  const [courses, setCourses] = useState<Course[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<Question[]>([]);

  // Filters for question bank
  const [questionFilters, setQuestionFilters] = useState({
    type: '',
    difficulty: '',
    search: '',
  });

  // Form data
  const [formData, setFormData] = useState<ExamFormData>({
    title: '',
    description: '',
    courseId: '',
    duration: 60,
    passingScore: 60,
    maxAttempts: 1,
    shuffleQuestions: false,
    shuffleOptions: false,
    showResults: true,
    showCorrectAnswers: false,
    startDate: '',
    endDate: '',
    requireSEB: false,
    sebConfigKey: '',
    allowedBrowserKeys: [],
    enableProctoring: false,
    proctoringSettings: {
      webcamRequired: false,
      screenRecording: false,
      tabSwitchDetection: true,
      faceDetection: false,
    },
    isPublished: false,
    instructions: '',
  });

  // Tab state
  const [activeTab, setActiveTab] = useState<'basic' | 'questions' | 'settings' | 'security'>('basic');

  // Fetch exam data
  const fetchExam = useCallback(async () => {
    if (!examId) return;

    setIsLoading(true);
    try {
      const response = await examApi.getById(examId);
      const exam = response.data.exam || response.data;

      // Format dates for datetime-local input
      const formatDateForInput = (dateString: string | null | undefined) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toISOString().slice(0, 16);
      };

      setFormData({
        title: exam.title || '',
        description: exam.description || '',
        courseId: exam.courseId || '',
        duration: exam.duration || 60,
        passingScore: exam.passingScore || 60,
        maxAttempts: exam.maxAttempts || 1,
        shuffleQuestions: exam.shuffleQuestions || false,
        shuffleOptions: exam.shuffleOptions || false,
        showResults: exam.showResults !== false,
        showCorrectAnswers: exam.showCorrectAnswers || false,
        startDate: formatDateForInput(exam.startTime),
        endDate: formatDateForInput(exam.endTime),
        requireSEB: exam.requireSEB || false,
        sebConfigKey: exam.configKey || exam.sebConfigKey || '',
        allowedBrowserKeys: exam.allowedBrowserKeys || [],
        enableProctoring: exam.enableProctoring || false,
        proctoringSettings: {
          webcamRequired: exam.proctoringSettings?.webcamRequired || false,
          screenRecording: exam.proctoringSettings?.screenRecording || false,
          tabSwitchDetection: exam.proctoringSettings?.tabSwitchDetection !== false,
          faceDetection: exam.proctoringSettings?.faceDetection || false,
        },
        isPublished: exam.isPublished || false,
        instructions: exam.instructions || '',
      });

      // Set selected questions from quiz if available
      if (exam.quiz?.questions) {
        setSelectedQuestions(exam.quiz.questions.map((q: any) => ({
          id: q.id,
          questionText: q.questionText,
          type: q.type,
          difficulty: q.difficulty,
          points: q.points || 1,
          tags: q.tags || [],
        })));
      }
    } catch (err: any) {
      console.error('Failed to fetch exam:', err);
      setError(err.response?.data?.message || 'Failed to load exam');
    } finally {
      setIsLoading(false);
    }
  }, [examId]);

  // Fetch courses
  const fetchCourses = useCallback(async () => {
    try {
      const response = await courseApi.getMyCourses().catch(() => ({ data: { courses: [] } }));
      setCourses(response.data.courses || response.data || []);
    } catch (err) {
      console.error('Failed to fetch courses:', err);
    }
  }, []);

  // Fetch questions
  const fetchQuestions = useCallback(async () => {
    try {
      const params: any = { limit: 100 };
      if (questionFilters.type) params.type = questionFilters.type;
      if (questionFilters.difficulty) params.difficulty = questionFilters.difficulty;

      const response = await questionApi.getAll(params).catch(() => ({ data: { questions: [] } }));
      let fetchedQuestions = response.data.questions || response.data || [];

      // Client-side search filter
      if (questionFilters.search) {
        const searchLower = questionFilters.search.toLowerCase();
        fetchedQuestions = fetchedQuestions.filter((q: Question) =>
          q.questionText?.toLowerCase().includes(searchLower) ||
          q.tags?.some(tag => tag.toLowerCase().includes(searchLower))
        );
      }

      setQuestions(fetchedQuestions);
    } catch (err) {
      console.error('Failed to fetch questions:', err);
    }
  }, [questionFilters]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    if (!authLoading && isInstructor && examId) {
      fetchCourses();
      fetchQuestions();
      fetchExam();
    }
  }, [authLoading, isInstructor, router, examId, fetchCourses, fetchQuestions, fetchExam]);

  // Update form data
  const updateFormData = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setSuccess(null);
  };

  // Update proctoring settings
  const updateProctoringSettings = (field: string, value: boolean) => {
    setFormData(prev => ({
      ...prev,
      proctoringSettings: { ...prev.proctoringSettings, [field]: value },
    }));
    setSuccess(null);
  };

  // Toggle question selection
  const toggleQuestionSelection = (question: Question) => {
    setSelectedQuestions(prev => {
      const isSelected = prev.some(q => q.id === question.id);
      if (isSelected) {
        return prev.filter(q => q.id !== question.id);
      } else {
        return [...prev, question];
      }
    });
    setSuccess(null);
  };

  // Calculate total points
  const totalPoints = selectedQuestions.reduce((sum, q) => sum + (q.points || 1), 0);

  // Get difficulty badge color
  const getDifficultyColor = (difficulty: string) => {
    const level = DIFFICULTY_LEVELS.find(d => d.value === difficulty);
    return level?.color || 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
  };

  // Save exam
  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updateData = {
        title: formData.title,
        description: formData.description,
        duration: formData.duration,
        passingScore: formData.passingScore,
        maxAttempts: formData.maxAttempts,
        shuffleQuestions: formData.shuffleQuestions,
        shuffleOptions: formData.shuffleOptions,
        showResults: formData.showResults,
        showCorrectAnswers: formData.showCorrectAnswers,
        startTime: formData.startDate || null,
        endTime: formData.endDate || null,
        requireSEB: formData.requireSEB,
        configKey: formData.sebConfigKey || null,
        allowedBrowserKeys: formData.allowedBrowserKeys,
        enableProctoring: formData.enableProctoring,
        proctoringSettings: formData.proctoringSettings,
        isPublished: formData.isPublished,
        instructions: formData.instructions,
      };

      await examApi.update(examId, updateData);
      setSuccess('Exam updated successfully!');
    } catch (err: any) {
      console.error('Failed to update exam:', err);
      setError(err.response?.data?.message || 'Failed to update exam');
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle publish status
  const handleTogglePublish = async () => {
    setIsSaving(true);
    setError(null);

    try {
      await examApi.update(examId, { isPublished: !formData.isPublished });
      setFormData(prev => ({ ...prev, isPublished: !prev.isPublished }));
      setSuccess(`Exam ${!formData.isPublished ? 'published' : 'unpublished'} successfully!`);
    } catch (err: any) {
      console.error('Failed to toggle publish:', err);
      setError(err.response?.data?.message || 'Failed to update exam status');
    } finally {
      setIsSaving(false);
    }
  };

  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading exam...</p>
        </div>
      </div>
    );
  }

  // Access denied
  if (!isInstructor) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Access Denied</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">You need instructor privileges to access this page.</p>
          <Link href="/dashboard" className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href={`/instructor/exams/${examId}`} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Edit Exam</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">{formData.title}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            formData.isPublished
              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
              : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
          }`}>
            {formData.isPublished ? 'Published' : 'Draft'}
          </span>
          <Button
            variant="outline"
            onClick={handleTogglePublish}
            disabled={isSaving}
          >
            {formData.isPublished ? 'Unpublish' : 'Publish'}
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            isLoading={isSaving}
          >
            Save Changes
          </Button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-red-600 dark:text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-red-600 dark:text-red-400">{error}</p>
          </div>
        </div>
      )}

      {success && (
        <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-green-600 dark:text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-green-600 dark:text-green-400">{success}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex gap-6">
          {(['basic', 'questions', 'settings', 'security'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors capitalize ${
                activeTab === tab
                  ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
            >
              {tab === 'basic' ? 'Basic Info' : tab}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        {/* Basic Info Tab */}
        {activeTab === 'basic' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <Input
                  label="Exam Title"
                  value={formData.title}
                  onChange={(e) => updateFormData('title', e.target.value)}
                  placeholder="Enter exam title"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => updateFormData('description', e.target.value)}
                  placeholder="Enter exam description"
                  rows={4}
                  className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2.5 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Instructions
                </label>
                <textarea
                  value={formData.instructions}
                  onChange={(e) => updateFormData('instructions', e.target.value)}
                  placeholder="Enter exam instructions for students"
                  rows={4}
                  className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2.5 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Course
                </label>
                <select
                  value={formData.courseId}
                  onChange={(e) => updateFormData('courseId', e.target.value)}
                  className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  disabled
                >
                  <option value="">Select a course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-500">Course cannot be changed after creation</p>
              </div>

              <div>
                <Input
                  label="Duration (minutes)"
                  type="number"
                  value={formData.duration}
                  onChange={(e) => updateFormData('duration', parseInt(e.target.value) || 0)}
                  min={1}
                  max={480}
                />
              </div>
            </div>
          </div>
        )}

        {/* Questions Tab */}
        {activeTab === 'questions' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Selected Questions</h2>
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  Selected: <span className="font-medium text-gray-900 dark:text-white">{selectedQuestions.length}</span> questions |
                  Total Points: <span className="font-medium text-gray-900 dark:text-white">{totalPoints}</span>
                </span>
              </div>
            </div>

            {/* Question Filters */}
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search questions..."
                    value={questionFilters.search}
                    onChange={(e) => setQuestionFilters(prev => ({ ...prev, search: e.target.value }))}
                    className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              </div>

              <select
                value={questionFilters.type}
                onChange={(e) => setQuestionFilters(prev => ({ ...prev, type: e.target.value }))}
                className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Types</option>
                {QUESTION_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>

              <select
                value={questionFilters.difficulty}
                onChange={(e) => setQuestionFilters(prev => ({ ...prev, difficulty: e.target.value }))}
                className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Difficulties</option>
                {DIFFICULTY_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>{level.label}</option>
                ))}
              </select>
            </div>

            {/* Question List */}
            <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
              {questions.length === 0 ? (
                <div className="text-center py-12">
                  <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-gray-500 dark:text-gray-400">No questions found</p>
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50 sticky top-0">
                      <tr>
                        <th className="w-12 py-3 px-4 text-left">
                          <span className="sr-only">Select</span>
                        </th>
                        <th className="py-3 px-4 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Question</th>
                        <th className="py-3 px-4 text-center text-sm font-medium text-gray-500 dark:text-gray-400">Type</th>
                        <th className="py-3 px-4 text-center text-sm font-medium text-gray-500 dark:text-gray-400">Difficulty</th>
                        <th className="py-3 px-4 text-center text-sm font-medium text-gray-500 dark:text-gray-400">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
                      {questions.map((question) => {
                        const isSelected = selectedQuestions.some(q => q.id === question.id);
                        return (
                          <tr
                            key={question.id}
                            onClick={() => toggleQuestionSelection(question)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-900/20'
                                : 'hover:bg-gray-50 dark:hover:bg-gray-700/25'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleQuestionSelection(question)}
                                className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <p className="text-sm text-gray-900 dark:text-white line-clamp-2">{question.questionText}</p>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="text-xs text-gray-600 dark:text-gray-400">
                                {QUESTION_TYPES.find(t => t.value === question.type)?.label || question.type}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className={`px-2 py-1 text-xs rounded-full ${getDifficultyColor(question.difficulty)}`}>
                                {question.difficulty}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="text-sm font-medium text-gray-900 dark:text-white">{question.points || 1}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Selected Questions Summary */}
            {selectedQuestions.length > 0 && (
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">Selected Questions ({selectedQuestions.length})</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedQuestions.map((q, idx) => (
                    <span
                      key={q.id}
                      className="inline-flex items-center px-2 py-1 bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 text-xs rounded"
                    >
                      Q{idx + 1}: {(q.questionText || '').substring(0, 30)}...
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleQuestionSelection(q);
                        }}
                        className="ml-1 hover:text-blue-600 dark:hover:text-blue-300"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Input
                  label="Passing Score (%)"
                  type="number"
                  value={formData.passingScore}
                  onChange={(e) => updateFormData('passingScore', parseInt(e.target.value) || 0)}
                  min={0}
                  max={100}
                />
              </div>

              <div>
                <Input
                  label="Maximum Attempts"
                  type="number"
                  value={formData.maxAttempts}
                  onChange={(e) => updateFormData('maxAttempts', parseInt(e.target.value) || 1)}
                  min={1}
                  max={10}
                />
              </div>

              <div>
                <Input
                  label="Start Date (Optional)"
                  type="datetime-local"
                  value={formData.startDate}
                  onChange={(e) => updateFormData('startDate', e.target.value)}
                />
              </div>

              <div>
                <Input
                  label="End Date (Optional)"
                  type="datetime-local"
                  value={formData.endDate}
                  onChange={(e) => updateFormData('endDate', e.target.value)}
                />
              </div>
            </div>

            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-4">Display Options</h3>
              <div className="space-y-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.shuffleQuestions}
                    onChange={(e) => updateFormData('shuffleQuestions', e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">Shuffle questions for each attempt</span>
                </label>

                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.shuffleOptions}
                    onChange={(e) => updateFormData('shuffleOptions', e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">Shuffle answer options</span>
                </label>

                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.showResults}
                    onChange={(e) => updateFormData('showResults', e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">Show results after submission</span>
                </label>

                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.showCorrectAnswers}
                    onChange={(e) => updateFormData('showCorrectAnswers', e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">Show correct answers after submission</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            {/* Safe Exam Browser */}
            <Card variant="bordered" padding="md">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-medium text-gray-900 dark:text-white">Safe Exam Browser (SEB)</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Require students to use Safe Exam Browser for enhanced security
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.requireSEB}
                    onChange={(e) => updateFormData('requireSEB', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {formData.requireSEB && (
                <div className="mt-4 space-y-4">
                  <Input
                    label="SEB Configuration Key"
                    value={formData.sebConfigKey}
                    onChange={(e) => updateFormData('sebConfigKey', e.target.value)}
                    placeholder="Enter SEB configuration key"
                  />

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Allowed Browser Keys (Optional)
                    </label>
                    <textarea
                      value={formData.allowedBrowserKeys.join('\n')}
                      onChange={(e) => updateFormData('allowedBrowserKeys', e.target.value.split('\n').filter(k => k.trim()))}
                      placeholder="Enter one browser key per line"
                      rows={3}
                      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2.5 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}
            </Card>

            {/* Proctoring */}
            <Card variant="bordered" padding="md">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-medium text-gray-900 dark:text-white">Proctoring</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Enable monitoring features to prevent cheating
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.enableProctoring}
                    onChange={(e) => updateFormData('enableProctoring', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {formData.enableProctoring && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center p-3 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <input
                      type="checkbox"
                      checked={formData.proctoringSettings.webcamRequired}
                      onChange={(e) => updateProctoringSettings('webcamRequired', e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                    />
                    <div className="ml-3">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">Webcam Recording</span>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Record student webcam during exam</p>
                    </div>
                  </label>

                  <label className="flex items-center p-3 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <input
                      type="checkbox"
                      checked={formData.proctoringSettings.screenRecording}
                      onChange={(e) => updateProctoringSettings('screenRecording', e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                    />
                    <div className="ml-3">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">Screen Recording</span>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Record student screen during exam</p>
                    </div>
                  </label>

                  <label className="flex items-center p-3 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <input
                      type="checkbox"
                      checked={formData.proctoringSettings.tabSwitchDetection}
                      onChange={(e) => updateProctoringSettings('tabSwitchDetection', e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                    />
                    <div className="ml-3">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">Tab Switch Detection</span>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Detect when student switches tabs/windows</p>
                    </div>
                  </label>

                  <label className="flex items-center p-3 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <input
                      type="checkbox"
                      checked={formData.proctoringSettings.faceDetection}
                      onChange={(e) => updateProctoringSettings('faceDetection', e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                    />
                    <div className="ml-3">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">Face Detection</span>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Detect if face is not visible or multiple faces</p>
                    </div>
                  </label>
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
