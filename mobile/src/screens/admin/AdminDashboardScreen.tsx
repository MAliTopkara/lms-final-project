import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { userApi, courseApi, questionApi, examApi } from '../../services/api';

interface SystemStats {
  totalUsers: number;
  totalInstructors: number;
  totalStudents: number;
  totalCourses: number;
  totalQuestions: number;
  totalExams: number;
}

interface RecentUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: { name: string; displayName: string }[];
  createdAt: string;
}

export default function AdminDashboardScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { colors } = useTheme();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [stats, setStats] = useState<SystemStats>({
    totalUsers: 0,
    totalInstructors: 0,
    totalStudents: 0,
    totalCourses: 0,
    totalQuestions: 0,
    totalExams: 0,
  });
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);

  const loadDashboardData = useCallback(async () => {
    try {
      // Fetch all users
      const usersResponse = await userApi.getAll({ limit: 100 });
      const users = usersResponse.users || [];

      const instructorCount = users.filter((u: any) =>
        u.roles?.some((r: any) => ['instructor', 'admin', 'super_admin'].includes(r.name))
      ).length;

      const studentCount = users.filter((u: any) =>
        u.roles?.some((r: any) => r.name === 'student')
      ).length;

      // Fetch courses
      let coursesCount = 0;
      try {
        const coursesResponse = await courseApi.getAll();
        coursesCount = coursesResponse.courses?.length || 0;
      } catch (e) {
        console.error('Courses fetch error:', e);
      }

      // Fetch questions
      let questionsCount = 0;
      try {
        const questionsResponse = await questionApi.getAll({ limit: 1 });
        questionsCount = questionsResponse.pagination?.totalItems || 0;
      } catch (e) {
        console.error('Questions fetch error:', e);
      }

      // Fetch exams
      let examsCount = 0;
      try {
        const examsResponse = await examApi.getAll();
        examsCount = examsResponse.exams?.length || 0;
      } catch (e) {
        console.error('Exams fetch error:', e);
      }

      setStats({
        totalUsers: users.length,
        totalInstructors: instructorCount,
        totalStudents: studentCount,
        totalCourses: coursesCount,
        totalQuestions: questionsCount,
        totalExams: examsCount,
      });

      // Get recent 5 users
      setRecentUsers(users.slice(0, 5).map((u: any) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        roles: u.roles || [],
        createdAt: u.createdAt,
      })));
    } catch (error) {
      console.error('Dashboard data loading error:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadDashboardData();
  }, [loadDashboardData]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getRoleBadgeColor = (roleName: string) => {
    switch (roleName) {
      case 'super_admin':
      case 'admin':
        return '#EF4444';
      case 'instructor':
        return '#3B82F6';
      case 'student':
        return '#10B981';
      default:
        return '#6B7280';
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading admin dashboard...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.error }]}>
          <View style={styles.headerContent}>
            <Text style={styles.greeting}>Admin Dashboard</Text>
            <Text style={styles.userName}>
              {user?.firstName || user?.username || 'Administrator'}
            </Text>
            <Text style={styles.headerSubtitle}>
              System Management & Statistics
            </Text>
          </View>
          <View style={styles.avatarContainer}>
            <View style={[styles.avatar, { backgroundColor: '#DC2626' }]}>
              <Text style={styles.avatarText}>A</Text>
            </View>
          </View>
        </View>

        {/* System Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#DBEAFE' }]}>
              <Text style={[styles.statIcon, { color: '#3B82F6' }]}>U</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalUsers}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Total Users
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#EDE9FE' }]}>
              <Text style={[styles.statIcon, { color: '#8B5CF6' }]}>I</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalInstructors}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Instructors
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#D1FAE5' }]}>
              <Text style={[styles.statIcon, { color: '#10B981' }]}>S</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalStudents}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Students
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.statIcon, { color: '#F59E0B' }]}>C</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalCourses}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Courses
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#FCE7F3' }]}>
              <Text style={[styles.statIcon, { color: '#EC4899' }]}>Q</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalQuestions}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Questions
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#FEE2E2' }]}>
              <Text style={[styles.statIcon, { color: '#EF4444' }]}>E</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalExams}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Exams
            </Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Admin Actions
          </Text>

          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#DBEAFE' }]}
              onPress={() => navigation.navigate('Profile', { screen: 'ManageUsers' })}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#3B82F6' }]}>
                <Text style={styles.actionIcon}>[U]</Text>
              </View>
              <Text style={[styles.actionTitle, { color: '#1E40AF' }]}>
                Manage Users
              </Text>
              <Text style={[styles.actionDesc, { color: '#3B82F6' }]}>
                View and manage all users
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#FEE2E2' }]}
              onPress={() => navigation.navigate('Profile', { screen: 'RoleManagement' })}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#EF4444' }]}>
                <Text style={styles.actionIcon}>[R]</Text>
              </View>
              <Text style={[styles.actionTitle, { color: '#991B1B' }]}>
                Role Management
              </Text>
              <Text style={[styles.actionDesc, { color: '#DC2626' }]}>
                Assign roles to users
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#D1FAE5' }]}
              onPress={() => navigation.navigate('Courses')}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#10B981' }]}>
                <Text style={styles.actionIcon}>[C]</Text>
              </View>
              <Text style={[styles.actionTitle, { color: '#065F46' }]}>
                All Courses
              </Text>
              <Text style={[styles.actionDesc, { color: '#059669' }]}>
                Manage all courses
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Users */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Recent Users
          </Text>

          {recentUsers.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No users found
              </Text>
            </View>
          ) : (
            recentUsers.map((recentUser) => (
              <View
                key={recentUser.id}
                style={[styles.userCard, { backgroundColor: colors.card }]}
              >
                <View style={[styles.userIcon, { backgroundColor: colors.primary + '20' }]}>
                  <Text style={[styles.userIconText, { color: colors.primary }]}>
                    {(recentUser.firstName?.[0] || 'U').toUpperCase()}
                  </Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={[styles.userName, { color: colors.text }]}>
                    {recentUser.firstName} {recentUser.lastName}
                  </Text>
                  <Text style={[styles.userEmail, { color: colors.textMuted }]}>
                    {recentUser.email}
                  </Text>
                  <View style={styles.rolesContainer}>
                    {recentUser.roles.slice(0, 2).map((role, index) => (
                      <View
                        key={index}
                        style={[
                          styles.roleBadge,
                          { backgroundColor: getRoleBadgeColor(role.name) + '20' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleBadgeText,
                            { color: getRoleBadgeColor(role.name) },
                          ]}
                        >
                          {role.displayName || role.name}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
                <Text style={[styles.userDate, { color: colors.textMuted }]}>
                  {formatDate(recentUser.createdAt)}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Admin Notice */}
        <View style={[styles.noticeContainer, { backgroundColor: colors.card }]}>
          <View style={[styles.noticeIcon, { backgroundColor: '#FEE2E2' }]}>
            <Text style={styles.noticeIconText}>!</Text>
          </View>
          <View style={styles.noticeContent}>
            <Text style={[styles.noticeTitle, { color: colors.text }]}>
              Administrator Privileges
            </Text>
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              You have full system access. Use role management features carefully. All administrative actions are logged for security purposes.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  headerContent: {
    flex: 1,
  },
  greeting: {
    fontSize: 14,
    color: '#FEE2E2',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#FEE2E2',
    marginTop: 4,
  },
  avatarContainer: {
    marginLeft: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  avatarText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    paddingTop: 0,
    marginTop: -20,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '30%',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statIcon: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
  },
  sectionContainer: {
    padding: 16,
    paddingTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  actionsContainer: {
    gap: 12,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
  },
  actionIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  actionIcon: {
    fontSize: 18,
    color: '#fff',
    fontWeight: 'bold',
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  actionDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  emptyCard: {
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  userIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  userIconText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 12,
    marginBottom: 6,
  },
  rolesContainer: {
    flexDirection: 'row',
    gap: 6,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  userDate: {
    fontSize: 11,
    marginLeft: 8,
  },
  noticeContainer: {
    flexDirection: 'row',
    margin: 16,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  noticeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  noticeIconText: {
    color: '#EF4444',
    fontSize: 18,
    fontWeight: 'bold',
  },
  noticeContent: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 18,
  },
});
