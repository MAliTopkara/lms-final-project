'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import api, { userApi, courseApi, quizApi } from '@/lib/api';

// Types
interface DashboardStats {
  totalUsers: number;
  totalCourses: number;
  totalQuizzes: number;
  totalEnrollments: number;
  studentCount: number;
  instructorCount: number;
  adminCount: number;
}

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  createdAt: string;
  roles: { id: string; name: string }[];
  isActive: boolean;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, isAdmin } = useAuth();

  // State
  const [activeTab, setActiveTab] = useState<'stats' | 'participants'>('stats');
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalCourses: 0,
    totalQuizzes: 0,
    totalEnrollments: 0,
    studentCount: 0,
    instructorCount: 0,
    adminCount: 0,
  });
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Fetch data
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [usersRes, coursesRes, quizzesRes] = await Promise.all([
        userApi.getAll({ limit: 500 }).catch(() => ({ data: { users: [], pagination: { total: 0 } } })),
        courseApi.getAll({ limit: 100 }).catch(() => ({ data: { courses: [], pagination: { total: 0 } } })),
        quizApi.getAll({ page: 1 }).catch(() => ({ data: { quizzes: [], pagination: { total: 0 } } })),
      ]);

      const allUsers = usersRes.data.users || [];
      const courses = coursesRes.data.courses || [];
      const quizzes = quizzesRes.data.quizzes || [];

      // Calculate statistics
      const totalEnrollments = courses.reduce((sum: number, c: any) => sum + (c.enrollmentCount || 0), 0);
      
      // Count by role
      const studentCount = allUsers.filter((u: User) => 
        u.roles?.some((r: any) => r.name === 'student') || u.roles?.length === 0
      ).length;
      const instructorCount = allUsers.filter((u: User) => 
        u.roles?.some((r: any) => r.name === 'instructor')
      ).length;
      const adminCount = allUsers.filter((u: User) => 
        u.roles?.some((r: any) => ['admin', 'super_admin'].includes(r.name))
      ).length;

      setStats({
        totalUsers: usersRes.data.pagination?.total || allUsers.length,
        totalCourses: coursesRes.data.pagination?.total || courses.length,
        totalQuizzes: quizzesRes.data.pagination?.total || quizzes.length,
        totalEnrollments,
        studentCount,
        instructorCount,
        adminCount,
      });

      setUsers(allUsers);
    } catch (err: any) {
      console.error('Failed to fetch data:', err);
      setError('Veriler yüklenemedi. Lütfen tekrar deneyin.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push('/dashboard');
      return;
    }
    if (!authLoading && isAdmin) {
      fetchData();
    }
  }, [authLoading, isAdmin, router, fetchData]);

  // Update user role
  const updateUserRole = async (userId: string, newRole: string) => {
    setUpdatingUserId(userId);
    try {
      await api.put(`/users/${userId}/role`, { role: newRole });
      // Refresh users
      await fetchData();
    } catch (err: any) {
      console.error('Failed to update role:', err);
      alert('Rol güncellenemedi: ' + (err.response?.data?.message || err.message));
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Filter users
  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      u.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (roleFilter === 'all') return matchesSearch;
    
    const userRole = u.roles?.[0]?.name || 'student';
    return matchesSearch && userRole === roleFilter;
  });

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  // Get role display
  const getRoleDisplay = (roles: { name: string }[]) => {
    const role = roles?.[0]?.name || 'student';
    const roleMap: { [key: string]: { label: string; color: string } } = {
      'super_admin': { label: 'Süper Admin', color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' },
      'admin': { label: 'Admin', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' },
      'instructor': { label: 'Eğitmen', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' },
      'student': { label: 'Öğrenci', color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' },
    };
    return roleMap[role] || roleMap['student'];
  };

  // Loading
  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Yükleniyor...</p>
        </div>
      </div>
    );
  }

  // Access denied
  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Erişim Engellendi</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">Bu sayfaya erişim yetkiniz yok.</p>
          <Link href="/dashboard" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Dashboard'a Git
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Paneli</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Hoş geldiniz, {user?.firstName}! Platform yönetim paneli.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/profile"
            className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Profil
          </Link>
          <Link
            href="/settings"
            className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Ayarlar
          </Link>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex gap-4">
          <button
            onClick={() => setActiveTab('stats')}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'stats'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
          >
            📊 İstatistikler
          </button>
          <button
            onClick={() => setActiveTab('participants')}
            className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'participants'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
          >
            👥 Katılımcılar
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          {/* Statistics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Total Users */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
                  <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-3xl font-bold text-gray-900 dark:text-white">{stats.totalUsers}</h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm">Toplam Kullanıcı</p>
                </div>
              </div>
            </div>

            {/* Total Courses */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
                  <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-3xl font-bold text-gray-900 dark:text-white">{stats.totalCourses}</h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm">Toplam Kurs</p>
                </div>
              </div>
            </div>

            {/* Total Enrollments */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-orange-100 dark:bg-orange-900/30">
                  <svg className="w-6 h-6 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-3xl font-bold text-gray-900 dark:text-white">{stats.totalEnrollments}</h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm">Toplam Kayıt</p>
                </div>
              </div>
            </div>

            {/* Total Quizzes */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/30">
                  <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-3xl font-bold text-gray-900 dark:text-white">{stats.totalQuizzes}</h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm">Toplam Sınav</p>
                </div>
              </div>
            </div>
          </div>

          {/* Role Distribution */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Rol Dağılımı</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div>
                  <p className="text-sm text-green-600 dark:text-green-400">Öğrenciler</p>
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{stats.studentCount}</p>
                </div>
                <div className="text-3xl">🎓</div>
              </div>
              <div className="flex items-center justify-between p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div>
                  <p className="text-sm text-blue-600 dark:text-blue-400">Eğitmenler</p>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{stats.instructorCount}</p>
                </div>
                <div className="text-3xl">👨‍🏫</div>
              </div>
              <div className="flex items-center justify-between p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <div>
                  <p className="text-sm text-purple-600 dark:text-purple-400">Adminler</p>
                  <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">{stats.adminCount}</p>
                </div>
                <div className="text-3xl">👑</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'participants' && (
        <div className="space-y-4">
          {/* Search and Filter */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="İsim veya email ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tüm Roller</option>
              <option value="student">Öğrenci</option>
              <option value="instructor">Eğitmen</option>
              <option value="admin">Admin</option>
            </select>
            <button
              onClick={fetchData}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              🔄 Yenile
            </button>
          </div>

          {/* Users Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Kullanıcı</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Email</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Mevcut Rol</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Kayıt Tarihi</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">Rol Değiştir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-gray-500 dark:text-gray-400">
                        Kullanıcı bulunamadı
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-medium">
                              {u.firstName?.charAt(0)}{u.lastName?.charAt(0)}
                            </div>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {u.firstName} {u.lastName}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">{u.email}</td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoleDisplay(u.roles).color}`}>
                            {getRoleDisplay(u.roles).label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">{formatDate(u.createdAt)}</td>
                        <td className="py-3 px-4">
                          <select
                            value={u.roles?.[0]?.name || 'student'}
                            onChange={(e) => updateUserRole(u.id, e.target.value)}
                            disabled={updatingUserId === u.id || u.id === user?.id}
                            className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                          >
                            <option value="student">Öğrenci</option>
                            <option value="instructor">Eğitmen</option>
                            <option value="admin">Admin</option>
                          </select>
                          {updatingUserId === u.id && (
                            <span className="ml-2 text-sm text-blue-600">Güncelleniyor...</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {/* Pagination info */}
            <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
              Toplam {filteredUsers.length} kullanıcı gösteriliyor
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
