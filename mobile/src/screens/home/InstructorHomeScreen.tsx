import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { courseApi, examApi } from '../../services/api';

interface DashboardStats {
  totalCourses: number;
  totalStudents: number;
  totalExams: number;
  pendingGrades: number;
}

interface RecentActivity {
  id: string;
  type: 'exam' | 'course' | 'submission';
  title: string;
  description: string;
  time: string;
}

export default function InstructorHomeScreen() {
  const navigation = useNavigation<any>();
  const { user, isAdmin } = useAuth();
  const { colors } = useTheme();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({
    totalCourses: 0,
    totalStudents: 0,
    totalExams: 0,
    pendingGrades: 0,
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);

  const loadDashboardData = useCallback(async () => {
    try {
      // Fetch courses
      const coursesResponse = await courseApi.getAll();
      const courses = coursesResponse.courses || [];

      // Fetch exams
      let exams: any[] = [];
      try {
        const examsResponse = await examApi.getAll();
        exams = examsResponse.exams || [];
      } catch (e) {
        // Exams API might not be available
      }

      // Calculate stats
      const totalStudents = courses.reduce((sum: number, c: any) => sum + (c.enrollmentCount || 0), 0);

      setStats({
        totalCourses: courses.length,
        totalStudents: totalStudents,
        totalExams: exams.length,
        pendingGrades: 5, // Mock data
      });

      // Mock recent activity
      setRecentActivity([
        {
          id: '1',
          type: 'exam',
          title: 'Final Exam Scheduled',
          description: 'React Native Development course',
          time: '2 hours ago',
        },
        {
          id: '2',
          type: 'submission',
          title: 'New Quiz Submissions',
          description: '15 students completed Quiz 3',
          time: '5 hours ago',
        },
        {
          id: '3',
          type: 'course',
          title: 'Course Published',
          description: 'JavaScript Fundamentals is now live',
          time: 'Yesterday',
        },
      ]);
    } catch (error) {
      console.error('Dashboard data loading error:', error);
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

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const getRoleLabel = () => {
    if (isAdmin) return 'Administrator';
    return 'Instructor';
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'exam':
        return '[E]';
      case 'course':
        return '[C]';
      case 'submission':
        return '[S]';
      default:
        return '[A]';
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'exam':
        return '#F59E0B';
      case 'course':
        return '#3B82F6';
      case 'submission':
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
            Loading dashboard...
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
        <View style={[styles.header, { backgroundColor: colors.primary }]}>
          <View style={styles.headerContent}>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.userName}>
              {user?.firstName || user?.username || 'Instructor'}
            </Text>
            <View style={styles.roleContainer}>
              <Text style={styles.roleLabel}>{getRoleLabel()}</Text>
            </View>
          </View>
          <View style={styles.avatarContainer}>
            <View style={[styles.avatar, { backgroundColor: colors.primaryLight }]}>
              <Text style={styles.avatarText}>
                {(user?.firstName?.[0] || user?.username?.[0] || 'I').toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#DBEAFE' }]}>
              <Text style={[styles.statIcon, { color: '#3B82F6' }]}>C</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalCourses}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Courses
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
              <Text style={[styles.statIcon, { color: '#F59E0B' }]}>E</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.totalExams}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Exams
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#FEE2E2' }]}>
              <Text style={[styles.statIcon, { color: '#EF4444' }]}>G</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.pendingGrades}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              To Grade
            </Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Quick Actions
          </Text>

          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#DBEAFE' }]}
              onPress={() => navigation.navigate('Courses')}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#3B82F6' }]}>
                <Text style={styles.actionIcon}>[+]</Text>
              </View>
              <Text style={[styles.actionTitle, { color: '#1E40AF' }]}>
                Manage Courses
              </Text>
              <Text style={[styles.actionDesc, { color: '#3B82F6' }]}>
                Create or edit courses
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#FEF3C7' }]}
              onPress={() => navigation.navigate('Exams')}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#F59E0B' }]}>
                <Text style={styles.actionIcon}>[E]</Text>
              </View>
              <Text style={[styles.actionTitle, { color: '#92400E' }]}>
                Manage Exams
              </Text>
              <Text style={[styles.actionDesc, { color: '#D97706' }]}>
                Create and assign exams
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#EDE9FE' }]}
              onPress={() => navigation.navigate('Questions')}
            >
              <View style={[styles.actionIconBg, { backgroundColor: '#8B5CF6' }]}>
                <Text style={styles.actionIcon}>[Q]</Text>
              </View>
              <Text style={[styles.actionTitle, { color: '#5B21B6' }]}>
                Question Bank
              </Text>
              <Text style={[styles.actionDesc, { color: '#7C3AED' }]}>
                Manage your questions
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Recent Activity
          </Text>

          {recentActivity.length === 0 ? (
            <View style={[styles.emptyActivity, { backgroundColor: colors.card }]}>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No recent activity
              </Text>
            </View>
          ) : (
            recentActivity.map((activity) => (
              <View
                key={activity.id}
                style={[styles.activityItem, { backgroundColor: colors.card }]}
              >
                <View
                  style={[
                    styles.activityIcon,
                    { backgroundColor: getActivityColor(activity.type) + '20' },
                  ]}
                >
                  <Text style={[styles.activityIconText, { color: getActivityColor(activity.type) }]}>
                    {getActivityIcon(activity.type)}
                  </Text>
                </View>
                <View style={styles.activityContent}>
                  <Text style={[styles.activityTitle, { color: colors.text }]}>
                    {activity.title}
                  </Text>
                  <Text style={[styles.activityDesc, { color: colors.textSecondary }]}>
                    {activity.description}
                  </Text>
                </View>
                <Text style={[styles.activityTime, { color: colors.textMuted }]}>
                  {activity.time}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Tips Card */}
        <View style={[styles.tipsCard, { backgroundColor: colors.card }]}>
          <View style={styles.tipsHeader}>
            <Text style={[styles.tipsIcon, { color: colors.primary }]}>[i]</Text>
            <Text style={[styles.tipsTitle, { color: colors.text }]}>
              Quick Tips
            </Text>
          </View>
          <Text style={[styles.tipsText, { color: colors.textSecondary }]}>
            Use the OMR Scanner to quickly grade multiple choice answer sheets. Simply capture or upload an image of the filled answer sheet, and the system will automatically detect and record the responses.
          </Text>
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
    color: '#BFDBFE',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  roleContainer: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  roleLabel: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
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
    minWidth: '45%',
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
    fontSize: 12,
    marginTop: 4,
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
  emptyActivity: {
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityIconText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  activityDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  activityTime: {
    fontSize: 11,
  },
  tipsCard: {
    margin: 16,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  tipsIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  tipsText: {
    fontSize: 13,
    lineHeight: 20,
  },
});
