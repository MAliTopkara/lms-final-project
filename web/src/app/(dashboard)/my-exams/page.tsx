'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { examApi, enrollmentApi } from '@/lib/api';
import Button from '@/components/ui/Button';

// Types
interface Exam {
  id: string;
  title: string;
  description: string;
  courseId: string;
  course?: {
    id: string;
    title: string;
  };
  duration: number;
  passingScore: number;
  maxAttempts: number;
  requireSEB: boolean;
  enableProctoring: boolean;
  startDate?: string;
  endDate?: string;
  questionCount?: number;
  isPublished: boolean;
}

interface ExamAttempt {
  id: string;
  examId: string;
  exam?: Exam;
  userId: string;
  status: 'in_progress' | 'submitted' | 'graded' | 'completed';
  score?: number;
  maxScore?: number;
  percentage?: number;
  isPassed?: boolean;
  startedAt: string;
  submittedAt?: string;
  timeSpent?: number;
  violationCount?: number;
}

interface ExamWithAttempts extends Exam {
  attempts: ExamAttempt[];
  attemptsRemaining: number;
  bestScore?: number;
  lastAttempt?: ExamAttempt;
}

type TabType = 'available' | 'in-progress' | 'completed';

export default function MyExamsPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();

  const [exams, setExams] = useState<ExamWithAttempts[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('available');
  const [isDesktopApp, setIsDesktopApp] = useState(false);
  const [isLaunchingSEB, setIsLaunchingSEB] = useState(false);

  // SEB check modal
  const [sebCheckModal, setSebCheckModal] = useState<{ open: boolean; exam: ExamWithAttempts | null; attemptId?: string }>({
    open: false,
    exam: null,
    attemptId: undefined,
  });

  // Detect Desktop App on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const electronAPI = (window as any).electronAPI;
      console.log('[MY-EXAMS] electronAPI:', !!electronAPI);
      if (electronAPI) {
        const sebInfo = electronAPI.getSEBInfo?.();
        console.log('[MY-EXAMS] SEB Info:', sebInfo);
        setIsDesktopApp(sebInfo?.isDesktopApp || false);
      }
    }
  }, []);

  // Launch SEB from Desktop App
  const handleLaunchSEB = async (exam: ExamWithAttempts, attemptId?: string) => {
    if (!isDesktopApp || !(window as any).electronAPI?.launchSEB) {
      setError('Desktop App required for direct SEB launch');
      return;
    }

    setIsLaunchingSEB(true);
    try {
      // Get auth token from localStorage
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('Please login first');
        return;
      }

      const result = await (window as any).electronAPI.launchSEB(exam.id, token);

      if (!result.success) {
        setError(`Failed to launch SEB: ${result.error}`);
      }
      // SEB will open and take over, desktop app stays in background
    } catch (err: any) {
      console.error('SEB launch error:', err);
      setError('Failed to launch Safe Exam Browser');
    } finally {
      setIsLaunchingSEB(false);
    }
  };

  // Fetch exams and attempts
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Fetch user's exams (with attempts)
      const response = await examApi.getMyExams();
      const examsWithAttempts: ExamWithAttempts[] = response.data.exams || [];

      setExams(examsWithAttempts);

      // Extract all attempts
      const allAttempts = examsWithAttempts.flatMap(e => e.attempts || []);
      setAttempts(allAttempts);
    } catch (err: any) {
      console.error('Failed to fetch exams:', err);
      setError('Failed to load exams. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }

    if (!authLoading && isAuthenticated) {
      fetchData();
    }
  }, [authLoading, isAuthenticated, router, fetchData]);

  // Filter exams by tab
  const getFilteredExams = () => {
    switch (activeTab) {
      case 'available':
        return exams.filter(
          (e) => e.attemptsRemaining > 0 && !e.attempts.some((a) => a.status === 'in_progress')
        );
      case 'in-progress':
        return exams.filter((e) => e.attempts.some((a) => a.status === 'in_progress'));
      case 'completed':
        return exams.filter(
          (e) => e.attempts.some((a) => a.status === 'submitted' || a.status === 'graded' || a.status === 'completed')
        );
      default:
        return exams;
    }
  };

  const filteredExams = getFilteredExams();

  // Get counts for tabs
  const availableCount = exams.filter(
    (e) => e.attemptsRemaining > 0 && !e.attempts.some((a) => a.status === 'in_progress')
  ).length;
  const inProgressCount = exams.filter((e) => e.attempts.some((a) => a.status === 'in_progress')).length;
  const completedCount = exams.filter(
    (e) => e.attempts.some((a) => a.status === 'submitted' || a.status === 'graded' || a.status === 'completed')
  ).length;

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

  // Format time remaining
  const formatTimeRemaining = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();

    if (diffMs <= 0) return 'Expired';

    const diffDays = Math.floor(diffMs / 86400000);
    const diffHours = Math.floor((diffMs % 86400000) / 3600000);
    const diffMinutes = Math.floor((diffMs % 3600000) / 60000);

    if (diffDays > 0) return `${diffDays}d ${diffHours}h remaining`;
    if (diffHours > 0) return `${diffHours}h ${diffMinutes}m remaining`;
    return `${diffMinutes}m remaining`;
  };

  // Check if exam is available
  const isExamAvailable = (exam: ExamWithAttempts) => {
    const now = new Date();
    if (exam.startDate && new Date(exam.startDate) > now) return false;
    if (exam.endDate && new Date(exam.endDate) < now) return false;
    return exam.attemptsRemaining > 0;
  };

  // Handle start exam
  const handleStartExam = (exam: ExamWithAttempts) => {
    if (exam.requireSEB) {
      // Desktop App: Launch SEB directly
      if (isDesktopApp) {
        handleLaunchSEB(exam);
      } else {
        // Web: Show SEB config download modal
        setSebCheckModal({ open: true, exam });
      }
    } else {
      router.push(`/exams/${exam.id}/take`);
    }
  };

  // Download SEB config file
  const handleDownloadSEBConfig = async () => {
    if (!sebCheckModal.exam) return;

    try {
      const response = await examApi.getSEBConfig(sebCheckModal.exam.id);
      const config = response.data.config;

      // Convert config to proper SEB XML plist format
      const sebXml = generateSEBPlist(config);
      const blob = new Blob([sebXml], { type: 'application/x-seb' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sebCheckModal.exam.title.replace(/[^a-z0-9]/gi, '_')}.seb`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download SEB config:', err);
    }
  };

  // Generate SEB plist XML from config object
  const generateSEBPlist = (config: any): string => {
    const toPlistValue = (value: any, indent: string = ''): string => {
      if (value === null || value === undefined) {
        return `${indent}<string></string>`;
      }
      if (typeof value === 'boolean') {
        return value ? `${indent}<true/>` : `${indent}<false/>`;
      }
      if (typeof value === 'number') {
        if (Number.isInteger(value)) {
          return `${indent}<integer>${value}</integer>`;
        }
        return `${indent}<real>${value}</real>`;
      }
      if (typeof value === 'string') {
        const escaped = value
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `${indent}<string>${escaped}</string>`;
      }
      if (Array.isArray(value)) {
        if (value.length === 0) {
          return `${indent}<array/>`;
        }
        const items = value.map(item => toPlistValue(item, indent + '\t')).join('\n');
        return `${indent}<array>\n${items}\n${indent}</array>`;
      }
      if (typeof value === 'object') {
        const entries = Object.entries(value);
        if (entries.length === 0) {
          return `${indent}<dict/>`;
        }
        const items = entries.map(([key, val]) =>
          `${indent}\t<key>${key}</key>\n${toPlistValue(val, indent + '\t')}`
        ).join('\n');
        return `${indent}<dict>\n${items}\n${indent}</dict>`;
      }
      return `${indent}<string>${String(value)}</string>`;
    };

    const dictContent = Object.entries(config).map(([key, value]) =>
      `\t<key>${key}</key>\n${toPlistValue(value, '\t')}`
    ).join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${dictContent}
</dict>
</plist>`;
  };

  // Check SEB and start - verify with backend
  const handleSebStart = async () => {
    if (sebCheckModal.exam) {
      try {
        // Try to verify SEB with the backend
        const userAgent = navigator.userAgent;
        const isSEB = userAgent.toLowerCase().includes('seb') ||
          userAgent.toLowerCase().includes('safe exam browser');

        if (!isSEB) {
          // Show additional warning
          const proceed = window.confirm(
            'Warning: Safe Exam Browser does not appear to be running. ' +
            'If you proceed without SEB, your exam attempt may be rejected.\n\n' +
            'Do you want to continue anyway?'
          );
          if (!proceed) return;
        }

        // Build URL with attemptId if continuing an existing attempt
        const url = sebCheckModal.attemptId
          ? `/exams/${sebCheckModal.exam.id}/take?attemptId=${sebCheckModal.attemptId}`
          : `/exams/${sebCheckModal.exam.id}/take`;

        router.push(url);
        setSebCheckModal({ open: false, exam: null, attemptId: undefined });
      } catch (err) {
        console.error('SEB verification failed:', err);
      }
    }
  };

  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading exams...</p>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Login Required</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">Please login to view your exams.</p>
          <Link href="/login" className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Exams</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          View and take exams for your enrolled courses
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex gap-6">
          <button
            onClick={() => setActiveTab('available')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${activeTab === 'available'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
          >
            Available ({availableCount})
          </button>
          <button
            onClick={() => setActiveTab('in-progress')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${activeTab === 'in-progress'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
          >
            In Progress ({inProgressCount})
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${activeTab === 'completed'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
          >
            Completed ({completedCount})
          </button>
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

      {/* Exams Grid */}
      {filteredExams.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
          <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {activeTab === 'available' && 'No Available Exams'}
            {activeTab === 'in-progress' && 'No Exams In Progress'}
            {activeTab === 'completed' && 'No Completed Exams'}
          </h3>
          <p className="text-gray-600 dark:text-gray-400">
            {activeTab === 'available' && 'Enroll in courses to access their exams.'}
            {activeTab === 'in-progress' && "You don't have any ongoing exam attempts."}
            {activeTab === 'completed' && "You haven't completed any exams yet."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredExams.map((exam) => {
            const available = isExamAvailable(exam);
            const inProgressAttempt = exam.attempts.find((a) => a.status === 'in_progress');
            const completedAttempts = exam.attempts.filter((a) => a.status === 'submitted' || a.status === 'graded');

            return (
              <div
                key={exam.id}
                className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md transition-shadow"
              >
                {/* Card Header */}
                <div className="p-5 border-b border-gray-100 dark:border-gray-700/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 dark:text-white truncate">{exam.title}</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        {exam.course?.title || 'Course'}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1">
                      {exam.requireSEB && (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400">
                          SEB
                        </span>
                      )}
                      {exam.enableProctoring && (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                          Proctored
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 space-y-4">
                  {/* Exam Details */}
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Duration</span>
                      <p className="font-medium text-gray-900 dark:text-white">{exam.duration} min</p>
                    </div>
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Questions</span>
                      <p className="font-medium text-gray-900 dark:text-white">{exam.questionCount || 0}</p>
                    </div>
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Pass Score</span>
                      <p className="font-medium text-gray-900 dark:text-white">{exam.passingScore}%</p>
                    </div>
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Attempts</span>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {completedAttempts.length}/{exam.maxAttempts}
                      </p>
                    </div>
                  </div>

                  {/* Deadline */}
                  {exam.endDate && (
                    <div className="flex items-center text-sm">
                      <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className={`${new Date(exam.endDate) < new Date()
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-orange-600 dark:text-orange-400'
                        }`}>
                        {formatTimeRemaining(exam.endDate)}
                      </span>
                    </div>
                  )}

                  {/* Best Score (for completed tab) */}
                  {activeTab === 'completed' && exam.bestScore !== undefined && (
                    <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500 dark:text-gray-400">Best Score</span>
                        <span className={`text-lg font-bold ${exam.bestScore >= exam.passingScore
                          ? 'text-green-600 dark:text-green-400'
                          : 'text-red-600 dark:text-red-400'
                          }`}>
                          {exam.bestScore}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2 mt-2">
                        <div
                          className={`h-2 rounded-full ${exam.bestScore >= exam.passingScore ? 'bg-green-500' : 'bg-red-500'
                            }`}
                          style={{ width: `${exam.bestScore}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                <div className="p-5 pt-0">
                  {activeTab === 'available' && (
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => handleStartExam(exam)}
                      disabled={!available}
                    >
                      {!available ? (
                        exam.attemptsRemaining === 0 ? 'No Attempts Left' : 'Not Available'
                      ) : (
                        <>
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Start Exam
                        </>
                      )}
                    </Button>
                  )}

                  {activeTab === 'in-progress' && inProgressAttempt && (
                    <Button
                      variant="primary"
                      className="w-full"
                      disabled={isLaunchingSEB}
                      onClick={() => {
                        // Check if exam requires SEB
                        if (exam.requireSEB) {
                          // Desktop App: Launch SEB directly
                          if (isDesktopApp) {
                            handleLaunchSEB(exam, inProgressAttempt.id);
                          } else {
                            // Web: Show SEB modal for continue
                            setSebCheckModal({ open: true, exam, attemptId: inProgressAttempt.id });
                          }
                        } else {
                          // Direct navigation for non-SEB exams
                          router.push(`/exams/${exam.id}/take?attemptId=${inProgressAttempt.id}`);
                        }
                      }}
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {isLaunchingSEB ? 'Launching SEB...' : 'Continue Exam'}
                    </Button>
                  )}

                  {activeTab === 'completed' && (
                    <div className="flex gap-2">
                      {completedAttempts.length > 0 && (
                        <Link href={`/exams/${exam.id}/results/${completedAttempts[completedAttempts.length - 1].id}`} className="flex-1">
                          <Button variant="outline" className="w-full">
                            View Results
                          </Button>
                        </Link>
                      )}
                      {exam.attemptsRemaining > 0 && (
                        <Button
                          variant="primary"
                          className="flex-1"
                          onClick={() => handleStartExam(exam)}
                        >
                          Retry
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Past Results Section (for completed tab) */}
      {activeTab === 'completed' && completedCount > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Past Results</h2>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Exam</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Course</th>
                    <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Score</th>
                    <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Status</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Submitted</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
                  {exams
                    .filter((e) => e.attempts.some((a) => a.status === 'submitted' || a.status === 'graded'))
                    .flatMap((exam) =>
                      exam.attempts
                        .filter((a) => a.status === 'submitted' || a.status === 'graded')
                        .map((attempt) => ({ exam, attempt }))
                    )
                    .sort((a, b) => new Date(b.attempt.submittedAt || '').getTime() - new Date(a.attempt.submittedAt || '').getTime())
                    .slice(0, 10)
                    .map(({ exam, attempt }) => (
                      <tr key={attempt.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/25">
                        <td className="py-3 px-4">
                          <p className="font-medium text-gray-900 dark:text-white">{exam.title}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-sm text-gray-600 dark:text-gray-400">{exam.course?.title}</p>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`font-semibold ${(attempt.percentage || 0) >= exam.passingScore
                            ? 'text-green-600 dark:text-green-400'
                            : 'text-red-600 dark:text-red-400'
                            }`}>
                            {attempt.percentage || 0}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${attempt.isPassed
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                            }`}>
                            {attempt.isPassed ? 'Passed' : 'Failed'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {attempt.submittedAt ? formatDate(attempt.submittedAt) : 'N/A'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Link
                            href={`/exams/${exam.id}/results/${attempt.id}`}
                            className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
                          >
                            View Details
                          </Link>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SEB Check Modal */}
      {sebCheckModal.open && sebCheckModal.exam && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" onClick={() => setSebCheckModal({ open: false, exam: null })} />

            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-lg w-full p-6">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-purple-100 dark:bg-purple-900/30 mb-4">
                  <svg className="h-6 w-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Safe Exam Browser Required</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  This exam requires Safe Exam Browser (SEB). Follow these steps:
                </p>

                {/* Instructions */}
                <div className="text-left bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 mb-4">
                  <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700 dark:text-gray-300">
                    <li>
                      <strong>Install SEB</strong> if not already installed:{' '}
                      <a
                        href="https://safeexambrowser.org/download_en.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Download SEB
                      </a>
                    </li>
                    <li>
                      <strong>Download the exam configuration</strong> file below
                    </li>
                    <li>
                      <strong>Double-click the downloaded .seb file</strong> to open the exam in SEB
                    </li>
                  </ol>
                </div>

                {/* Download Config Button */}
                <Button
                  variant="outline"
                  className="w-full mb-4"
                  onClick={handleDownloadSEBConfig}
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download SEB Config File
                </Button>

                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 mb-4">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    Once you start the exam in SEB, you cannot switch applications or close SEB until you submit.
                  </p>
                </div>

                <div className="flex gap-3 justify-center">
                  <Button
                    variant="outline"
                    onClick={() => setSebCheckModal({ open: false, exam: null, attemptId: undefined })}
                  >
                    Close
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
