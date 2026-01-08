'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { examApi } from '@/lib/api';
import Button from '@/components/ui/Button';

interface Exam {
  id: string;
  title: string;
  description: string;
  courseId: string;
  quizId?: string;
  course?: {
    id: string;
    title: string;
    slug: string;
  };
  quiz?: {
    id: string;
    title: string;
    questions?: any[];
  };
  duration: number;
  passingScore: number;
  maxAttempts: number;
  isPublished: boolean;
  requireSEB: boolean;
  enableProctoring: boolean;
  proctoringSettings?: {
    webcamRequired?: boolean;
    screenRecording?: boolean;
    faceDetection?: boolean;
    snapshotInterval?: number;
  };
  enableLockdown?: boolean;
  disableCopyPaste?: boolean;
  disableRightClick?: boolean;
  preventScreenCapture?: boolean;
  enableFullscreen?: boolean;
  blockKeyboardShortcuts?: boolean;
  instructions?: string;
  showResults?: boolean;
  allowReview?: boolean;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  updatedAt: string;
}

export default function ExamDetailPage() {
  const router = useRouter();
  const params = useParams();
  const examId = params.id as string;
  const { user, isLoading: authLoading, isInstructor } = useAuth();

  const [exam, setExam] = useState<Exam | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);

  const fetchExam = useCallback(async () => {
    if (!examId) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await examApi.getById(examId);
      setExam(response.data.exam || response.data);
    } catch (err: any) {
      console.error('Failed to fetch exam:', err);
      setError(err.response?.data?.message || 'Failed to load exam details');
    } finally {
      setIsLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    if (!authLoading && isInstructor && examId) {
      fetchExam();
    }
  }, [authLoading, isInstructor, router, examId, fetchExam]);

  const handleTogglePublish = async () => {
    if (!exam) return;

    setIsPublishing(true);
    try {
      await examApi.update(exam.id, { isPublished: !exam.isPublished });
      setExam(prev => prev ? { ...prev, isPublished: !prev.isPublished } : null);
    } catch (err: any) {
      console.error('Failed to toggle publish:', err);
      setError(err.response?.data?.message || 'Failed to update exam status');
    } finally {
      setIsPublishing(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading exam details...</p>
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

  // Error state
  if (error || !exam) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Error</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">{error || 'Exam not found'}</p>
          <Link href="/instructor/exams" className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            Back to Exams
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link href="/instructor/exams" className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{exam.title}</h1>
          </div>
          <p className="text-gray-600 dark:text-gray-400">{exam.course?.title || 'No course assigned'}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            exam.isPublished
              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
              : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
          }`}>
            {exam.isPublished ? 'Published' : 'Draft'}
          </span>
          <Button
            variant="outline"
            onClick={handleTogglePublish}
            isLoading={isPublishing}
          >
            {exam.isPublished ? 'Unpublish' : 'Publish'}
          </Button>
          <Link href={`/instructor/exams/${exam.id}/edit`}>
            <Button variant="primary">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit Exam
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Description</h2>
            <p className="text-gray-600 dark:text-gray-400">
              {exam.description || 'No description provided'}
            </p>
          </div>

          {/* Instructions */}
          {exam.instructions && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Instructions</h2>
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <p className="text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{exam.instructions}</p>
              </div>
            </div>
          )}

          {/* Security Settings */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Security Settings</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.requireSEB ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">Safe Exam Browser</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.enableProctoring ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">Proctoring</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.enableLockdown ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">Lockdown Mode</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.disableCopyPaste ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">No Copy/Paste</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.disableRightClick ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">No Right Click</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.preventScreenCapture ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">No Screenshots</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.enableFullscreen ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">Fullscreen Mode</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${exam.blockKeyboardShortcuts ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span className="text-sm text-gray-600 dark:text-gray-400">Block Shortcuts</span>
              </div>
            </div>
          </div>

          {/* Proctoring Settings */}
          {exam.enableProctoring && exam.proctoringSettings && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Proctoring Configuration</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${exam.proctoringSettings.webcamRequired ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                  <span className="text-sm text-gray-600 dark:text-gray-400">Webcam Required</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${exam.proctoringSettings.screenRecording ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                  <span className="text-sm text-gray-600 dark:text-gray-400">Screen Recording</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${exam.proctoringSettings.faceDetection ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                  <span className="text-sm text-gray-600 dark:text-gray-400">Face Detection</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    Snapshot Interval: {exam.proctoringSettings.snapshotInterval || 30}s
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Questions Preview */}
          {exam.quiz?.questions && exam.quiz.questions.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Questions</h2>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {exam.quiz.questions.length} question{exam.quiz.questions.length !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="space-y-3">
                {exam.quiz.questions.slice(0, 5).map((question: any, index: number) => (
                  <div key={question.id || index} className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <div className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-xs font-medium">
                        {index + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-900 dark:text-white truncate">{question.questionText}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {question.type} | {question.points || 1} point{(question.points || 1) !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                {exam.quiz.questions.length > 5 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                    +{exam.quiz.questions.length - 5} more questions
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Quick Info */}
        <div className="space-y-6">
          {/* Quick Stats */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Exam Details</h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">Duration</span>
                <span className="font-medium text-gray-900 dark:text-white">{exam.duration} minutes</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">Passing Score</span>
                <span className="font-medium text-gray-900 dark:text-white">{exam.passingScore}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">Max Attempts</span>
                <span className="font-medium text-gray-900 dark:text-white">{exam.maxAttempts}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">Questions</span>
                <span className="font-medium text-gray-900 dark:text-white">{exam.quiz?.questions?.length || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">Show Results</span>
                <span className="font-medium text-gray-900 dark:text-white">{exam.showResults ? 'Yes' : 'No'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">Allow Review</span>
                <span className="font-medium text-gray-900 dark:text-white">{exam.allowReview ? 'Yes' : 'No'}</span>
              </div>
            </div>
          </div>

          {/* Schedule */}
          {(exam.startTime || exam.endTime) && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Schedule</h2>
              <div className="space-y-4">
                {exam.startTime && (
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Start Time</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatDate(exam.startTime)}</span>
                  </div>
                )}
                {exam.endTime && (
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400 block mb-1">End Time</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatDate(exam.endTime)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <Link href={`/instructor/exams/${exam.id}/results`} className="w-full">
                <Button variant="outline" className="w-full justify-start">
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  View Results
                </Button>
              </Link>
              {exam.requireSEB && (
                <Button variant="outline" className="w-full justify-start" onClick={() => examApi.getSEBConfig(exam.id)}>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download SEB Config
                </Button>
              )}
              <Link href={`/instructor/exams/${exam.id}/edit`} className="w-full">
                <Button variant="outline" className="w-full justify-start">
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Edit Exam
                </Button>
              </Link>
            </div>
          </div>

          {/* Timestamps */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3">Activity</h2>
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-gray-500 dark:text-gray-400">Created: </span>
                <span className="text-gray-900 dark:text-white">{formatDate(exam.createdAt)}</span>
              </div>
              <div>
                <span className="text-gray-500 dark:text-gray-400">Updated: </span>
                <span className="text-gray-900 dark:text-white">{formatDate(exam.updatedAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
