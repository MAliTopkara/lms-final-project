'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { courseApi, enrollmentApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import {
  ArrowLeft,
  Search,
  UserPlus,
  Users,
  Check,
  X,
  Trash2,
  Mail,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Upload,
} from 'lucide-react';

interface Student {
  id: string;
  userId: string;
  status: 'pending' | 'active' | 'completed' | 'dropped' | 'suspended' | 'rejected';
  progress: number;
  enrolledAt: string;
  completedAt?: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  };
}

interface Course {
  id: string;
  title: string;
  enrollmentType: string;
}

interface SearchUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
}

export default function CourseStudentsPage() {
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;
  const { isLoading: authLoading, isInstructor } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [pendingStudents, setPendingStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('active');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  // Modals
  const [addModal, setAddModal] = useState(false);
  const [searchUsers, setSearchUsers] = useState<SearchUser[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [isSearching, setIsSearching] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);

  const [removeModal, setRemoveModal] = useState<{ open: boolean; student: Student | null }>({
    open: false,
    student: null,
  });

  const fetchCourse = useCallback(async () => {
    try {
      const response = await courseApi.getById(courseId);
      setCourse(response.data.course || response.data);
    } catch (err) {
      console.error('Failed to fetch course:', err);
    }
  }, [courseId]);

  const fetchStudents = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await enrollmentApi.getCourseStudents(courseId, {
        status: statusFilter || undefined,
        page: pagination.page,
      });
      setStudents(response.data.students || []);
      setPagination((prev) => ({
        ...prev,
        total: response.data.pagination?.totalItems || 0,
        totalPages: response.data.pagination?.totalPages || 1,
      }));
    } catch (err: any) {
      console.error('Failed to fetch students:', err);
      setError('Failed to load students');
    } finally {
      setIsLoading(false);
    }
  }, [courseId, statusFilter, pagination.page]);

  const fetchPendingStudents = useCallback(async () => {
    try {
      const response = await enrollmentApi.getPendingEnrollments(courseId);
      setPendingStudents(response.data.enrollments || []);
    } catch (err) {
      console.error('Failed to fetch pending students:', err);
    }
  }, [courseId]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    if (!authLoading && isInstructor) {
      fetchCourse();
      fetchStudents();
      fetchPendingStudents();
    }
  }, [authLoading, isInstructor, router, fetchCourse, fetchStudents, fetchPendingStudents]);

  // Search users for enrollment
  const handleSearchUsers = async () => {
    if (!userSearchQuery.trim()) return;

    setIsSearching(true);
    try {
      const response = await enrollmentApi.searchUsersForEnrollment(courseId, {
        search: userSearchQuery,
      });
      setSearchUsers(response.data.users || []);
    } catch (err) {
      console.error('Failed to search users:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleToggleUserSelection = (userId: string) => {
    const newSelected = new Set(selectedUsers);
    if (newSelected.has(userId)) {
      newSelected.delete(userId);
    } else {
      newSelected.add(userId);
    }
    setSelectedUsers(newSelected);
  };

  const handleBulkEnroll = async () => {
    if (selectedUsers.size === 0) return;

    setIsEnrolling(true);
    try {
      await enrollmentApi.bulkEnroll(courseId, {
        userIds: Array.from(selectedUsers),
      });
      setSuccessMessage(`Successfully enrolled ${selectedUsers.size} student(s)`);
      setAddModal(false);
      setSelectedUsers(new Set());
      setSearchUsers([]);
      setUserSearchQuery('');
      fetchStudents();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to enroll students');
    } finally {
      setIsEnrolling(false);
    }
  };

  const handleApproveEnrollment = async (enrollmentId: string) => {
    try {
      await enrollmentApi.approveEnrollment(enrollmentId);
      setSuccessMessage('Enrollment approved');
      fetchStudents();
      fetchPendingStudents();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to approve enrollment');
    }
  };

  const handleRejectEnrollment = async (enrollmentId: string) => {
    try {
      await enrollmentApi.rejectEnrollment(enrollmentId);
      setSuccessMessage('Enrollment rejected');
      fetchPendingStudents();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to reject enrollment');
    }
  };

  const handleBulkApprove = async () => {
    if (pendingStudents.length === 0) return;

    try {
      await enrollmentApi.bulkApprove(courseId, {
        enrollmentIds: pendingStudents.map((s) => s.id),
      });
      setSuccessMessage(`Approved ${pendingStudents.length} enrollment(s)`);
      fetchStudents();
      fetchPendingStudents();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to approve enrollments');
    }
  };

  const handleRemoveStudent = async () => {
    if (!removeModal.student) return;

    try {
      await enrollmentApi.removeStudent(removeModal.student.id);
      setSuccessMessage('Student removed from course');
      setRemoveModal({ open: false, student: null });
      fetchStudents();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to remove student');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'completed':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
      case 'dropped':
      case 'rejected':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const filteredStudents = students.filter((student) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      student.user.firstName.toLowerCase().includes(query) ||
      student.user.lastName.toLowerCase().includes(query) ||
      student.user.email.toLowerCase().includes(query)
    );
  });

  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href={`/instructor/courses/${courseId}/edit`}
            className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Course Students</h1>
            <p className="text-gray-600 dark:text-gray-400">{course?.title}</p>
          </div>
        </div>
        <Button onClick={() => setAddModal(true)}>
          <UserPlus className="w-4 h-4 mr-2" />
          Add Students
        </Button>
      </div>

      {/* Messages */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-600 dark:text-red-400">{error}</p>
          <button onClick={() => setError(null)} className="text-sm underline mt-1">
            Dismiss
          </button>
        </div>
      )}
      {successMessage && (
        <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
          <p className="text-green-600 dark:text-green-400">{successMessage}</p>
        </div>
      )}

      {/* Pending Enrollments */}
      {pendingStudents.length > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
              <h2 className="font-semibold text-yellow-800 dark:text-yellow-200">
                Pending Enrollment Requests ({pendingStudents.length})
              </h2>
            </div>
            <Button size="sm" onClick={handleBulkApprove}>
              <Check className="w-4 h-4 mr-1" />
              Approve All
            </Button>
          </div>
          <div className="space-y-2">
            {pendingStudents.map((enrollment) => (
              <div
                key={enrollment.id}
                className="flex items-center justify-between bg-white dark:bg-gray-800 rounded-lg p-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center">
                    {enrollment.user.avatar ? (
                      <img
                        src={enrollment.user.avatar}
                        alt=""
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-gray-600 dark:text-gray-400 font-medium">
                        {enrollment.user.firstName.charAt(0)}
                        {enrollment.user.lastName.charAt(0)}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {enrollment.user.firstName} {enrollment.user.lastName}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{enrollment.user.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleApproveEnrollment(enrollment.id)}
                    className="p-2 text-green-600 hover:bg-green-100 dark:hover:bg-green-900/30 rounded-lg"
                    title="Approve"
                  >
                    <CheckCircle className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleRejectEnrollment(enrollment.id)}
                    className="p-2 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg"
                    title="Reject"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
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
                onChange={(e) => setSearchQuery(e.target.value)}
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
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="dropped">Dropped</option>
          </select>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">No Students Found</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {searchQuery || statusFilter
                ? 'No students match your filters.'
                : 'No students enrolled in this course yet.'}
            </p>
            {!searchQuery && !statusFilter && (
              <Button onClick={() => setAddModal(true)}>
                <UserPlus className="w-4 h-4 mr-2" />
                Add Students
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Student
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Status
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Progress
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Enrolled
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/25">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center flex-shrink-0">
                          {student.user.avatar ? (
                            <img
                              src={student.user.avatar}
                              alt=""
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            <span className="text-gray-600 dark:text-gray-400 font-medium text-sm">
                              {student.user.firstName.charAt(0)}
                              {student.user.lastName.charAt(0)}
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {student.user.firstName} {student.user.lastName}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{student.user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize ${getStatusBadge(
                          student.status
                        )}`}
                      >
                        {student.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-24 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{ width: `${student.progress || 0}%` }}
                          />
                        </div>
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {Math.round(student.progress || 0)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-gray-600 dark:text-gray-400">
                      {student.enrolledAt
                        ? new Date(student.enrolledAt).toLocaleDateString()
                        : '-'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <a
                          href={`mailto:${student.user.email}`}
                          className="p-2 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="Send Email"
                        >
                          <Mail className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => setRemoveModal({ open: true, student })}
                          className="p-2 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="Remove Student"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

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

      {/* Add Students Modal */}
      {addModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setAddModal(false)} />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-lg w-full max-h-[80vh] flex flex-col">
              <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Add Students</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Search and select students to enroll in this course
                </p>
              </div>

              <div className="p-6 space-y-4 overflow-y-auto flex-1">
                {/* Search */}
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      placeholder="Search by name or email..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSearchUsers()}
                      className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  </div>
                  <Button onClick={handleSearchUsers} isLoading={isSearching}>
                    Search
                  </Button>
                </div>

                {/* Selected Count */}
                {selectedUsers.size > 0 && (
                  <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      {selectedUsers.size} student(s) selected
                    </p>
                  </div>
                )}

                {/* Search Results */}
                {searchUsers.length > 0 ? (
                  <div className="space-y-2">
                    {searchUsers.map((user) => (
                      <label
                        key={user.id}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedUsers.has(user.id)
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                            : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedUsers.has(user.id)}
                          onChange={() => handleToggleUserSelection(user.id)}
                          className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center flex-shrink-0">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt=""
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            <span className="text-gray-600 dark:text-gray-400 font-medium text-sm">
                              {user.firstName.charAt(0)}
                              {user.lastName.charAt(0)}
                            </span>
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 dark:text-white">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{user.email}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                ) : userSearchQuery && !isSearching ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    No users found matching your search
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    Search for users to add to this course
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
                <Button variant="outline" onClick={() => setAddModal(false)}>
                  Cancel
                </Button>
                <Button onClick={handleBulkEnroll} disabled={selectedUsers.size === 0} isLoading={isEnrolling}>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Enroll Selected
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Remove Student Modal */}
      {removeModal.open && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-black bg-opacity-50"
              onClick={() => setRemoveModal({ open: false, student: null })}
            />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 dark:bg-red-900/30 mb-4">
                  <Trash2 className="h-6 w-6 text-red-600 dark:text-red-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Remove Student
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  Are you sure you want to remove {removeModal.student?.user.firstName}{' '}
                  {removeModal.student?.user.lastName} from this course? Their progress will be preserved
                  but they will no longer have access.
                </p>
                <div className="flex gap-3 justify-center">
                  <Button variant="outline" onClick={() => setRemoveModal({ open: false, student: null })}>
                    Cancel
                  </Button>
                  <Button variant="danger" onClick={handleRemoveStudent}>
                    Remove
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
