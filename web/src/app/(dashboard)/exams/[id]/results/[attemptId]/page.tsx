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
}

interface Violation {
  type: string;
  description: string;
  timestamp: string;
  severity: string;
}

interface ExamResult {
  id: string;
  examId: string;
  exam: {
    id: string;
    title: string;
    description: string;
    duration: number;
    passingScore: number;
    totalPoints: number;
    showCorrectAnswers: boolean;
    course?: {
      id: string;
      title: string;
    };
  };
  userId: string;
  user?: {
    firstName: string;
    lastName: string;
  };
  status: 'submitted' | 'graded';
  score: number;
  maxScore: number;
  percentage: number;
  isPassed: boolean;
  grade?: string;
  startedAt: string;
  submittedAt: string;
  timeSpent: number;
  questionsAnswered: number;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  questionResults: QuestionResult[];
  violations: Violation[];
  proctoringData?: {
    webcamSnapshots: number;
    tabSwitches: number;
    faceDetectionIssues: number;
  };
}

export default function ExamResultsPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();

  const examId = params.id as string;
  const attemptId = params.attemptId as string;

  const [result, setResult] = useState<ExamResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());

  // Fetch result
  const fetchResult = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await examApi.getAttemptReview(attemptId);
      const data = response.data.attempt || response.data;

      // Mock some data if not present
      const mockResult: ExamResult = {
        id: data.id,
        examId: data.examId,
        exam: data.exam || {
          id: examId,
          title: 'Exam',
          description: '',
          duration: 60,
          passingScore: 60,
          totalPoints: 100,
          showCorrectAnswers: true,
        },
        userId: data.userId,
        user: data.user,
        status: data.status || 'graded',
        score: data.score || 0,
        maxScore: data.maxScore || 100,
        percentage: data.percentage || Math.round((data.score / data.maxScore) * 100) || 0,
        isPassed: data.isPassed ?? (data.percentage >= (data.exam?.passingScore || 60)),
        grade: data.grade,
        startedAt: data.startedAt,
        submittedAt: data.submittedAt || new Date().toISOString(),
        timeSpent: data.timeSpent || 0,
        questionsAnswered: data.questionsAnswered || 0,
        totalQuestions: data.totalQuestions || 0,
        correctAnswers: data.correctAnswers || 0,
        incorrectAnswers: data.incorrectAnswers || 0,
        questionResults: data.questionResults || [],
        violations: data.violations || [],
        proctoringData: data.proctoringData,
      };

      setResult(mockResult);
    } catch (err: any) {
      console.error('Failed to fetch result:', err);
      setError(err.response?.data?.message || 'Failed to load exam result. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [attemptId, examId]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }

    if (!authLoading && isAuthenticated) {
      fetchResult();
    }
  }, [authLoading, isAuthenticated, router, fetchResult]);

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

  // Toggle question expansion
  const toggleQuestion = (questionId: string) => {
    setExpandedQuestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  // Expand all questions
  const expandAll = () => {
    if (result) {
      setExpandedQuestions(new Set(result.questionResults.map(q => q.id)));
    }
  };

  // Collapse all questions
  const collapseAll = () => {
    setExpandedQuestions(new Set());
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

  // Render answer display
  const renderAnswer = (question: QuestionResult, isUserAnswer: boolean) => {
    const answer = isUserAnswer ? question.userAnswer : question.correctAnswer;

    if (answer === null || answer === undefined) {
      return <span className="text-gray-400 italic">No answer</span>;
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
          const selectedTexts = answer.map(a => {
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
        return (
          <div className="whitespace-pre-wrap bg-gray-50 dark:bg-gray-700/50 p-3 rounded-lg text-sm">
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
          <p className="text-gray-600 dark:text-gray-400">Loading results...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center max-w-md">
          <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Error Loading Results</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
          <Button variant="primary" onClick={() => router.back()}>
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  if (!result) {
    return null;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/my-exams"
            className="inline-flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 mb-2"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Exams
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Exam Results</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">{result.exam.title}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500 dark:text-gray-400">Submitted</p>
          <p className="font-medium text-gray-900 dark:text-white">{formatDate(result.submittedAt)}</p>
        </div>
      </div>

      {/* Score Card */}
      <Card variant="bordered" padding="lg">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Score Circle */}
          <div className="flex flex-col items-center justify-center">
            <div className={`relative w-32 h-32 rounded-full border-8 ${
              result.isPassed
                ? 'border-green-500 dark:border-green-400'
                : 'border-red-500 dark:border-red-400'
            } flex items-center justify-center`}>
              <div className="text-center">
                <p className={`text-3xl font-bold ${getGradeColor(result.percentage, result.exam.passingScore)}`}>
                  {result.percentage}%
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Score</p>
              </div>
            </div>
            <div className={`mt-4 px-4 py-2 rounded-full font-medium ${
              result.isPassed
                ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400'
                : 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400'
            }`}>
              {result.isPassed ? 'PASSED' : 'FAILED'}
            </div>
          </div>

          {/* Score Details */}
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Points Earned</p>
              <p className="text-xl font-semibold text-gray-900 dark:text-white">
                {result.score} / {result.maxScore}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Grade</p>
              <p className={`text-xl font-semibold ${getGradeColor(result.percentage, result.exam.passingScore)}`}>
                {result.grade || getGradeLetter(result.percentage)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Passing Score</p>
              <p className="text-xl font-semibold text-gray-900 dark:text-white">
                {result.exam.passingScore}%
              </p>
            </div>
          </div>

          {/* Statistics */}
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Time Spent</p>
              <p className="text-xl font-semibold text-gray-900 dark:text-white">
                {formatTime(result.timeSpent)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Questions Answered</p>
              <p className="text-xl font-semibold text-gray-900 dark:text-white">
                {result.questionsAnswered} / {result.totalQuestions}
              </p>
            </div>
            <div className="flex gap-4">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Correct</p>
                <p className="text-xl font-semibold text-green-600 dark:text-green-400">
                  {result.correctAnswers}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Incorrect</p>
                <p className="text-xl font-semibold text-red-600 dark:text-red-400">
                  {result.incorrectAnswers}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Proctoring Violations (if any) */}
      {result.violations && result.violations.length > 0 && (
        <Card variant="bordered" padding="md">
          <CardHeader>
            <CardTitle className="flex items-center text-red-600 dark:text-red-400">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Proctoring Violations ({result.violations.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {result.violations.map((violation, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-3 p-3 rounded-lg ${
                    violation.severity === 'high'
                      ? 'bg-red-50 dark:bg-red-900/20'
                      : violation.severity === 'medium'
                      ? 'bg-orange-50 dark:bg-orange-900/20'
                      : 'bg-yellow-50 dark:bg-yellow-900/20'
                  }`}
                >
                  <span className={`px-2 py-0.5 text-xs rounded font-medium ${
                    violation.severity === 'high'
                      ? 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300'
                      : violation.severity === 'medium'
                      ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300'
                      : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300'
                  }`}>
                    {violation.severity}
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
          </CardContent>
        </Card>
      )}

      {/* Question Breakdown */}
      <Card variant="bordered" padding="md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Question Breakdown</CardTitle>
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
            {result.questionResults.map((question, idx) => (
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
                      <span className="text-sm text-gray-500 dark:text-gray-400">Question {idx + 1}</span>
                      <p className="font-medium text-gray-900 dark:text-white line-clamp-1">
                        {question.text}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`font-medium ${
                      question.isCorrect
                        ? 'text-green-600 dark:text-green-400'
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

                      {/* Your Answer */}
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Your Answer:</p>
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

                      {/* Correct Answer (if allowed and wrong) */}
                      {!question.isCorrect && result.exam.showCorrectAnswers && question.correctAnswer && (
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Correct Answer:</p>
                          <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                            <div className="text-gray-900 dark:text-white">
                              {renderAnswer(question, false)}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Feedback */}
                      {question.feedback && (
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Feedback:</p>
                          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                            <p className="text-gray-900 dark:text-white">{question.feedback}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-between items-center">
        <Link href="/my-exams">
          <Button variant="outline">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Exams
          </Button>
        </Link>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => window.print()}>
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print Results
          </Button>
          {result.exam.course && (
            <Link href={`/courses/${result.exam.course.id}`}>
              <Button variant="primary">
                Continue Learning
                <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
