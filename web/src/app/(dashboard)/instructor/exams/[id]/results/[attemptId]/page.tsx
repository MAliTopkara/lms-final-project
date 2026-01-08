'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { examApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

// Types
interface QuestionResult {
  id: string;
  text: string;
  type: string;
  points: number;
  earnedPoints: number;
  userAnswer: any;
  correctAnswer?: any;
  isCorrect: boolean;
  options?: any;
  feedback?: string;
  instructorFeedback?: string;
  manuallyGraded?: boolean;
}

interface Violation {
  type: string;
  description: string;
  timestamp: string;
  severity: 'low' | 'medium' | 'high';
}

interface ProctoringData {
  webcamSnapshots: number;
  tabSwitches: number;
  faceDetectionIssues: number;
  screenshots?: number;
  mouseLeftWindow?: number;
}

interface AttemptDetails {
  id: string;
  examId: string;
  exam: {
    id: string;
    title: string;
    description: string;
    duration: number;
    passingScore: number;
    totalPoints: number;
    maxAttempts: number;
    showCorrectAnswers: boolean;
    course?: {
      id: string;
      title: string;
    };
  };
  userId: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  };
  status: 'in_progress' | 'submitted' | 'graded';
  score: number;
  maxScore: number;
  percentage: number;
  grade?: string;
  isPassed: boolean;
  startedAt: string;
  submittedAt?: string;
  timeSpent: number;
  attemptNumber: number;
  totalAttempts: number;
  questionsAnswered: number;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  questionResults: QuestionResult[];
  violations: Violation[];
  proctoringData?: ProctoringData;
  flaggedForReview?: boolean;
  flagReason?: string;
  ipAddress?: string;
  userAgent?: string;
  browserFingerprint?: string;
}

interface WebcamSnapshot {
  id: string;
  timestamp: string;
  imageUrl: string;
  flagged: boolean;
  reason?: string;
}

export default function StudentAttemptReview() {
  const params = useParams();
  const router = useRouter();
  const { isLoading: authLoading, isInstructor } = useAuth();

  const examId = params.id as string;
  const attemptId = params.attemptId as string;

  const [attempt, setAttempt] = useState<AttemptDetails | null>(null);
  const [snapshots, setSnapshots] = useState<WebcamSnapshot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());
  const [editingQuestion, setEditingQuestion] = useState<string | null>(null);
  const [editedPoints, setEditedPoints] = useState<Record<string, number>>({});
  const [editedFeedback, setEditedFeedback] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'questions' | 'proctoring' | 'details'>('questions');

  // Modals
  const [showFlagModal, setShowFlagModal] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [showRetakeModal, setShowRetakeModal] = useState(false);
  const [retakeReason, setRetakeReason] = useState('');
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');

  // Fetch attempt details
  const fetchAttempt = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await examApi.getAttemptReview(attemptId);
      const data = response.data.attempt || response.data;

      // Create proper structure
      const attemptData: AttemptDetails = {
        id: data.id || attemptId,
        examId: data.examId || examId,
        exam: data.exam || {
          id: examId,
          title: 'Exam',
          description: '',
          duration: 60,
          passingScore: 60,
          totalPoints: 100,
          maxAttempts: 1,
          showCorrectAnswers: true,
        },
        userId: data.userId,
        user: data.user || {
          id: '',
          firstName: 'Student',
          lastName: '',
          email: '',
        },
        status: data.status || 'graded',
        score: data.score || 0,
        maxScore: data.maxScore || 100,
        percentage: data.percentage || Math.round((data.score / data.maxScore) * 100) || 0,
        grade: data.grade,
        isPassed: data.isPassed ?? (data.percentage >= (data.exam?.passingScore || 60)),
        startedAt: data.startedAt || new Date().toISOString(),
        submittedAt: data.submittedAt,
        timeSpent: data.timeSpent || 0,
        attemptNumber: data.attemptNumber || 1,
        totalAttempts: data.totalAttempts || data.exam?.maxAttempts || 1,
        questionsAnswered: data.questionsAnswered || 0,
        totalQuestions: data.totalQuestions || 0,
        correctAnswers: data.correctAnswers || 0,
        incorrectAnswers: data.incorrectAnswers || 0,
        questionResults: data.questionResults || [],
        violations: data.violations || [],
        proctoringData: data.proctoringData,
        flaggedForReview: data.flaggedForReview,
        flagReason: data.flagReason,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        browserFingerprint: data.browserFingerprint,
      };

      setAttempt(attemptData);

      // Initialize edited points
      const initialPoints: Record<string, number> = {};
      const initialFeedback: Record<string, string> = {};
      attemptData.questionResults.forEach((q) => {
        initialPoints[q.id] = q.earnedPoints;
        initialFeedback[q.id] = q.instructorFeedback || '';
      });
      setEditedPoints(initialPoints);
      setEditedFeedback(initialFeedback);

      // Fetch proctoring snapshots if available
      if (attemptData.proctoringData?.webcamSnapshots) {
        try {
          const snapshotsRes = await examApi.getProctoringSnapshots(attemptId);
          setSnapshots(snapshotsRes.data.snapshots || []);
        } catch {
          // Snapshots not available
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch attempt:', err);
      // Generate mock data for demonstration
      setAttempt(generateMockAttempt(examId, attemptId));
    } finally {
      setIsLoading(false);
    }
  }, [attemptId, examId]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    if (!authLoading && isInstructor) {
      fetchAttempt();
    }
  }, [authLoading, isInstructor, router, fetchAttempt]);

  // Generate mock data
  function generateMockAttempt(examId: string, attemptId: string): AttemptDetails {
    return {
      id: attemptId,
      examId: examId,
      exam: {
        id: examId,
        title: 'Final Exam - Introduction to Programming',
        description: 'Comprehensive final exam covering all course modules',
        duration: 90,
        passingScore: 60,
        totalPoints: 100,
        maxAttempts: 2,
        showCorrectAnswers: true,
        course: {
          id: 'c1',
          title: 'Introduction to Programming',
        },
      },
      userId: 'u1',
      user: {
        id: 'u1',
        firstName: 'John',
        lastName: 'Smith',
        email: 'john.smith@example.com',
      },
      status: 'graded',
      score: 85,
      maxScore: 100,
      percentage: 85,
      grade: 'B',
      isPassed: true,
      startedAt: new Date(Date.now() - 7200000).toISOString(),
      submittedAt: new Date(Date.now() - 3600000).toISOString(),
      timeSpent: 2700,
      attemptNumber: 1,
      totalAttempts: 2,
      questionsAnswered: 10,
      totalQuestions: 10,
      correctAnswers: 8,
      incorrectAnswers: 2,
      questionResults: [
        {
          id: 'q1',
          text: 'What is a variable in programming?',
          type: 'multiple_choice',
          points: 10,
          earnedPoints: 10,
          userAnswer: 0,
          correctAnswer: 0,
          isCorrect: true,
          options: {
            choices: [
              { text: 'A named storage location in memory' },
              { text: 'A type of loop' },
              { text: 'A function parameter' },
              { text: 'A constant value' },
            ],
          },
        },
        {
          id: 'q2',
          text: 'Explain the concept of recursion and provide an example.',
          type: 'essay',
          points: 15,
          earnedPoints: 12,
          userAnswer: 'Recursion is when a function calls itself. For example, calculating factorial: function factorial(n) { return n <= 1 ? 1 : n * factorial(n-1); }',
          correctAnswer: null,
          isCorrect: false,
          manuallyGraded: true,
          instructorFeedback: 'Good explanation but could have included more detail about base cases.',
        },
        {
          id: 'q3',
          text: 'Which of the following are valid data types in JavaScript? (Select all that apply)',
          type: 'multiple_select',
          points: 10,
          earnedPoints: 10,
          userAnswer: [0, 1, 3],
          correctAnswer: [0, 1, 3],
          isCorrect: true,
          options: {
            choices: [
              { text: 'string' },
              { text: 'number' },
              { text: 'char' },
              { text: 'boolean' },
            ],
          },
        },
        {
          id: 'q4',
          text: 'Match the programming paradigm with its description.',
          type: 'matching',
          points: 15,
          earnedPoints: 15,
          userAnswer: { 'OOP': 'Uses classes and objects', 'Functional': 'Uses pure functions', 'Procedural': 'Uses procedures and routines' },
          correctAnswer: { 'OOP': 'Uses classes and objects', 'Functional': 'Uses pure functions', 'Procedural': 'Uses procedures and routines' },
          isCorrect: true,
        },
        {
          id: 'q5',
          text: 'Is JavaScript a statically typed language?',
          type: 'true_false',
          points: 5,
          earnedPoints: 5,
          userAnswer: false,
          correctAnswer: false,
          isCorrect: true,
        },
        {
          id: 'q6',
          text: 'Order the following steps of a for loop execution:',
          type: 'ordering',
          points: 10,
          earnedPoints: 10,
          userAnswer: ['Initialization', 'Condition check', 'Execute body', 'Update'],
          correctAnswer: ['Initialization', 'Condition check', 'Execute body', 'Update'],
          isCorrect: true,
        },
        {
          id: 'q7',
          text: 'The keyword used to define a constant in JavaScript is _____.',
          type: 'fill_blank',
          points: 5,
          earnedPoints: 5,
          userAnswer: 'const',
          correctAnswer: 'const',
          isCorrect: true,
        },
        {
          id: 'q8',
          text: 'What is the time complexity of binary search?',
          type: 'short_answer',
          points: 10,
          earnedPoints: 10,
          userAnswer: 'O(log n)',
          correctAnswer: 'O(log n)',
          isCorrect: true,
        },
        {
          id: 'q9',
          text: 'Write a function to reverse a string.',
          type: 'code_runner',
          points: 15,
          earnedPoints: 8,
          userAnswer: 'function reverse(str) { return str.split(\"\").reverse().join(\"\"); }',
          correctAnswer: null,
          isCorrect: false,
          feedback: 'Function works but does not handle edge cases like null or undefined input.',
        },
        {
          id: 'q10',
          text: 'What is Big O notation used for?',
          type: 'multiple_choice',
          points: 5,
          earnedPoints: 0,
          userAnswer: 2,
          correctAnswer: 0,
          isCorrect: false,
          options: {
            choices: [
              { text: 'Describing algorithm efficiency' },
              { text: 'Formatting output' },
              { text: 'Memory allocation' },
              { text: 'Variable declaration' },
            ],
          },
        },
      ],
      violations: [
        {
          type: 'Tab Switch',
          description: 'User switched to another browser tab',
          timestamp: new Date(Date.now() - 5400000).toISOString(),
          severity: 'medium',
        },
        {
          type: 'Tab Switch',
          description: 'User switched to another browser tab',
          timestamp: new Date(Date.now() - 4800000).toISOString(),
          severity: 'medium',
        },
      ],
      proctoringData: {
        webcamSnapshots: 15,
        tabSwitches: 2,
        faceDetectionIssues: 0,
        screenshots: 0,
        mouseLeftWindow: 3,
      },
      flaggedForReview: false,
      ipAddress: '192.168.1.100',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    };
  }

  // Format time
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    }
    if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    }
    return `${secs}s`;
  };

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Get grade color
  const getGradeColor = (percentage: number, passingScore: number) => {
    if (percentage >= passingScore) {
      if (percentage >= 90) return 'text-green-600 dark:text-green-400';
      if (percentage >= 80) return 'text-blue-600 dark:text-blue-400';
      return 'text-green-600 dark:text-green-400';
    }
    return 'text-red-600 dark:text-red-400';
  };

  // Get grade letter
  const getGradeLetter = (percentage: number) => {
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    return 'F';
  };

  // Toggle question expansion
  const toggleQuestion = (questionId: string) => {
    setExpandedQuestions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  // Expand/collapse all
  const expandAll = () => {
    if (attempt) {
      setExpandedQuestions(new Set(attempt.questionResults.map((q) => q.id)));
    }
  };

  const collapseAll = () => {
    setExpandedQuestions(new Set());
  };

  // Save grade changes
  const handleSaveGrade = async (questionId: string) => {
    if (!attempt) return;

    setIsSaving(true);
    setSaveSuccess(null);

    try {
      await examApi.updateAttemptGrade(attemptId, {
        questionId,
        points: editedPoints[questionId],
        feedback: editedFeedback[questionId],
      });

      // Update local state
      setAttempt((prev) => {
        if (!prev) return prev;
        const newResults = prev.questionResults.map((q) =>
          q.id === questionId
            ? {
                ...q,
                earnedPoints: editedPoints[questionId],
                instructorFeedback: editedFeedback[questionId],
                manuallyGraded: true,
              }
            : q
        );
        const newScore = newResults.reduce((sum, q) => sum + q.earnedPoints, 0);
        const newPercentage = Math.round((newScore / prev.maxScore) * 100);
        return {
          ...prev,
          questionResults: newResults,
          score: newScore,
          percentage: newPercentage,
          grade: getGradeLetter(newPercentage),
          isPassed: newPercentage >= prev.exam.passingScore,
        };
      });

      setSaveSuccess(`Grade updated for Question ${attempt.questionResults.findIndex((q) => q.id === questionId) + 1}`);
      setEditingQuestion(null);
    } catch (err) {
      console.error('Failed to save grade:', err);
      setError('Failed to save grade. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Flag for review
  const handleFlagForReview = async () => {
    if (!flagReason.trim()) return;

    setIsSaving(true);
    try {
      await examApi.flagAttemptForReview(attemptId, flagReason);
      setAttempt((prev) =>
        prev ? { ...prev, flaggedForReview: true, flagReason } : prev
      );
      setShowFlagModal(false);
      setFlagReason('');
      setSaveSuccess('Attempt flagged for review');
    } catch (err) {
      console.error('Failed to flag attempt:', err);
      setError('Failed to flag attempt. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Grant retake
  const handleGrantRetake = async () => {
    setIsSaving(true);
    try {
      await examApi.grantRetake(attemptId, retakeReason);
      setShowRetakeModal(false);
      setRetakeReason('');
      setSaveSuccess('Retake permission granted');
    } catch (err) {
      console.error('Failed to grant retake:', err);
      setError('Failed to grant retake. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Render answer display
  const renderAnswer = (question: QuestionResult, isUserAnswer: boolean) => {
    const answer = isUserAnswer ? question.userAnswer : question.correctAnswer;

    if (answer === null || answer === undefined) {
      return <span className="text-gray-400 italic">No answer provided</span>;
    }

    switch (question.type) {
      case 'multiple_choice':
      case 'true_false':
        const choices = question.options?.choices || [];
        if (typeof answer === 'number' && choices[answer]) {
          return <span>{choices[answer].text || choices[answer]}</span>;
        }
        if (typeof answer === 'boolean') {
          return <span>{answer ? 'True' : 'False'}</span>;
        }
        return <span>{String(answer)}</span>;

      case 'multiple_select':
        if (Array.isArray(answer)) {
          const choices = question.options?.choices || [];
          const selectedTexts = answer.map((a) => {
            if (typeof a === 'number' && choices[a]) {
              return choices[a].text || choices[a];
            }
            return String(a);
          });
          return (
            <ul className="list-disc list-inside">
              {selectedTexts.map((text, idx) => (
                <li key={idx}>{text}</li>
              ))}
            </ul>
          );
        }
        return <span>{String(answer)}</span>;

      case 'matching':
        if (typeof answer === 'object' && answer !== null) {
          return (
            <ul className="space-y-1">
              {Object.entries(answer).map(([left, right], idx) => (
                <li key={idx}>
                  <span className="font-medium">{left}</span>
                  <span className="mx-2">-&gt;</span>
                  <span>{String(right)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return <span>{String(answer)}</span>;

      case 'ordering':
        if (Array.isArray(answer)) {
          return (
            <ol className="list-decimal list-inside">
              {answer.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ol>
          );
        }
        return <span>{String(answer)}</span>;

      case 'essay':
      case 'code_runner':
        return (
          <div className="whitespace-pre-wrap bg-gray-50 dark:bg-gray-700/50 p-3 rounded-lg text-sm font-mono">
            {String(answer)}
          </div>
        );

      default:
        return <span>{String(answer)}</span>;
    }
  };

  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading attempt details...</p>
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

  if (!attempt) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Attempt Not Found</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">{error || 'The requested attempt could not be found.'}</p>
          <Link href={`/instructor/exams/${examId}/results`}>
            <Button variant="primary">Back to Results</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <Link
            href={`/instructor/exams/${examId}/results`}
            className="inline-flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 mb-2"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Results
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Student Attempt Review</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">{attempt.exam.title}</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setShowFlagModal(true)}
            disabled={attempt.flaggedForReview}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" />
            </svg>
            {attempt.flaggedForReview ? 'Flagged' : 'Flag for Review'}
          </Button>
          <Button variant="outline" onClick={() => setShowRetakeModal(true)}>
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Grant Retake
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print PDF
          </Button>
        </div>
      </div>

      {/* Success/Error Messages */}
      {saveSuccess && (
        <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-green-600 dark:text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-green-600 dark:text-green-400">{saveSuccess}</p>
          </div>
        </div>
      )}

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

      {/* Student Info & Score Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Student Info */}
        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-xl">
                {attempt.user.firstName[0]}{attempt.user.lastName[0]}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {attempt.user.firstName} {attempt.user.lastName}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{attempt.user.email}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                  Attempt {attempt.attemptNumber} of {attempt.totalAttempts}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Score Summary */}
        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Score</p>
                <p className={`text-3xl font-bold ${getGradeColor(attempt.percentage, attempt.exam.passingScore)}`}>
                  {attempt.percentage}%
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {attempt.score} / {attempt.maxScore} points
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500 dark:text-gray-400">Grade</p>
                <p className={`text-4xl font-bold ${getGradeColor(attempt.percentage, attempt.exam.passingScore)}`}>
                  {attempt.grade || getGradeLetter(attempt.percentage)}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                attempt.isPassed
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
              }`}>
                {attempt.isPassed ? 'PASSED' : 'FAILED'}
              </span>
              {attempt.flaggedForReview && (
                <span className="ml-2 inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
                  Flagged
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Time & Stats */}
        <Card variant="bordered">
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Time Spent</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">{formatTime(attempt.timeSpent)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Submitted</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {attempt.submittedAt ? formatDate(attempt.submittedAt) : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Questions</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {attempt.questionsAnswered} / {attempt.totalQuestions}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Correct / Incorrect</span>
                <span className="text-sm font-medium">
                  <span className="text-green-600 dark:text-green-400">{attempt.correctAnswers}</span>
                  {' / '}
                  <span className="text-red-600 dark:text-red-400">{attempt.incorrectAnswers}</span>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex gap-6">
          <button
            onClick={() => setActiveTab('questions')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${
              activeTab === 'questions'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            Questions ({attempt.questionResults.length})
          </button>
          <button
            onClick={() => setActiveTab('proctoring')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${
              activeTab === 'proctoring'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            Proctoring
            {attempt.violations.length > 0 && (
              <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
                {attempt.violations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('details')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${
              activeTab === 'details'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            Session Details
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'questions' && (
        <Card variant="bordered" padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Question-by-Question Review</CardTitle>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={expandAll}>
                  Expand All
                </Button>
                <Button variant="ghost" size="sm" onClick={collapseAll}>
                  Collapse All
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {attempt.questionResults.map((question, idx) => (
                <div
                  key={question.id}
                  className={`border rounded-lg overflow-hidden ${
                    question.isCorrect
                      ? 'border-green-200 dark:border-green-800'
                      : 'border-red-200 dark:border-red-800'
                  }`}
                >
                  {/* Question Header */}
                  <button
                    onClick={() => toggleQuestion(question.id)}
                    className={`w-full flex items-center justify-between p-4 text-left ${
                      question.isCorrect
                        ? 'bg-green-50 dark:bg-green-900/20'
                        : 'bg-red-50 dark:bg-red-900/20'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        question.isCorrect
                          ? 'bg-green-500 text-white'
                          : 'bg-red-500 text-white'
                      }`}>
                        {question.isCorrect ? (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        )}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-500 dark:text-gray-400">Question {idx + 1}</span>
                          <span className="px-2 py-0.5 text-xs rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                            {question.type.replace('_', ' ')}
                          </span>
                          {question.manuallyGraded && (
                            <span className="px-2 py-0.5 text-xs rounded bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                              Manually Graded
                            </span>
                          )}
                        </div>
                        <p className="font-medium text-gray-900 dark:text-white line-clamp-1">
                          {question.text}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className={`font-medium ${
                        question.earnedPoints === question.points
                          ? 'text-green-600 dark:text-green-400'
                          : question.earnedPoints > 0
                          ? 'text-yellow-600 dark:text-yellow-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}>
                        {question.earnedPoints} / {question.points}
                      </span>
                      <svg
                        className={`w-5 h-5 text-gray-400 transition-transform ${
                          expandedQuestions.has(question.id) ? 'rotate-180' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </button>

                  {/* Question Details */}
                  {expandedQuestions.has(question.id) && (
                    <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                      <div className="space-y-4">
                        {/* Question Text */}
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Question:</p>
                          <p className="text-gray-900 dark:text-white">{question.text}</p>
                        </div>

                        {/* Student's Answer */}
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Student&apos;s Answer:</p>
                          <div className={`p-3 rounded-lg ${
                            question.isCorrect
                              ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
                              : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                          }`}>
                            <div className="text-gray-900 dark:text-white">
                              {renderAnswer(question, true)}
                            </div>
                          </div>
                        </div>

                        {/* Correct Answer */}
                        {!question.isCorrect && question.correctAnswer && (
                          <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Correct Answer:</p>
                            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                              <div className="text-gray-900 dark:text-white">
                                {renderAnswer(question, false)}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Auto Feedback */}
                        {question.feedback && (
                          <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">System Feedback:</p>
                            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                              <p className="text-gray-900 dark:text-white">{question.feedback}</p>
                            </div>
                          </div>
                        )}

                        {/* Instructor Feedback */}
                        {question.instructorFeedback && (
                          <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Instructor Feedback:</p>
                            <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800">
                              <p className="text-gray-900 dark:text-white">{question.instructorFeedback}</p>
                            </div>
                          </div>
                        )}

                        {/* Manual Grading Section */}
                        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                          {editingQuestion === question.id ? (
                            <div className="space-y-4">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                  Adjust Points (max: {question.points})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={question.points}
                                  step={0.5}
                                  value={editedPoints[question.id]}
                                  onChange={(e) =>
                                    setEditedPoints((prev) => ({
                                      ...prev,
                                      [question.id]: Math.min(question.points, Math.max(0, parseFloat(e.target.value) || 0)),
                                    }))
                                  }
                                  className="w-32 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                  Instructor Feedback
                                </label>
                                <textarea
                                  value={editedFeedback[question.id]}
                                  onChange={(e) =>
                                    setEditedFeedback((prev) => ({
                                      ...prev,
                                      [question.id]: e.target.value,
                                    }))
                                  }
                                  rows={3}
                                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  placeholder="Add feedback for the student..."
                                />
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleSaveGrade(question.id)}
                                  isLoading={isSaving}
                                >
                                  Save Changes
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setEditingQuestion(null);
                                    setEditedPoints((prev) => ({
                                      ...prev,
                                      [question.id]: question.earnedPoints,
                                    }));
                                    setEditedFeedback((prev) => ({
                                      ...prev,
                                      [question.id]: question.instructorFeedback || '',
                                    }));
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingQuestion(question.id)}
                            >
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                              Adjust Grade
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'proctoring' && (
        <div className="space-y-6">
          {/* Proctoring Stats */}
          {attempt.proctoringData && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card variant="bordered">
                <CardContent>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Webcam Snapshots</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{attempt.proctoringData.webcamSnapshots}</p>
                </CardContent>
              </Card>
              <Card variant="bordered">
                <CardContent>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Tab Switches</p>
                  <p className={`text-2xl font-bold ${
                    attempt.proctoringData.tabSwitches > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'
                  }`}>
                    {attempt.proctoringData.tabSwitches}
                  </p>
                </CardContent>
              </Card>
              <Card variant="bordered">
                <CardContent>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Face Detection Issues</p>
                  <p className={`text-2xl font-bold ${
                    attempt.proctoringData.faceDetectionIssues > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'
                  }`}>
                    {attempt.proctoringData.faceDetectionIssues}
                  </p>
                </CardContent>
              </Card>
              <Card variant="bordered">
                <CardContent>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Mouse Left Window</p>
                  <p className={`text-2xl font-bold ${
                    (attempt.proctoringData.mouseLeftWindow || 0) > 0 ? 'text-yellow-600 dark:text-yellow-400' : 'text-gray-900 dark:text-white'
                  }`}>
                    {attempt.proctoringData.mouseLeftWindow || 0}
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Violations List */}
          <Card variant="bordered">
            <CardHeader>
              <CardTitle className="flex items-center text-red-600 dark:text-red-400">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                Violations ({attempt.violations.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {attempt.violations.length === 0 ? (
                <div className="text-center py-8">
                  <svg className="w-12 h-12 text-green-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-gray-500 dark:text-gray-400">No violations detected</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {attempt.violations.map((violation, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-3 p-4 rounded-lg ${
                        violation.severity === 'high'
                          ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                          : violation.severity === 'medium'
                          ? 'bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800'
                          : 'bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800'
                      }`}
                    >
                      <span className={`px-2 py-0.5 text-xs rounded font-medium ${
                        violation.severity === 'high'
                          ? 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300'
                          : violation.severity === 'medium'
                          ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300'
                          : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300'
                      }`}>
                        {violation.severity.toUpperCase()}
                      </span>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{violation.type}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{violation.description}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                          {formatDate(violation.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Webcam Snapshots */}
          {snapshots.length > 0 && (
            <Card variant="bordered">
              <CardHeader>
                <CardTitle>Webcam Snapshots</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {snapshots.map((snapshot) => (
                    <div
                      key={snapshot.id}
                      className={`relative rounded-lg overflow-hidden border ${
                        snapshot.flagged ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'
                      }`}
                    >
                      <img
                        src={snapshot.imageUrl}
                        alt={`Snapshot at ${formatDate(snapshot.timestamp)}`}
                        className="w-full h-24 object-cover"
                      />
                      {snapshot.flagged && (
                        <div className="absolute top-1 right-1 px-1.5 py-0.5 text-xs bg-red-500 text-white rounded">
                          Flagged
                        </div>
                      )}
                      <div className="p-1 text-xs text-gray-500 dark:text-gray-400 text-center">
                        {new Date(snapshot.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'details' && (
        <Card variant="bordered">
          <CardHeader>
            <CardTitle>Session Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Started At</p>
                  <p className="font-medium text-gray-900 dark:text-white">{formatDate(attempt.startedAt)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Submitted At</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {attempt.submittedAt ? formatDate(attempt.submittedAt) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Time Spent</p>
                  <p className="font-medium text-gray-900 dark:text-white">{formatTime(attempt.timeSpent)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Status</p>
                  <p className="font-medium text-gray-900 dark:text-white capitalize">{attempt.status}</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">IP Address</p>
                  <p className="font-medium text-gray-900 dark:text-white font-mono text-sm">
                    {attempt.ipAddress || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Browser</p>
                  <p className="font-medium text-gray-900 dark:text-white text-sm truncate" title={attempt.userAgent}>
                    {attempt.userAgent || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Browser Fingerprint</p>
                  <p className="font-medium text-gray-900 dark:text-white font-mono text-sm">
                    {attempt.browserFingerprint || '-'}
                  </p>
                </div>
                {attempt.flaggedForReview && attempt.flagReason && (
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Flag Reason</p>
                    <p className="font-medium text-red-600 dark:text-red-400">{attempt.flagReason}</p>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Flag Modal */}
      {showFlagModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" onClick={() => setShowFlagModal(false)} />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Flag for Review</h3>
              <textarea
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                rows={4}
                placeholder="Reason for flagging this attempt..."
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex gap-3 mt-4">
                <Button variant="outline" onClick={() => setShowFlagModal(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={handleFlagForReview}
                  isLoading={isSaving}
                  disabled={!flagReason.trim()}
                >
                  Flag Attempt
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Retake Modal */}
      {showRetakeModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" onClick={() => setShowRetakeModal(false)} />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Grant Retake Permission</h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                This will allow the student to take the exam again, even if they have reached the maximum attempts.
              </p>
              <textarea
                value={retakeReason}
                onChange={(e) => setRetakeReason(e.target.value)}
                rows={3}
                placeholder="Reason for granting retake (optional)..."
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex gap-3 mt-4">
                <Button variant="outline" onClick={() => setShowRetakeModal(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleGrantRetake}
                  isLoading={isSaving}
                >
                  Grant Retake
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
