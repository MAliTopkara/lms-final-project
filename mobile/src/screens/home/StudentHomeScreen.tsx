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
import { useLanguage } from '../../contexts/LanguageContext';
import { enrollmentApi, courseApi, examApi } from '../../services/api';

interface CourseProgress {
  id: string;
  title: string;
  progress: number;
  lastAccessed?: string;
}

interface DashboardStats {
  enrolledCourses: number;
  completedCourses: number;
  upcomingExams: number;
  averageProgress: number;
}

export default function StudentHomeScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({
    enrolledCourses: 0,
    completedCourses: 0,
    upcomingExams: 0,
    averageProgress: 0,
  });
  const [recentCourses, setRecentCourses] = useState<CourseProgress[]>([]);

  const loadDashboardData = useCallback(async () => {
    try {
      // Fetch enrollments
      const enrollmentsResponse = await enrollmentApi.getMyEnrollments();
      const enrollments = enrollmentsResponse.enrollments || [];

      // Fetch upcoming exams count
      let upcomingExamsCount = 0;
      try {
        const examsResponse = await examApi.getStudentExams();
        const exams = examsResponse.exams || [];
        const now = new Date();
        upcomingExamsCount = exams.filter((exam: any) => {
          const scheduledDate = new Date(exam.scheduledAt || exam.scheduledDate);
          return scheduledDate > now && !exam.completed;
        }).length;
      } catch (e) {
        // Exams API might fail, use 0
      }

      // Calculate stats
      const completedCount = enrollments.filter((e: any) => e.progress === 100).length;
      const totalProgress = enrollments.reduce((sum: number, e: any) => sum + (e.progress || 0), 0);
      const avgProgress = enrollments.length > 0 ? Math.round(totalProgress / enrollments.length) : 0;

      setStats({
        enrolledCourses: enrollments.length,
        completedCourses: completedCount,
        upcomingExams: upcomingExamsCount,
        averageProgress: avgProgress,
      });

      // Get recent courses (last 3)
      const recent = enrollments
        .slice(0, 3)
        .map((e: any) => ({
          id: e.courseId || e.course?.id,
          title: e.course?.title || 'Unnamed Course',
          progress: e.progress || 0,
          lastAccessed: e.lastAccessedAt,
        }));

      setRecentCourses(recent);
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
    if (hour < 12) return t('home.goodMorning');
    if (hour < 18) return t('home.goodAfternoon');
    return t('home.goodEvening');
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Not accessed yet';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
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
              {user?.firstName || user?.username || 'Student'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {t('home.continueLearning')}
            </Text>
          </View>
          <View style={styles.avatarContainer}>
            <View style={[styles.avatar, { backgroundColor: colors.primaryLight }]}>
              <Text style={styles.avatarText}>
                {(user?.firstName?.[0] || user?.username?.[0] || 'S').toUpperCase()}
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
              {stats.enrolledCourses}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {t('courses.enrolled')}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#D1FAE5' }]}>
              <Text style={[styles.statIcon, { color: '#10B981' }]}>V</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.completedCourses}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {t('home.completed')}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.statIcon, { color: '#F59E0B' }]}>E</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.upcomingExams}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {t('tabs.exams')}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#EDE9FE' }]}>
              <Text style={[styles.statIcon, { color: '#8B5CF6' }]}>%</Text>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.averageProgress}%
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {t('courses.progress')}
            </Text>
          </View>
        </View>

        {/* Recent Courses Section */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('home.recentCourses')}
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Courses')}>
              <Text style={[styles.viewAllText, { color: colors.primary }]}>
                {t('common.seeAll')}
              </Text>
            </TouchableOpacity>
          </View>

          {recentCourses.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.emptyIcon, { color: colors.textMuted }]}>
                [BOOK]
              </Text>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t('home.noCourses')}
              </Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t('home.enrollCourses')}
              </Text>
              <TouchableOpacity
                style={[styles.exploreButton, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('Courses')}
              >
                <Text style={styles.exploreButtonText}>{t('home.exploreCourses')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            recentCourses.map((course) => (
              <TouchableOpacity
                key={course.id}
                style={[styles.courseCard, { backgroundColor: colors.card }]}
                onPress={() => navigation.navigate('Courses', {
                  screen: 'CourseDetail',
                  params: { courseId: course.id },
                })}
              >
                <View style={[styles.courseIcon, { backgroundColor: colors.primary + '20' }]}>
                  <Text style={[styles.courseIconText, { color: colors.primary }]}>
                    {(course.title || 'C')[0].toUpperCase()}
                  </Text>
                </View>
                <View style={styles.courseInfo}>
                  <Text style={[styles.courseTitle, { color: colors.text }]} numberOfLines={1}>
                    {course.title}
                  </Text>
                  <Text style={[styles.courseDate, { color: colors.textMuted }]}>
                    Last accessed: {formatDate(course.lastAccessed)}
                  </Text>
                  <View style={styles.progressContainer}>
                    <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            backgroundColor: course.progress === 100 ? colors.success : colors.primary,
                            width: `${course.progress || 0}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                      {course.progress || 0}%
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('home.quickActions')}
          </Text>

          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#DBEAFE' }]}
              onPress={() => navigation.navigate('Courses')}
            >
              <Text style={[styles.actionIcon, { color: '#3B82F6' }]}>[BOOK]</Text>
              <Text style={[styles.actionText, { color: '#1E40AF' }]}>Browse Courses</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#FEF3C7' }]}
              onPress={() => navigation.navigate('Exams')}
            >
              <Text style={[styles.actionIcon, { color: '#F59E0B' }]}>[EXAM]</Text>
              <Text style={[styles.actionText, { color: '#92400E' }]}>{t('home.myExams')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#D1FAE5' }]}
              onPress={() => navigation.navigate('Profile')}
            >
              <Text style={[styles.actionIcon, { color: '#10B981' }]}>[USER]</Text>
              <Text style={[styles.actionText, { color: '#065F46' }]}>My Profile</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Exam Notice */}
        <View style={[styles.noticeContainer, { backgroundColor: colors.card }]}>
          <View style={[styles.noticeIcon, { backgroundColor: '#FEE2E2' }]}>
            <Text style={styles.noticeIconText}>!</Text>
          </View>
          <View style={styles.noticeContent}>
            <Text style={[styles.noticeTitle, { color: colors.text }]}>
              Exam Information
            </Text>
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              Exams can only be taken via web browser or desktop app with Safe Exam Browser for security reasons.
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
    color: '#BFDBFE',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#BFDBFE',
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  emptyCard: {
    padding: 32,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  exploreButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  exploreButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  courseCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  courseIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  courseIconText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  courseInfo: {
    flex: 1,
  },
  courseTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  courseDate: {
    fontSize: 12,
    marginBottom: 8,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    width: 35,
    textAlign: 'right',
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  actionCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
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
