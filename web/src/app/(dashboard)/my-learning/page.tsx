'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import api, { enrollmentApi, quizApi } from '@/lib/api';

// Enrolled course type
interface EnrolledCourse {
  id: string;
  courseId: string;
  course: {
    id: string;
    title: string;
    description: string;
    thumbnail?: string;
    level: string;
    instructor?: {
      firstName: string;
      lastName: string;
    };
    modules?: Array<{
      id: string;
      title: string;
      contents: Array<{
        id: string;
        title: string;
      }>;
    }>;
  };
  progress: number;
  completedContents?: string[]; // Added for accurate progress calculation
  status: 'active' | 'completed' | 'paused';
  enrolledAt: string;
  completedAt?: string;
  lastAccessedAt?: string;
}

// Quiz attempt type
interface QuizAttempt {
  id: string;
  quizId: string;
  quiz: {
    title: string;
    course?: { title: string };
  };
  score: number;
  maxScore: number;
  isPassed: boolean;
  completedAt: string;
}

// Grade type
interface Grade {
  id: string;
  courseTitle: string;
  quizTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
  grade: string;
  gradedAt: string;
}

// Certificate type
interface Certificate {
  id: string;
  courseId: string;
  courseTitle: string;
  issuedAt: string;
  certificateUrl?: string;
}

// Statistics type
interface LearningStats {
  enrolledCourses: number;
  completedCourses: number;
  inProgressCourses: number;
  totalQuizzesTaken: number;
  averageScore: number;
  totalLearningTime: number;
  certificatesEarned: number;
}

export default function MyLearningPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();

  const [stats, setStats] = useState<LearningStats>({
    enrolledCourses: 0,
    completedCourses: 0,
    inProgressCourses: 0,
    totalQuizzesTaken: 0,
    averageScore: 0,
    totalLearningTime: 0,
    certificatesEarned: 0,
  });
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [recentGrades, setRecentGrades] = useState<Grade[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [upcomingQuizzes, setUpcomingQuizzes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'in-progress' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch learning data
  const fetchLearningData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Fetch enrolled courses
      const enrollmentsRes = await enrollmentApi.getMyEnrollments().catch(() => ({ data: { enrollments: [] } }));
      const enrollments: EnrolledCourse[] = enrollmentsRes.data.enrollments || enrollmentsRes.data || [];
      setEnrolledCourses(enrollments);

      // Calculate statistics
      const completedCourses = enrollments.filter(e => e.status === 'completed').length;
      const inProgressCourses = enrollments.filter(e => e.status === 'active').length;

      // Mock quiz attempts and grades (would come from API)
      const mockGrades: Grade[] = [
        {
          id: '1',
          courseTitle: enrollments[0]?.course?.title || 'Web Development',
          quizTitle: 'Module 1 Quiz',
          score: 85,
          maxScore: 100,
          percentage: 85,
          grade: 'B',
          gradedAt: new Date(Date.now() - 86400000).toISOString(),
        },
        {
          id: '2',
          courseTitle: enrollments[0]?.course?.title || 'Web Development',
          quizTitle: 'Final Assessment',
          score: 92,
          maxScore: 100,
          percentage: 92,
          grade: 'A',
          gradedAt: new Date(Date.now() - 172800000).toISOString(),
        },
        {
          id: '3',
          courseTitle: enrollments[1]?.course?.title || 'React Fundamentals',
          quizTitle: 'Mid-term Quiz',
          score: 78,
          maxScore: 100,
          percentage: 78,
          grade: 'C+',
          gradedAt: new Date(Date.now() - 259200000).toISOString(),
        },
      ];
      setRecentGrades(mockGrades);

      // Mock certificates
      const mockCertificates: Certificate[] = enrollments
        .filter(e => e.status === 'completed')
        .map((e, idx) => ({
          id: `cert-${idx}`,
          courseId: e.courseId,
          courseTitle: e.course?.title || 'Completed Course',
          issuedAt: e.completedAt || new Date().toISOString(),
        }));
      setCertificates(mockCertificates);

      // Mock upcoming quizzes
      const mockUpcomingQuizzes = [
        {
          id: '1',
          title: 'Module 3 Assessment',
          courseName: enrollments[0]?.course?.title || 'Web Development',
          dueDate: new Date(Date.now() + 86400000 * 2).toISOString(),
          duration: 30,
        },
        {
          id: '2',
          title: 'Final Project Quiz',
          courseName: enrollments[1]?.course?.title || 'React Fundamentals',
          dueDate: new Date(Date.now() + 86400000 * 5).toISOString(),
          duration: 60,
        },
      ];
      setUpcomingQuizzes(mockUpcomingQuizzes);

      // Calculate average score
      const avgScore = mockGrades.length > 0
        ? mockGrades.reduce((sum, g) => sum + g.percentage, 0) / mockGrades.length
        : 0;

      setStats({
        enrolledCourses: enrollments.length,
        completedCourses,
        inProgressCourses,
        totalQuizzesTaken: mockGrades.length,
        averageScore: Math.round(avgScore),
        totalLearningTime: enrollments.length * 12, // Mock hours
        certificatesEarned: mockCertificates.length,
      });

    } catch (err: any) {
      console.error('Failed to fetch learning data:', err);
      setError('Failed to load your learning data. Please try again.');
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
      fetchLearningData();
    }
  }, [authLoading, isAuthenticated, router, fetchLearningData]);

  // Filter courses
  const filteredCourses = enrolledCourses.filter(enrollment => {
    const matchesSearch = searchQuery.trim() === '' ||
      enrollment.course?.title?.toLowerCase().includes(searchQuery.toLowerCase());

    if (activeTab === 'all') return matchesSearch;
    if (activeTab === 'in-progress') return matchesSearch && enrollment.status === 'active';
    if (activeTab === 'completed') return matchesSearch && enrollment.status === 'completed';
    return matchesSearch;
  });

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Format time remaining
  const formatTimeRemaining = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffDays = Math.floor(diffMs / 86400000);
    const diffHours = Math.floor((diffMs % 86400000) / 3600000);

    if (diffDays > 0) {
      return `${diffDays}d ${diffHours}h remaining`;
    } else if (diffHours > 0) {
      return `${diffHours}h remaining`;
    } else {
      return 'Due soon';
    }
  };

  // Get level badge color
  const getLevelColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'beginner':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'intermediate':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
      case 'advanced':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  // Get grade color
  const getGradeColor = (grade: string) => {
    if (grade.startsWith('A')) return 'text-green-600 dark:text-green-400';
    if (grade.startsWith('B')) return 'text-blue-600 dark:text-blue-400';
    if (grade.startsWith('C')) return 'text-yellow-600 dark:text-yellow-400';
    if (grade.startsWith('D')) return 'text-orange-600 dark:text-orange-400';
    return 'text-red-600 dark:text-red-400';
  };

  // Calculate actual progress from completedContents
  const getActualProgress = (enrollment: EnrolledCourse): number => {
    // Count total contents from modules
    const totalContents = enrollment.course?.modules?.reduce(
      (acc, mod) => acc + (mod.contents?.length || 0), 0
    ) || 0;

    // Use completedContents array if available, otherwise fall back to stored progress
    if (enrollment.completedContents && totalContents > 0) {
      return Math.round((enrollment.completedContents.length / totalContents) * 100);
    }

    return enrollment.progress || 0;
  };
  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading your learning...</p>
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
          <p className="text-gray-600 dark:text-gray-400 mb-4">Please login to view your learning progress.</p>
          <Link
            href="/login"
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Login
          </Link>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Error</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
          <button
            onClick={fetchLearningData}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Learning</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Track your progress and continue where you left off.
          </p>
        </div>
        <Link
          href="/courses"
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Browse Courses
        </Link>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.enrolledCourses}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Enrolled</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
              <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.completedCourses}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Completed</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
              <svg className="w-5 h-5 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.averageScore}%</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Avg. Score</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-100 dark:bg-orange-900/30">
              <svg className="w-5 h-5 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.totalLearningTime}h</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Learning Time</p>
            </div>
          </div>
        </div>
      </div>

      {/* Continue Learning Section */}
      {enrolledCourses.filter(e => e.status === 'active').length > 0 && (
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-6 text-white">
          <h2 className="text-lg font-semibold mb-4">Continue Where You Left Off</h2>
          <div className="bg-white/10 rounded-lg p-4 backdrop-blur-sm">
            {(() => {
              const lastCourse = enrolledCourses
                .filter(e => e.status === 'active')
                .sort((a, b) =>
                  new Date(b.lastAccessedAt || b.enrolledAt).getTime() -
                  new Date(a.lastAccessedAt || a.enrolledAt).getTime()
                )[0];

              return lastCourse ? (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-white/20 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{lastCourse.course?.title}</h3>
                      <p className="text-white/80 text-sm">
                        {getActualProgress(lastCourse)}% complete
                      </p>
                      <div className="w-48 bg-white/20 rounded-full h-2 mt-2">
                        <div
                          className="bg-white h-2 rounded-full"
                          style={{ width: `${getActualProgress(lastCourse)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                  <Link
                    href={`/courses/${lastCourse.courseId}/learn`}
                    className="px-6 py-3 bg-white text-blue-600 rounded-lg font-semibold hover:bg-white/90 transition-colors"
                  >
                    Continue
                  </Link>
                </div>
              ) : null;
            })()}
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Enrolled Courses */}
        <div className="lg:col-span-2 space-y-4">
          {/* Search and Tabs */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search courses..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
              >
                All ({enrolledCourses.length})
              </button>
              <button
                onClick={() => setActiveTab('in-progress')}
                className={`px-4 py-2 text-sm font-medium border-l border-gray-200 dark:border-gray-700 transition-colors ${activeTab === 'in-progress'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
              >
                In Progress ({stats.inProgressCourses})
              </button>
              <button
                onClick={() => setActiveTab('completed')}
                className={`px-4 py-2 text-sm font-medium border-l border-gray-200 dark:border-gray-700 transition-colors ${activeTab === 'completed'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
              >
                Completed ({stats.completedCourses})
              </button>
            </div>
          </div>

          {/* Course List */}
          {filteredCourses.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
              <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {searchQuery ? 'No courses found' : 'No enrolled courses'}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                {searchQuery ? 'Try a different search term' : 'Start your learning journey today!'}
              </p>
              <Link
                href="/courses"
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Browse Courses
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCourses.map((enrollment) => (
                <div key={enrollment.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md transition-shadow">
                  <div className="flex flex-col sm:flex-row">
                    {/* Thumbnail */}
                    <div className="w-full sm:w-48 h-32 bg-gradient-to-r from-blue-500 to-purple-500 flex-shrink-0">
                      {enrollment.course?.thumbnail && (
                        <img
                          src={enrollment.course.thumbnail}
                          alt={enrollment.course.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    {/* Course Info */}
                    <div className="flex-1 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${getLevelColor(enrollment.course?.level || '')}`}>
                              {enrollment.course?.level || 'All Levels'}
                            </span>
                            {enrollment.status === 'completed' && (
                              <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                                Completed
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-gray-900 dark:text-white">{enrollment.course?.title}</h3>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            {enrollment.course?.instructor?.firstName} {enrollment.course?.instructor?.lastName}
                          </p>
                        </div>
                        <Link
                          href={`/courses/${enrollment.courseId}/learn`}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                        >
                          {enrollment.status === 'completed' ? 'Review' : 'Continue'}
                        </Link>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-600 dark:text-gray-400">{getActualProgress(enrollment)}% complete</span>
                          <span className="text-gray-500 dark:text-gray-500">
                            Enrolled {formatDate(enrollment.enrolledAt)}
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${enrollment.status === 'completed'
                              ? 'bg-green-500'
                              : 'bg-blue-500'
                              }`}
                            style={{ width: `${getActualProgress(enrollment)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Upcoming Quizzes */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Upcoming Quizzes</h2>
            {upcomingQuizzes.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400 text-sm text-center py-4">No upcoming quizzes</p>
            ) : (
              <div className="space-y-3">
                {upcomingQuizzes.map((quiz) => (
                  <div key={quiz.id} className="p-3 rounded-lg border border-gray-100 dark:border-gray-700/50">
                    <p className="font-medium text-gray-900 dark:text-white text-sm">{quiz.title}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{quiz.courseName}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-orange-600 dark:text-orange-400">
                        {formatTimeRemaining(quiz.dueDate)}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-500">{quiz.duration} min</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Grades */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Grades</h2>
              <Link
                href="/my-learning/grades"
                className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
              >
                View All
              </Link>
            </div>
            {recentGrades.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400 text-sm text-center py-4">No grades yet</p>
            ) : (
              <div className="space-y-3">
                {recentGrades.slice(0, 3).map((grade) => (
                  <div key={grade.id} className="flex items-center justify-between p-3 rounded-lg border border-gray-100 dark:border-gray-700/50">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white text-sm">{grade.quizTitle}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{grade.courseTitle}</p>
                    </div>
                    <div className="text-right">
                      <p className={`font-semibold ${getGradeColor(grade.grade)}`}>{grade.grade}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-500">{grade.percentage}%</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certificates */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Certificates</h2>
              <span className="text-sm text-gray-500 dark:text-gray-400">{certificates.length} earned</span>
            </div>
            {certificates.length === 0 ? (
              <div className="text-center py-4">
                <svg className="w-12 h-12 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                </svg>
                <p className="text-sm text-gray-500 dark:text-gray-400">Complete courses to earn certificates</p>
              </div>
            ) : (
              <div className="space-y-3">
                {certificates.slice(0, 3).map((cert) => (
                  <div key={cert.id} className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 dark:border-gray-700/50">
                    <div className="w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                      <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white text-sm truncate">{cert.courseTitle}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Issued {formatDate(cert.issuedAt)}</p>
                    </div>
                    <button className="p-2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
