'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { assignmentApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import {
  ArrowLeft,
  Edit,
  Eye,
  EyeOff,
  Users,
  Clock,
  CheckCircle,
  AlertCircle,
  FileText,
  Download,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Search,
  Calendar,
  Award,
  Loader,
  RotateCcw,
} from 'lucide-react';

interface Assignment {
  id: string;
  title: string;
  description?: string;
  instructions?: string;
  dueDate?: string;
  maxPoints: number;
  passingPoints: number;
  allowLateSubmission: boolean;
  latePenaltyPercent: number;
  maxAttempts: number;
  submissionType: string;
  allowedFileTypes: string[];
  maxFileSize: number;
  maxFiles: number;
  isPublished: boolean;
  course?: { id: string; title: string };
  module?: { id: string; title: string };
  submissionCount?: number;
  gradedCount?: number;
}

interface Submission {
  id: string;
  attemptNumber: number;
  textContent?: string;
  files: any[];
  status: 'draft' | 'submitted' | 'graded' | 'returned' | 'resubmit_requested';
  submittedAt?: string;
  isLate: boolean;
  score?: number;
  feedback?: string;
  gradedAt?: string;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  };
}

export default function AssignmentSubmissionsPage() {
  const router = useRouter();
  const params = useParams();
  const assignmentId = params.id as string;
  const { isLoading: authLoading, isInstructor } = useAuth();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  // Grading modal
  const [gradeModal, setGradeModal] = useState<{ open: boolean; submission: Submission | null }>({
    open: false,
    submission: null,
  });
  const [gradeForm, setGradeForm] = useState({ score: '', feedback: '' });
  const [isGrading, setIsGrading] = useState(false);

  const fetchAssignment = useCallback(async () => {
    try {
      const response = await assignmentApi.getById(assignmentId);
      setAssignment(response.data.assignment || response.data);
    } catch (err) {
      console.error('Failed to fetch assignment:', err);
      setError('Failed to load assignment');
    }
  }, [assignmentId]);

  const fetchSubmissions = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: any = {
        page: pagination.page,
        limit: pagination.limit,
      };
      if (statusFilter) params.status = statusFilter;
      if (searchQuery) params.search = searchQuery;

      const response = await assignmentApi.getSubmissions(assignmentId, params);
      setSubmissions(response.data.submissions || []);
      setPagination((prev) => ({
        ...prev,
        total: response.data.pagination?.totalItems || 0,
        totalPages: response.data.pagination?.totalPages || 1,
      }));
    } catch (err) {
      console.error('Failed to fetch submissions:', err);
    } finally {
      setIsLoading(false);
    }
  }, [assignmentId, pagination.page, pagination.limit, statusFilter, searchQuery]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    if (!authLoading && isInstructor) {
      fetchAssignment();
      fetchSubmissions();
    }
  }, [authLoading, isInstructor, router, fetchAssignment, fetchSubmissions]);

  const handleTogglePublish = async () => {
    if (!assignment) return;
    try {
      await assignmentApi.togglePublish(assignmentId);
      setAssignment({ ...assignment, isPublished: !assignment.isPublished });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleGrade = async () => {
    if (!gradeModal.submission || !gradeForm.score) return;

    setIsGrading(true);
    try {
      await assignmentApi.gradeSubmission(gradeModal.submission.id, {
        score: parseFloat(gradeForm.score),
        feedback: gradeForm.feedback,
        status: 'graded',
      });
      setGradeModal({ open: false, submission: null });
      setGradeForm({ score: '', feedback: '' });
      fetchSubmissions();
      fetchAssignment();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to grade submission');
    } finally {
      setIsGrading(false);
    }
  };

  const handleRequestResubmission = async (submission: Submission) => {
    try {
      await assignmentApi.requestResubmission(submission.id);
      fetchSubmissions();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to request resubmission');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'submitted':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'graded':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'returned':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400';
      case 'resubmit_requested':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (authLoading || !assignment) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link
            href="/instructor/assignments"
            className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg mt-1"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{assignment.title}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              {assignment.course?.title}
              {assignment.module && ` / ${assignment.module.title}`}
            </p>
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-500 dark:text-gray-400">
              <span className="flex items-center gap-1">
                <Award className="w-4 h-4" />
                {assignment.maxPoints} points
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                Due: {formatDate(assignment.dueDate)}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-xs font-medium ${
                  assignment.isPublished
                    ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                    : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                }`}
              >
                {assignment.isPublished ? 'Published' : 'Draft'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/instructor/assignments/${assignmentId}/edit`}
            className="inline-flex items-center px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Edit className="w-4 h-4 mr-2" />
            Edit
          </Link>
          <Button onClick={handleTogglePublish} variant={assignment.isPublished ? 'outline' : 'primary'}>
            {assignment.isPublished ? (
              <>
                <EyeOff className="w-4 h-4 mr-2" />
                Unpublish
              </>
            ) : (
              <>
                <Eye className="w-4 h-4 mr-2" />
                Publish
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {assignment.submissionCount || 0}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">Submissions</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {assignment.gradedCount || 0}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">Graded</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
              <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {(assignment.submissionCount || 0) - (assignment.gradedCount || 0)}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">Pending</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
              <Award className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{assignment.maxPoints}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">Max Points</p>
            </div>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <input
                type="text"
                placeholder="Search students..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPagination((prev) => ({ ...prev, page: 1 }));
                }}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            </div>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            className="px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Status</option>
            <option value="submitted">Submitted</option>
            <option value="graded">Graded</option>
            <option value="resubmit_requested">Resubmit Requested</option>
          </select>
        </div>
      </div>

      {/* Submissions List */}
      {isLoading ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </div>
      ) : submissions.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
          <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">No Submissions Yet</h3>
          <p className="text-gray-600 dark:text-gray-400">
            {searchQuery || statusFilter
              ? 'No submissions match your filters.'
              : 'Students have not submitted this assignment yet.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Student
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Submitted
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Status
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Score
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Files
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
                {submissions.map((submission) => (
                  <tr key={submission.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/25">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center flex-shrink-0">
                          {submission.student.avatar ? (
                            <img
                              src={submission.student.avatar}
                              alt=""
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            <span className="text-gray-600 dark:text-gray-400 font-medium text-sm">
                              {submission.student.firstName.charAt(0)}
                              {submission.student.lastName.charAt(0)}
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {submission.student.firstName} {submission.student.lastName}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {submission.student.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="text-sm">
                        <p className="text-gray-900 dark:text-white">{formatDate(submission.submittedAt)}</p>
                        {submission.isLate && (
                          <span className="text-red-500 text-xs flex items-center justify-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            Late
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize ${getStatusBadge(
                          submission.status
                        )}`}
                      >
                        {submission.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {submission.score !== undefined && submission.score !== null ? (
                        <span className="font-medium text-gray-900 dark:text-white">
                          {submission.score} / {assignment.maxPoints}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {submission.files?.length > 0 ? (
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {submission.files.length} file(s)
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/instructor/assignments/submission/${submission.id}`}
                          className="p-2 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {submission.status !== 'graded' && (
                          <button
                            onClick={() => {
                              setGradeForm({
                                score: submission.score?.toString() || '',
                                feedback: submission.feedback || '',
                              });
                              setGradeModal({ open: true, submission });
                            }}
                            className="p-2 text-gray-500 hover:text-green-600 dark:text-gray-400 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                            title="Grade"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                        {submission.status === 'submitted' && (
                          <button
                            onClick={() => handleRequestResubmission(submission)}
                            className="p-2 text-gray-500 hover:text-orange-600 dark:text-gray-400 dark:hover:text-orange-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                            title="Request Resubmission"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
                  disabled={pagination.page === 1}
                  className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
                  disabled={pagination.page === pagination.totalPages}
                  className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grade Modal */}
      {gradeModal.open && gradeModal.submission && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-black bg-opacity-50"
              onClick={() => setGradeModal({ open: false, submission: null })}
            />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Grade Submission</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                {gradeModal.submission.student.firstName} {gradeModal.submission.student.lastName}
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Score (out of {assignment.maxPoints})
                  </label>
                  <input
                    type="number"
                    value={gradeForm.score}
                    onChange={(e) => setGradeForm({ ...gradeForm, score: e.target.value })}
                    min="0"
                    max={assignment.maxPoints}
                    step="0.5"
                    className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Feedback
                  </label>
                  <textarea
                    value={gradeForm.feedback}
                    onChange={(e) => setGradeForm({ ...gradeForm, feedback: e.target.value })}
                    rows={4}
                    placeholder="Optional feedback for the student..."
                    className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <Button variant="outline" onClick={() => setGradeModal({ open: false, submission: null })}>
                  Cancel
                </Button>
                <Button onClick={handleGrade} disabled={!gradeForm.score} isLoading={isGrading}>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Submit Grade
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
