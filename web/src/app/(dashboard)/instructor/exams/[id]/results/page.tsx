'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { examApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

// Types
interface ExamInfo {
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
  totalPoints: number;
  questionCount: number;
  startDate?: string;
  endDate?: string;
}

interface Violation {
  type: string;
  count: number;
}

interface StudentAttempt {
  id: string;
  userId: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  };
  score: number;
  maxScore: number;
  percentage: number;
  grade?: string;
  isPassed: boolean;
  status: 'in_progress' | 'submitted' | 'graded';
  startedAt: string;
  submittedAt?: string;
  timeSpent: number;
  attemptNumber: number;
  violationCount: number;
  violations?: Violation[];
  flaggedForReview?: boolean;
}

interface ExamStats {
  totalAttempts: number;
  completedAttempts: number;
  averageScore: number;
  passRate: number;
  highestScore: number;
  lowestScore: number;
  averageTimeSpent: number;
  scoreDistribution: { range: string; count: number }[];
  attemptsOverTime: { date: string; count: number; avgScore: number }[];
  questionStats: { questionId: string; questionText: string; successRate: number }[];
  totalViolations: number;
  violationsByType: Violation[];
}

interface ExamResultsData {
  exam: ExamInfo;
  stats: ExamStats;
  attempts: StudentAttempt[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Simple Bar Chart Component (SVG-based, no library)
function SimpleBarChart({ data, valueKey, labelKey, color = '#3B82F6', height = 200 }: {
  data: { [key: string]: any }[];
  valueKey: string;
  labelKey: string;
  color?: string;
  height?: number;
}) {
  if (!data || data.length === 0) return null;

  const maxValue = Math.max(...data.map(d => d[valueKey]), 1);
  const barWidth = 100 / data.length;

  return (
    <div className="w-full" style={{ height }}>
      <svg viewBox={`0 0 100 ${height}`} className="w-full h-full" preserveAspectRatio="none">
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map((percent) => (
          <line
            key={percent}
            x1="0"
            y1={height - (percent / 100) * (height - 30)}
            x2="100"
            y2={height - (percent / 100) * (height - 30)}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeWidth="0.3"
          />
        ))}
        {/* Bars */}
        {data.map((item, index) => {
          const barHeight = (item[valueKey] / maxValue) * (height - 30);
          const x = index * barWidth + barWidth * 0.15;
          const y = height - barHeight - 20;
          const width = barWidth * 0.7;

          return (
            <g key={index}>
              <rect
                x={x}
                y={y}
                width={width}
                height={barHeight}
                fill={color}
                rx="1"
                className="transition-all duration-300 hover:opacity-80"
              />
              {/* Value label */}
              {item[valueKey] > 0 && (
                <text
                  x={x + width / 2}
                  y={y - 2}
                  textAnchor="middle"
                  fontSize="4"
                  fill="currentColor"
                  className="text-gray-600 dark:text-gray-400"
                >
                  {item[valueKey]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {/* Labels */}
      <div className="flex justify-around mt-1">
        {data.map((item, index) => (
          <span
            key={index}
            className="text-xs text-gray-500 dark:text-gray-400 text-center truncate"
            style={{ width: `${barWidth}%` }}
          >
            {item[labelKey]}
          </span>
        ))}
      </div>
    </div>
  );
}

// Donut Chart Component (SVG-based, no library)
function DonutChart({ data, colors, size = 160 }: {
  data: { name: string; value: number }[];
  colors: string[];
  size?: number;
}) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  if (total === 0) {
    return (
      <div className="flex items-center justify-center" style={{ width: size, height: size }}>
        <span className="text-gray-400 dark:text-gray-500 text-sm">No data</span>
      </div>
    );
  }

  const radius = 40;
  const strokeWidth = 12;
  let currentAngle = -90;

  const segments = data.map((item, index) => {
    const percentage = (item.value / total) * 100;
    const angle = (percentage / 100) * 360;
    const startAngle = currentAngle;
    currentAngle += angle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = ((startAngle + angle) * Math.PI) / 180;

    const x1 = 50 + radius * Math.cos(startRad);
    const y1 = 50 + radius * Math.sin(startRad);
    const x2 = 50 + radius * Math.cos(endRad);
    const y2 = 50 + radius * Math.sin(endRad);

    const largeArc = angle > 180 ? 1 : 0;

    const pathD = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;

    return {
      ...item,
      pathD,
      color: colors[index % colors.length],
      percentage,
    };
  });

  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 100 100" style={{ width: size, height: size }}>
        {segments.map((segment, index) => (
          <path
            key={index}
            d={segment.pathD}
            fill="none"
            stroke={segment.color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            className="transition-all duration-300 hover:opacity-80"
          />
        ))}
        {/* Center text */}
        <text
          x="50"
          y="48"
          textAnchor="middle"
          fontSize="12"
          fontWeight="bold"
          fill="currentColor"
          className="text-gray-900 dark:text-white"
        >
          {total}
        </text>
        <text
          x="50"
          y="58"
          textAnchor="middle"
          fontSize="6"
          fill="currentColor"
          className="text-gray-500 dark:text-gray-400"
        >
          total
        </text>
      </svg>
      {/* Legend */}
      <div className="flex gap-4">
        {segments.map((segment, index) => (
          <div key={index} className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: segment.color }}
            />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {segment.name} ({segment.value})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Horizontal Bar Chart for Question Difficulty
function HorizontalBarChart({ data, height = 200 }: {
  data: { questionText: string; successRate: number }[];
  height?: number;
}) {
  if (!data || data.length === 0) return null;

  const barHeight = Math.min(30, (height - 20) / data.length);

  return (
    <div className="w-full space-y-2">
      {data.map((item, index) => (
        <div key={index} className="flex items-center gap-3">
          <div className="w-40 truncate text-sm text-gray-600 dark:text-gray-400" title={item.questionText}>
            {item.questionText}
          </div>
          <div className="flex-1 h-5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${item.successRate}%`,
                backgroundColor: item.successRate < 40 ? '#EF4444' : item.successRate < 70 ? '#F59E0B' : '#10B981',
              }}
            />
          </div>
          <span className="w-12 text-right text-sm font-medium text-gray-900 dark:text-white">
            {item.successRate}%
          </span>
        </div>
      ))}
    </div>
  );
}

// Line Chart Component (SVG-based)
function SimpleLineChart({ data, height = 200 }: {
  data: { date: string; count: number; avgScore: number }[];
  height?: number;
}) {
  if (!data || data.length === 0) return null;

  const maxCount = Math.max(...data.map(d => d.count), 1);
  const maxScore = 100;
  const padding = 10;
  const chartWidth = 100;
  const chartHeight = height - 40;

  const getX = (index: number) => padding + (index / (data.length - 1 || 1)) * (chartWidth - padding * 2);
  const getYCount = (value: number) => chartHeight - (value / maxCount) * (chartHeight - padding);
  const getYScore = (value: number) => chartHeight - (value / maxScore) * (chartHeight - padding);

  const countPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getYCount(d.count)}`).join(' ');
  const scorePath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getYScore(d.avgScore)}`).join(' ');

  return (
    <div className="w-full" style={{ height }}>
      <svg viewBox={`0 0 ${chartWidth} ${height}`} className="w-full h-full" preserveAspectRatio="none">
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map((percent) => (
          <line
            key={percent}
            x1={padding}
            y1={chartHeight - (percent / 100) * (chartHeight - padding)}
            x2={chartWidth - padding}
            y2={chartHeight - (percent / 100) * (chartHeight - padding)}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeWidth="0.3"
          />
        ))}
        {/* Count line */}
        <path
          d={countPath}
          fill="none"
          stroke="#3B82F6"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Score line */}
        <path
          d={scorePath}
          fill="none"
          stroke="#10B981"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="3,2"
        />
        {/* Points */}
        {data.map((d, i) => (
          <g key={i}>
            <circle cx={getX(i)} cy={getYCount(d.count)} r="2" fill="#3B82F6" />
            <circle cx={getX(i)} cy={getYScore(d.avgScore)} r="2" fill="#10B981" />
          </g>
        ))}
      </svg>
      {/* Labels and Legend */}
      <div className="flex justify-between mt-1 px-2">
        {data.map((d, i) => (
          <span key={i} className="text-xs text-gray-500 dark:text-gray-400">{d.date}</span>
        ))}
      </div>
      <div className="flex justify-center gap-6 mt-2">
        <div className="flex items-center gap-2">
          <span className="w-3 h-0.5 bg-blue-500"></span>
          <span className="text-xs text-gray-500 dark:text-gray-400">Attempts</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-0.5 bg-green-500" style={{ borderStyle: 'dashed' }}></span>
          <span className="text-xs text-gray-500 dark:text-gray-400">Avg Score %</span>
        </div>
      </div>
    </div>
  );
}

export default function ExamResultsDashboard() {
  const params = useParams();
  const router = useRouter();
  const { isLoading: authLoading, isInstructor } = useAuth();

  const examId = params.id as string;

  const [data, setData] = useState<ExamResultsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Filters and sorting
  const [filters, setFilters] = useState({
    search: '',
    status: '' as '' | 'passed' | 'failed',
    hasViolations: '' as '' | 'yes' | 'no',
    sortBy: 'submittedAt' as 'score' | 'submittedAt' | 'timeSpent' | 'name',
    sortOrder: 'desc' as 'asc' | 'desc',
  });
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  // Fetch data
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await examApi.getResults(examId, {
        page,
        limit,
        status: filters.status || undefined,
        hasViolations: filters.hasViolations === 'yes' ? true : filters.hasViolations === 'no' ? false : undefined,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
        search: filters.search || undefined,
      });

      const responseData = response.data;

      const examData: ExamResultsData = {
        exam: responseData.exam || {
          id: examId,
          title: 'Exam Results',
          description: '',
          courseId: '',
          duration: 60,
          passingScore: 60,
          maxAttempts: 1,
          totalPoints: 100,
          questionCount: 10,
        },
        stats: responseData.stats || generateMockStats(responseData.attempts || []),
        attempts: responseData.attempts || [],
        pagination: responseData.pagination || {
          page: 1,
          limit: 20,
          total: responseData.attempts?.length || 0,
          totalPages: Math.ceil((responseData.attempts?.length || 0) / 20),
        },
      };

      setData(examData);
    } catch (err: any) {
      console.error('Failed to fetch results:', err);
      setData(generateMockData(examId));
    } finally {
      setIsLoading(false);
    }
  }, [examId, page, limit, filters]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    if (!authLoading && isInstructor) {
      fetchData();
    }
  }, [authLoading, isInstructor, router, fetchData]);

  // Generate mock stats from attempts
  function generateMockStats(attempts: StudentAttempt[]): ExamStats {
    const completedAttempts = attempts.filter(a => a.status === 'submitted' || a.status === 'graded');
    const scores = completedAttempts.map(a => a.percentage);
    const passedAttempts = completedAttempts.filter(a => a.isPassed);

    return {
      totalAttempts: attempts.length,
      completedAttempts: completedAttempts.length,
      averageScore: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      passRate: completedAttempts.length > 0 ? Math.round((passedAttempts.length / completedAttempts.length) * 100) : 0,
      highestScore: scores.length > 0 ? Math.max(...scores) : 0,
      lowestScore: scores.length > 0 ? Math.min(...scores) : 0,
      averageTimeSpent: completedAttempts.length > 0
        ? Math.round(completedAttempts.reduce((a, b) => a + b.timeSpent, 0) / completedAttempts.length)
        : 0,
      scoreDistribution: [
        { range: '0-20%', count: scores.filter(s => s >= 0 && s < 20).length },
        { range: '20-40%', count: scores.filter(s => s >= 20 && s < 40).length },
        { range: '40-60%', count: scores.filter(s => s >= 40 && s < 60).length },
        { range: '60-80%', count: scores.filter(s => s >= 60 && s < 80).length },
        { range: '80-100%', count: scores.filter(s => s >= 80 && s <= 100).length },
      ],
      attemptsOverTime: [],
      questionStats: [],
      totalViolations: attempts.reduce((a, b) => a + b.violationCount, 0),
      violationsByType: [],
    };
  }

  // Generate mock data for demonstration
  function generateMockData(examId: string): ExamResultsData {
    const mockAttempts: StudentAttempt[] = [
      {
        id: '1',
        userId: 'u1',
        user: { id: 'u1', firstName: 'John', lastName: 'Smith', email: 'john@example.com' },
        score: 85,
        maxScore: 100,
        percentage: 85,
        grade: 'B',
        isPassed: true,
        status: 'graded',
        startedAt: new Date(Date.now() - 7200000).toISOString(),
        submittedAt: new Date(Date.now() - 3600000).toISOString(),
        timeSpent: 2700,
        attemptNumber: 1,
        violationCount: 0,
      },
      {
        id: '2',
        userId: 'u2',
        user: { id: 'u2', firstName: 'Emma', lastName: 'Wilson', email: 'emma@example.com' },
        score: 92,
        maxScore: 100,
        percentage: 92,
        grade: 'A',
        isPassed: true,
        status: 'graded',
        startedAt: new Date(Date.now() - 10800000).toISOString(),
        submittedAt: new Date(Date.now() - 7200000).toISOString(),
        timeSpent: 3000,
        attemptNumber: 1,
        violationCount: 0,
      },
      {
        id: '3',
        userId: 'u3',
        user: { id: 'u3', firstName: 'Michael', lastName: 'Brown', email: 'michael@example.com' },
        score: 58,
        maxScore: 100,
        percentage: 58,
        grade: 'F',
        isPassed: false,
        status: 'graded',
        startedAt: new Date(Date.now() - 14400000).toISOString(),
        submittedAt: new Date(Date.now() - 10800000).toISOString(),
        timeSpent: 3300,
        attemptNumber: 1,
        violationCount: 2,
        violations: [{ type: 'Tab Switch', count: 2 }],
      },
      {
        id: '4',
        userId: 'u4',
        user: { id: 'u4', firstName: 'Sarah', lastName: 'Davis', email: 'sarah@example.com' },
        score: 76,
        maxScore: 100,
        percentage: 76,
        grade: 'C',
        isPassed: true,
        status: 'graded',
        startedAt: new Date(Date.now() - 18000000).toISOString(),
        submittedAt: new Date(Date.now() - 14400000).toISOString(),
        timeSpent: 2400,
        attemptNumber: 1,
        violationCount: 1,
        violations: [{ type: 'Face Not Detected', count: 1 }],
      },
      {
        id: '5',
        userId: 'u5',
        user: { id: 'u5', firstName: 'James', lastName: 'Johnson', email: 'james@example.com' },
        score: 68,
        maxScore: 100,
        percentage: 68,
        grade: 'D',
        isPassed: true,
        status: 'graded',
        startedAt: new Date(Date.now() - 21600000).toISOString(),
        submittedAt: new Date(Date.now() - 18000000).toISOString(),
        timeSpent: 2100,
        attemptNumber: 1,
        violationCount: 0,
      },
    ];

    return {
      exam: {
        id: examId,
        title: 'Final Exam - Introduction to Programming',
        description: 'Comprehensive final exam covering all course modules',
        courseId: 'c1',
        course: { id: 'c1', title: 'Introduction to Programming' },
        duration: 90,
        passingScore: 60,
        maxAttempts: 2,
        totalPoints: 100,
        questionCount: 50,
        startDate: new Date(Date.now() - 86400000).toISOString(),
        endDate: new Date(Date.now() + 604800000).toISOString(),
      },
      stats: {
        totalAttempts: 5,
        completedAttempts: 5,
        averageScore: 76,
        passRate: 80,
        highestScore: 92,
        lowestScore: 58,
        averageTimeSpent: 2700,
        scoreDistribution: [
          { range: '0-20%', count: 0 },
          { range: '20-40%', count: 0 },
          { range: '40-60%', count: 1 },
          { range: '60-80%', count: 2 },
          { range: '80-100%', count: 2 },
        ],
        attemptsOverTime: [
          { date: 'Mon', count: 1, avgScore: 85 },
          { date: 'Tue', count: 2, avgScore: 75 },
          { date: 'Wed', count: 1, avgScore: 92 },
          { date: 'Thu', count: 1, avgScore: 58 },
        ],
        questionStats: [
          { questionId: 'q1', questionText: 'What is a variable?', successRate: 95 },
          { questionId: 'q2', questionText: 'Explain recursion', successRate: 45 },
          { questionId: 'q3', questionText: 'What is OOP?', successRate: 78 },
          { questionId: 'q4', questionText: 'Define algorithm', successRate: 88 },
          { questionId: 'q5', questionText: 'What is Big O notation?', successRate: 35 },
        ],
        totalViolations: 3,
        violationsByType: [
          { type: 'Tab Switch', count: 2 },
          { type: 'Face Not Detected', count: 1 },
        ],
      },
      attempts: mockAttempts,
      pagination: {
        page: 1,
        limit: 20,
        total: 5,
        totalPages: 1,
      },
    };
  }

  // Filter and sort attempts
  const filteredAttempts = useMemo(() => {
    if (!data) return [];

    let filtered = [...data.attempts];

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          (a.user?.firstName?.toLowerCase() || '').includes(searchLower) ||
          (a.user?.lastName?.toLowerCase() || '').includes(searchLower) ||
          (a.user?.email?.toLowerCase() || '').includes(searchLower)
      );
    }

    // Status filter
    if (filters.status === 'passed') {
      filtered = filtered.filter((a) => a.isPassed);
    } else if (filters.status === 'failed') {
      filtered = filtered.filter((a) => !a.isPassed);
    }

    // Violations filter
    if (filters.hasViolations === 'yes') {
      filtered = filtered.filter((a) => a.violationCount > 0);
    } else if (filters.hasViolations === 'no') {
      filtered = filtered.filter((a) => a.violationCount === 0);
    }

    // Sort
    filtered.sort((a, b) => {
      let comparison = 0;
      switch (filters.sortBy) {
        case 'score':
          comparison = a.percentage - b.percentage;
          break;
        case 'timeSpent':
          comparison = a.timeSpent - b.timeSpent;
          break;
        case 'name':
          comparison = `${a.user?.lastName || ''} ${a.user?.firstName || ''}`.localeCompare(
            `${b.user?.lastName || ''} ${b.user?.firstName || ''}`
          );
          break;
        case 'submittedAt':
        default:
          comparison = new Date(a.submittedAt || 0).getTime() - new Date(b.submittedAt || 0).getTime();
          break;
      }
      return filters.sortOrder === 'desc' ? -comparison : comparison;
    });

    return filtered;
  }, [data, filters]);

  // Format time
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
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
      if (percentage >= 70) return 'text-yellow-600 dark:text-yellow-400';
      return 'text-green-600 dark:text-green-400';
    }
    return 'text-red-600 dark:text-red-400';
  };

  // Export to CSV
  const handleExportCSV = async () => {
    if (!data) return;

    setIsExporting(true);
    try {
      // Try API export first
      try {
        const response = await examApi.exportResults(examId, 'csv');
        const blob = new Blob([response.data], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `exam-results-${examId}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        return;
      } catch {
        // Fallback to client-side export
      }

      // Client-side CSV generation
      const headers = ['Student Name', 'Email', 'Score', 'Percentage', 'Grade', 'Status', 'Time Spent', 'Violations', 'Submitted At'];
      const rows = filteredAttempts.map((a) => [
        `${a.user.firstName} ${a.user.lastName}`,
        a.user.email,
        `${a.score}/${a.maxScore}`,
        `${a.percentage}%`,
        a.grade || '-',
        a.isPassed ? 'Passed' : 'Failed',
        formatTime(a.timeSpent),
        a.violationCount.toString(),
        a.submittedAt ? formatDate(a.submittedAt) : '-',
      ]);

      const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exam-results-${examId}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to export:', err);
      setError('Failed to export results. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  // Pass/Fail data for donut chart
  const passFailData = useMemo(() => {
    if (!data) return [];
    const passed = filteredAttempts.filter((a) => a.isPassed).length;
    const failed = filteredAttempts.filter((a) => !a.isPassed).length;
    return [
      { name: 'Passed', value: passed },
      { name: 'Failed', value: failed },
    ];
  }, [data, filteredAttempts]);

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
  if (error && !data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Error</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
          <Button variant="primary" onClick={fetchData}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <Link
            href="/instructor/exams"
            className="inline-flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 mb-2"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Exams
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{data.exam.title}</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {data.exam.course?.title && <span>{data.exam.course.title} | </span>}
            {data.exam.questionCount} Questions | {data.exam.duration} minutes | Pass: {data.exam.passingScore}%
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={handleExportCSV}
            isLoading={isExporting}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Attempts */}
        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
                <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.stats.totalAttempts}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Total Attempts</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Average Score */}
        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
                <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.stats.averageScore}%</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Average Score</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pass Rate */}
        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/30">
                <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.stats.passRate}%</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Pass Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Avg Time Spent */}
        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-orange-100 dark:bg-orange-900/30">
                <svg className="w-6 h-6 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatTime(data.stats.averageTimeSpent)}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Avg. Time</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* High/Low Scores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Highest Score</p>
                <p className="text-3xl font-bold text-green-600 dark:text-green-400">{data.stats.highestScore}%</p>
              </div>
              <svg className="w-12 h-12 text-green-200 dark:text-green-800" fill="currentColor" viewBox="0 0 24 24">
                <path d="M5 3v18l7-5 7 5V3H5z" />
              </svg>
            </div>
          </CardContent>
        </Card>

        <Card variant="bordered">
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Lowest Score</p>
                <p className="text-3xl font-bold text-red-600 dark:text-red-400">{data.stats.lowestScore}%</p>
              </div>
              <svg className="w-12 h-12 text-red-200 dark:text-red-800" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2l-5.5 9h11L12 2zm0 3.84L13.93 9h-3.87L12 5.84zM17.5 13c-2.49 0-4.5 2.01-4.5 4.5s2.01 4.5 4.5 4.5 4.5-2.01 4.5-4.5-2.01-4.5-4.5-4.5zm0 7c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5zM3 21.5h8v-2H3v2z" />
              </svg>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Score Distribution */}
        <Card variant="bordered">
          <CardHeader>
            <CardTitle>Score Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <SimpleBarChart
              data={data.stats.scoreDistribution}
              valueKey="count"
              labelKey="range"
              color="#3B82F6"
              height={200}
            />
          </CardContent>
        </Card>

        {/* Pass/Fail Distribution */}
        <Card variant="bordered">
          <CardHeader>
            <CardTitle>Pass/Fail Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center py-4">
              <DonutChart
                data={passFailData}
                colors={['#10B981', '#EF4444']}
                size={180}
              />
            </div>
          </CardContent>
        </Card>

        {/* Attempts Over Time */}
        {data.stats.attemptsOverTime.length > 0 && (
          <Card variant="bordered">
            <CardHeader>
              <CardTitle>Attempts Over Time</CardTitle>
            </CardHeader>
            <CardContent>
              <SimpleLineChart
                data={data.stats.attemptsOverTime}
                height={220}
              />
            </CardContent>
          </Card>
        )}

        {/* Question Difficulty Analysis */}
        {data.stats.questionStats.length > 0 && (
          <Card variant="bordered">
            <CardHeader>
              <CardTitle>Question Difficulty (Lowest Success Rates)</CardTitle>
            </CardHeader>
            <CardContent>
              <HorizontalBarChart
                data={data.stats.questionStats.sort((a, b) => a.successRate - b.successRate).slice(0, 5)}
                height={200}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Proctoring Violations Summary */}
      {data.stats.totalViolations > 0 && (
        <Card variant="bordered">
          <CardHeader>
            <CardTitle className="flex items-center text-red-600 dark:text-red-400">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Proctoring Violations Summary ({data.stats.totalViolations} total)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Violations by Type */}
              <div>
                <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">By Type</h4>
                <div className="space-y-2">
                  {data.stats.violationsByType.map((v, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded bg-red-50 dark:bg-red-900/20">
                      <span className="text-sm text-gray-700 dark:text-gray-300">{v.type}</span>
                      <span className="text-sm font-medium text-red-600 dark:text-red-400">{v.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Students with Violations */}
              <div>
                <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Students with Violations</h4>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {filteredAttempts
                    .filter((a) => a.violationCount > 0)
                    .map((a) => (
                      <Link
                        key={a.id}
                        href={`/instructor/exams/${examId}/results/${a.id}`}
                        className="flex items-center justify-between p-2 rounded bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                      >
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {a.user?.firstName || 'Unknown'} {a.user?.lastName || 'User'}
                        </span>
                        <span className="text-sm font-medium text-red-600 dark:text-red-400">
                          {a.violationCount} violations
                        </span>
                      </Link>
                    ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card variant="bordered" padding="sm">
        <div className="flex flex-wrap gap-4 p-4">
          {/* Search */}
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <input
                type="text"
                placeholder="Search by student name or email..."
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Status Filter */}
          <select
            value={filters.status}
            onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value as any }))}
            className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Status</option>
            <option value="passed">Passed</option>
            <option value="failed">Failed</option>
          </select>

          {/* Violations Filter */}
          <select
            value={filters.hasViolations}
            onChange={(e) => setFilters((prev) => ({ ...prev, hasViolations: e.target.value as any }))}
            className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Violations</option>
            <option value="yes">With Violations</option>
            <option value="no">No Violations</option>
          </select>

          {/* Sort By */}
          <select
            value={filters.sortBy}
            onChange={(e) => setFilters((prev) => ({ ...prev, sortBy: e.target.value as any }))}
            className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="submittedAt">Sort by Date</option>
            <option value="score">Sort by Score</option>
            <option value="timeSpent">Sort by Time</option>
            <option value="name">Sort by Name</option>
          </select>

          {/* Sort Order */}
          <button
            onClick={() => setFilters((prev) => ({ ...prev, sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc' }))}
            className="p-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"
            title={`Sort ${filters.sortOrder === 'asc' ? 'Descending' : 'Ascending'}`}
          >
            {filters.sortOrder === 'asc' ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h9m5-4v12m0 0l-4-4m4 4l4-4" />
              </svg>
            )}
          </button>
        </div>
      </Card>

      {/* Student Attempts Table */}
      <Card variant="bordered" padding="none">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Student</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Score</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Grade</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Time Spent</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Status</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Violations</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Submitted</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
              {filteredAttempts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                    <p className="text-gray-500 dark:text-gray-400">No attempts found</p>
                    <p className="text-sm text-gray-400 dark:text-gray-500">
                      {filters.search || filters.status || filters.hasViolations
                        ? 'Try adjusting your filters'
                        : 'No students have attempted this exam yet'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredAttempts.map((attempt) => (
                  <tr key={attempt.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/25">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 font-medium">
                          {attempt.user?.firstName?.[0] || '?'}{attempt.user?.lastName?.[0] || '?'}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {attempt.user?.firstName || 'Unknown'} {attempt.user?.lastName || 'User'}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{attempt.user?.email || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`font-semibold ${getGradeColor(attempt.percentage, data.exam.passingScore)}`}>
                        {attempt.percentage}%
                      </span>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {attempt.score}/{attempt.maxScore}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`text-lg font-bold ${getGradeColor(attempt.percentage, data.exam.passingScore)}`}>
                        {attempt.grade || '-'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="text-sm text-gray-900 dark:text-white">{formatTime(attempt.timeSpent)}</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${attempt.isPassed
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                        }`}>
                        {attempt.isPassed ? 'Passed' : 'Failed'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {attempt.violationCount > 0 ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
                          {attempt.violationCount}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400 dark:text-gray-500">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-sm text-gray-900 dark:text-white">
                        {attempt.submittedAt ? formatDate(attempt.submittedAt) : '-'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/instructor/exams/${examId}/results/${attempt.id}`}
                          className="p-2 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="View Details"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </Link>
                        <Link
                          href={`/instructor/exams/${examId}/proctoring/${attempt.id}`}
                          className="p-2 text-gray-500 hover:text-purple-600 dark:text-gray-400 dark:hover:text-purple-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="Proctoring Review"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        </Link>
                        <button
                          onClick={() => window.print()}
                          className="p-2 text-gray-500 hover:text-green-600 dark:text-gray-400 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="Download PDF"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, data.pagination.total)} of {data.pagination.total} results
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
                disabled={page === data.pagination.totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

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
    </div>
  );
}
