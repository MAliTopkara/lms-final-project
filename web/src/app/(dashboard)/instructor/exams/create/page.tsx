'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { courseApi, questionApi, examApi, quizApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

// Types
interface Course {
  id: string;
  title: string;
}

interface Question {
  id: string;
  questionText: string;
  type: string;
  difficulty: string;
  points: number;
  tags: string[];
  options?: any;
}

interface ExamFormData {
  // Step 1: Basic Info
  title: string;
  description: string;
  courseId: string;
  duration: number;
  // Step 3: Settings
  passingScore: number;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showResults: boolean;
  showCorrectAnswers: boolean;
  startDate: string;
  endDate: string;
  // Step 4: SEB & Proctoring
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
}

const STEPS = [
  { id: 1, name: 'Basic Info', description: 'Exam title and details' },
  { id: 2, name: 'Questions', description: 'Select questions from bank' },
  { id: 3, name: 'Settings', description: 'Configure exam behavior' },
  { id: 4, name: 'Security', description: 'SEB and proctoring' },
  { id: 5, name: 'Review', description: 'Review and publish' },
];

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

export default function CreateExamPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, isInstructor } = useAuth();

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  // Random questions modal state
  const [showRandomModal, setShowRandomModal] = useState(false);
  const [randomOptions, setRandomOptions] = useState({
    count: 5,
    type: '',
    difficulty: '',
  });
  const [isLoadingRandom, setIsLoadingRandom] = useState(false);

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
  });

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
    setIsLoading(true);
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
    } finally {
      setIsLoading(false);
    }
  }, [questionFilters]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    if (!authLoading && isInstructor) {
      fetchCourses();
      fetchQuestions();
    }
  }, [authLoading, isInstructor, router, fetchCourses, fetchQuestions]);

  // Update form data
  const updateFormData = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Update proctoring settings
  const updateProctoringSettings = (field: string, value: boolean) => {
    setFormData(prev => ({
      ...prev,
      proctoringSettings: { ...prev.proctoringSettings, [field]: value },
    }));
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
  };

  // Select all filtered questions
  const selectAllQuestions = () => {
    const newSelections = [...selectedQuestions];
    questions.forEach(q => {
      if (!newSelections.some(sq => sq.id === q.id)) {
        newSelections.push(q);
      }
    });
    setSelectedQuestions(newSelections);
  };

  // Clear all selected questions
  const clearSelectedQuestions = () => {
    setSelectedQuestions([]);
  };

  // Add random questions from pool
  const addRandomQuestions = async () => {
    if (randomOptions.count < 1) {
      setError('Please enter a valid count');
      return;
    }

    setIsLoadingRandom(true);
    try {
      const params: any = { limit: 200 };
      if (randomOptions.type) params.type = randomOptions.type;
      if (randomOptions.difficulty) params.difficulty = randomOptions.difficulty;

      const response = await questionApi.getAll(params).catch(() => ({ data: { questions: [] } }));
      let availableQuestions = response.data.questions || [];

      // Filter out already selected questions
      const selectedIds = new Set(selectedQuestions.map(q => q.id));
      availableQuestions = availableQuestions.filter((q: Question) => !selectedIds.has(q.id));

      if (availableQuestions.length === 0) {
        setError('No matching questions available');
        setIsLoadingRandom(false);
        return;
      }

      if (availableQuestions.length < randomOptions.count) {
        setError(`Only ${availableQuestions.length} questions available, wanted ${randomOptions.count}`);
      }

      // Shuffle and pick N questions (Fisher-Yates)
      const shuffled = [...availableQuestions];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      const toAdd = shuffled.slice(0, Math.min(randomOptions.count, availableQuestions.length));
      setSelectedQuestions(prev => [...prev, ...toAdd]);
      setShowRandomModal(false);
      setError(null);
    } catch (err) {
      console.error('Failed to add random questions:', err);
      setError('Failed to add random questions');
    } finally {
      setIsLoadingRandom(false);
    }
  };

  // Calculate total points
  const totalPoints = selectedQuestions.reduce((sum, q) => sum + (q.points || 1), 0);

  // Validate current step
  const validateStep = (): boolean => {
    switch (currentStep) {
      case 1:
        if (!formData.title.trim()) {
          setError('Please enter an exam title');
          return false;
        }
        if (!formData.courseId) {
          setError('Please select a course');
          return false;
        }
        if (formData.duration < 1) {
          setError('Duration must be at least 1 minute');
          return false;
        }
        break;
      case 2:
        if (selectedQuestions.length === 0) {
          setError('Please select at least one question');
          return false;
        }
        break;
      case 3:
        if (formData.passingScore < 0 || formData.passingScore > 100) {
          setError('Passing score must be between 0 and 100');
          return false;
        }
        break;
      case 4:
        if (formData.requireSEB && !formData.sebConfigKey.trim()) {
          setError('Please enter a SEB configuration key');
          return false;
        }
        break;
    }
    setError(null);
    return true;
  };

  // Navigate to next step
  const nextStep = () => {
    if (validateStep()) {
      setCurrentStep(prev => Math.min(prev + 1, 5));
    }
  };

  // Navigate to previous step
  const prevStep = () => {
    setError(null);
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  // Submit exam
  const handleSubmit = async (status: 'draft' | 'published') => {
    if (!validateStep()) return;

    setIsSaving(true);
    setError(null);

    try {
      const examData = {
        title: formData.title,
        description: formData.description,
        courseId: formData.courseId,
        duration: formData.duration,
        passingScore: formData.passingScore,
        maxAttempts: formData.maxAttempts,
        shuffleQuestions: formData.shuffleQuestions,
        shuffleOptions: formData.shuffleOptions,
        showResults: formData.showResults,
        showCorrectAnswers: formData.showCorrectAnswers,
        startDate: formData.startDate || null,
        endDate: formData.endDate || null,
        requireSEB: formData.requireSEB,
        configKey: formData.sebConfigKey || null,
        allowedBrowserKeys: formData.allowedBrowserKeys,
        enableProctoring: formData.enableProctoring,
        proctoringSettings: formData.proctoringSettings,
        questionIds: selectedQuestions.map(q => q.id),
        totalPoints,
        isPublished: status === 'published',
      };

      await examApi.create(examData);
      router.push('/instructor/exams');
    } catch (err: any) {
      console.error('Failed to create exam:', err);
      setError(err.response?.data?.message || 'Failed to create exam. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Get difficulty badge color
  const getDifficultyColor = (difficulty: string) => {
    const level = DIFFICULTY_LEVELS.find(d => d.value === difficulty);
    return level?.color || 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create New Exam</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Set up a proctored exam with custom settings
          </p>
        </div>
        <Link
          href="/instructor/exams"
          className="inline-flex items-center px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Exams
        </Link>
      </div>

      {/* Progress Steps */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <nav aria-label="Progress">
          <ol className="flex items-center">
            {STEPS.map((step, index) => (
              <li key={step.id} className={`relative ${index < STEPS.length - 1 ? 'flex-1' : ''}`}>
                <div className="flex items-center">
                  <button
                    onClick={() => {
                      if (step.id < currentStep) {
                        setCurrentStep(step.id);
                      }
                    }}
                    className={`
                      relative flex items-center justify-center w-10 h-10 rounded-full transition-colors
                      ${step.id === currentStep
                        ? 'bg-blue-600 text-white'
                        : step.id < currentStep
                          ? 'bg-green-500 text-white cursor-pointer hover:bg-green-600'
                          : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                      }
                    `}
                    disabled={step.id > currentStep}
                  >
                    {step.id < currentStep ? (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      step.id
                    )}
                  </button>
                  {index < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-4 ${step.id < currentStep ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'}`} />
                  )}
                </div>
                <div className="mt-2">
                  <span className={`text-sm font-medium ${step.id === currentStep ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}>
                    {step.name}
                  </span>
                  <p className="text-xs text-gray-400 dark:text-gray-500 hidden sm:block">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      {/* Error Display */}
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

      {/* Step Content */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
        {/* Step 1: Basic Info */}
        {currentStep === 1 && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Basic Information</h2>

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

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Course
                </label>
                <select
                  value={formData.courseId}
                  onChange={(e) => updateFormData('courseId', e.target.value)}
                  className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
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

        {/* Step 2: Question Selection */}
        {currentStep === 2 && (
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Select Questions</h2>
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

              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={selectAllQuestions}>
                  Select All
                </Button>
                <Button variant="outline" size="sm" onClick={() => setShowRandomModal(true)} className="bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800">
                  🎲 Rastgele Ekle
                </Button>
                <Button variant="ghost" size="sm" onClick={clearSelectedQuestions}>
                  Clear
                </Button>
              </div>
            </div>

            {/* Question List */}
            <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : questions.length === 0 ? (
                <div className="text-center py-12">
                  <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-gray-500 dark:text-gray-400">No questions found</p>
                  <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Try adjusting your filters</p>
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
                            className={`cursor-pointer transition-colors ${isSelected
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
                              {question.tags && question.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {question.tags.slice(0, 3).map((tag, idx) => (
                                    <span
                                      key={idx}
                                      className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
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
                      Q{idx + 1}: {q.questionText?.substring(0, 30) || 'No text'}...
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

        {/* Step 3: Settings */}
        {currentStep === 3 && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Exam Settings</h2>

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
                  helperText="How many times a student can attempt this exam"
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

        {/* Step 4: SEB & Proctoring */}
        {currentStep === 4 && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Security Settings</h2>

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
                    helperText="This key is used to verify the SEB configuration"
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
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Browser keys help verify the exam is being taken in an authorized browser
                    </p>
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
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                    <div className="flex">
                      <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <p className="text-sm text-yellow-800 dark:text-yellow-200">
                        Proctoring features require student permission for camera and screen access. Make sure to inform students before the exam.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Step 5: Review */}
        {currentStep === 5 && (
          <div className="p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Review & Publish</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Basic Info Summary */}
              <Card variant="bordered" padding="md">
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Basic Information</h3>
                <dl className="space-y-2">
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Title</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{formData.title}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Course</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">
                      {courses.find(c => c.id === formData.courseId)?.title || 'N/A'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Duration</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{formData.duration} minutes</dd>
                  </div>
                </dl>
              </Card>

              {/* Questions Summary */}
              <Card variant="bordered" padding="md">
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Questions</h3>
                <dl className="space-y-2">
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Total Questions</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{selectedQuestions.length}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Total Points</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{totalPoints}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Passing Score</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{formData.passingScore}%</dd>
                  </div>
                </dl>
              </Card>

              {/* Settings Summary */}
              <Card variant="bordered" padding="md">
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Settings</h3>
                <dl className="space-y-2">
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Max Attempts</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{formData.maxAttempts}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Shuffle Questions</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{formData.shuffleQuestions ? 'Yes' : 'No'}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Show Results</dt>
                    <dd className="text-sm font-medium text-gray-900 dark:text-white">{formData.showResults ? 'Yes' : 'No'}</dd>
                  </div>
                </dl>
              </Card>

              {/* Security Summary */}
              <Card variant="bordered" padding="md">
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Security</h3>
                <dl className="space-y-2">
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Safe Exam Browser</dt>
                    <dd className={`text-sm font-medium ${formData.requireSEB ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-white'}`}>
                      {formData.requireSEB ? 'Required' : 'Not Required'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Proctoring</dt>
                    <dd className={`text-sm font-medium ${formData.enableProctoring ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-white'}`}>
                      {formData.enableProctoring ? 'Enabled' : 'Disabled'}
                    </dd>
                  </div>
                  {formData.enableProctoring && (
                    <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                      <dt className="text-xs text-gray-500 dark:text-gray-400 mb-1">Active Features:</dt>
                      <dd className="flex flex-wrap gap-1">
                        {formData.proctoringSettings.webcamRequired && (
                          <span className="px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded">Webcam</span>
                        )}
                        {formData.proctoringSettings.screenRecording && (
                          <span className="px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded">Screen</span>
                        )}
                        {formData.proctoringSettings.tabSwitchDetection && (
                          <span className="px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded">Tab Detection</span>
                        )}
                        {formData.proctoringSettings.faceDetection && (
                          <span className="px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded">Face Detection</span>
                        )}
                      </dd>
                    </div>
                  )}
                </dl>
              </Card>
            </div>

            {formData.description && (
              <Card variant="bordered" padding="md">
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Description</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{formData.description}</p>
              </Card>
            )}
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="border-t border-gray-200 dark:border-gray-700 p-6">
          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={prevStep}
              disabled={currentStep === 1}
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Previous
            </Button>

            <div className="flex gap-3">
              {currentStep === 5 ? (
                <>
                  <Button
                    variant="outline"
                    onClick={() => handleSubmit('draft')}
                    isLoading={isSaving}
                    disabled={isSaving}
                  >
                    Save as Draft
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => handleSubmit('published')}
                    isLoading={isSaving}
                    disabled={isSaving}
                  >
                    Publish Exam
                  </Button>
                </>
              ) : (
                <Button variant="primary" onClick={nextStep}>
                  Next
                  <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Random Questions Modal */}
      {showRandomModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              🎲 Rastgele Soru Ekle
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Soru Sayısı
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={randomOptions.count}
                  onChange={(e) => setRandomOptions(prev => ({ ...prev, count: parseInt(e.target.value) || 1 }))}
                  className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Soru Türü (Opsiyonel)
                </label>
                <select
                  value={randomOptions.type}
                  onChange={(e) => setRandomOptions(prev => ({ ...prev, type: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                >
                  <option value="">Tüm Türler</option>
                  {QUESTION_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Zorluk (Opsiyonel)
                </label>
                <select
                  value={randomOptions.difficulty}
                  onChange={(e) => setRandomOptions(prev => ({ ...prev, difficulty: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                >
                  <option value="">Tüm Zorluklar</option>
                  {DIFFICULTY_LEVELS.map((level) => (
                    <option key={level.value} value={level.value}>{level.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button variant="ghost" onClick={() => setShowRandomModal(false)}>
                İptal
              </Button>
              <Button
                variant="primary"
                onClick={addRandomQuestions}
                isLoading={isLoadingRandom}
                disabled={isLoadingRandom}
              >
                Ekle
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

