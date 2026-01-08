import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { enrollmentApi, gradebookApi } from '../../services/api';

interface EnrolledCourse {
  id: string;
  courseId: string;
  title: string;
  instructor?: string;
  progress: number;
}

interface GradeItem {
  columnId: string;
  name: string;
  weight: number;
  maxScore: number;
  score: number | null;
  percentage: number | null;
}

interface CourseGrades {
  course: {
    id: string;
    title: string;
    instructor: string | null;
  };
  grades: GradeItem[];
  summary: {
    totalWeight: number;
    weightedAverage: number | null;
  };
}

export default function MyGradesScreen() {
  const { colors } = useTheme();
  const { t } = useLanguage();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<EnrolledCourse | null>(null);
  const [courseGrades, setCourseGrades] = useState<CourseGrades | null>(null);
  const [isLoadingGrades, setIsLoadingGrades] = useState(false);
  const [gradeModalVisible, setGradeModalVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEnrolledCourses = useCallback(async () => {
    try {
      setError(null);
      const response = await enrollmentApi.getMyEnrollments();
      const enrollments = response.enrollments || [];

      const courses: EnrolledCourse[] = enrollments.map((e: any) => ({
        id: e.id,
        courseId: e.courseId || e.course?.id,
        title: e.course?.title || 'Unnamed Course',
        instructor: e.course?.instructor
          ? `${e.course.instructor.firstName || ''} ${e.course.instructor.lastName || ''}`.trim()
          : null,
        progress: e.progress || 0,
      }));

      setEnrolledCourses(courses);
    } catch (err: any) {
      console.error('Error loading enrolled courses:', err);
      setError(err.message || 'Failed to load courses');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadEnrolledCourses();
  }, [loadEnrolledCourses]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadEnrolledCourses();
  }, [loadEnrolledCourses]);

  const loadCourseGrades = async (course: EnrolledCourse) => {
    setSelectedCourse(course);
    setIsLoadingGrades(true);
    setGradeModalVisible(true);
    setCourseGrades(null);

    try {
      const response = await gradebookApi.getStudentGrades(course.courseId);
      setCourseGrades(response);
    } catch (err: any) {
      console.error('Error loading grades:', err);
      setCourseGrades(null);
    } finally {
      setIsLoadingGrades(false);
    }
  };

  const closeGradeModal = () => {
    setGradeModalVisible(false);
    setSelectedCourse(null);
    setCourseGrades(null);
  };

  const getGradeColor = (percentage: number | null): string => {
    if (percentage === null) return colors.textMuted;
    if (percentage >= 90) return colors.success;
    if (percentage >= 70) return '#22C55E';
    if (percentage >= 50) return colors.warning;
    return colors.error;
  };

  const getGradeLetter = (percentage: number | null): string => {
    if (percentage === null) return '-';
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    return 'F';
  };

  const formatScore = (score: number | null, maxScore: number): string => {
    if (score === null) return '-';
    return `${score}/${maxScore}`;
  };

  const formatPercentage = (percentage: number | null): string => {
    if (percentage === null) return '-';
    return `${Math.round(percentage)}%`;
  };

  // Loading state
  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            {t('common.loading')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <Text style={styles.headerTitle}>{t('grades.myGrades')}</Text>
        <Text style={styles.headerSubtitle}>{t('grades.viewProgress')}</Text>
      </View>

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
        {/* Error State */}
        {error && (
          <View style={[styles.errorCard, { backgroundColor: colors.error + '20' }]}>
            <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: colors.error }]}
              onPress={onRefresh}
            >
              <Text style={styles.retryButtonText}>{t('common.retry')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Empty State */}
        {!error && enrolledCourses.length === 0 && (
          <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
            <View style={[styles.emptyIconContainer, { backgroundColor: colors.primary + '20' }]}>
              <Text style={[styles.emptyIcon, { color: colors.primary }]}>G</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t('grades.noEnrollments')}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {t('grades.enrollToSeeGrades')}
            </Text>
          </View>
        )}

        {/* Course List */}
        {enrolledCourses.map((course) => (
          <TouchableOpacity
            key={course.id}
            style={[styles.courseCard, { backgroundColor: colors.card }]}
            onPress={() => loadCourseGrades(course)}
            activeOpacity={0.7}
          >
            <View style={styles.courseCardContent}>
              <View style={[styles.courseIcon, { backgroundColor: colors.primary + '20' }]}>
                <Text style={[styles.courseIconText, { color: colors.primary }]}>
                  {(course.title || 'C')[0].toUpperCase()}
                </Text>
              </View>
              <View style={styles.courseInfo}>
                <Text style={[styles.courseTitle, { color: colors.text }]} numberOfLines={2}>
                  {course.title}
                </Text>
                {course.instructor && (
                  <Text style={[styles.courseInstructor, { color: colors.textSecondary }]}>
                    {course.instructor}
                  </Text>
                )}
                <View style={styles.progressRow}>
                  <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: course.progress === 100 ? colors.success : colors.primary,
                          width: `${course.progress}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                    {`${course.progress}%`}
                  </Text>
                </View>
              </View>
              <View style={styles.chevronContainer}>
                <Text style={[styles.chevron, { color: colors.textMuted }]}>{'>'}</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Grade Detail Modal */}
      <Modal
        visible={gradeModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeGradeModal}
      >
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          {/* Modal Header */}
          <View style={[styles.modalHeader, { backgroundColor: colors.primary }]}>
            <TouchableOpacity onPress={closeGradeModal} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>{t('common.close')}</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {selectedCourse?.title || t('grades.gradeDetails')}
            </Text>
            <View style={styles.closeButton} />
          </View>

          {/* Loading Grades */}
          {isLoadingGrades && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                {t('grades.loadingGrades')}
              </Text>
            </View>
          )}

          {/* Grade Content */}
          {!isLoadingGrades && courseGrades && (
            <ScrollView
              style={styles.modalScrollView}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Summary Card */}
              <View style={[styles.summaryCard, { backgroundColor: colors.card }]}>
                <Text style={[styles.summaryTitle, { color: colors.text }]}>
                  {t('grades.overallGrade')}
                </Text>
                <View style={styles.summaryContent}>
                  <View style={styles.summaryMain}>
                    <Text
                      style={[
                        styles.summaryGrade,
                        { color: getGradeColor(courseGrades.summary.weightedAverage) },
                      ]}
                    >
                      {getGradeLetter(courseGrades.summary.weightedAverage)}
                    </Text>
                    <Text
                      style={[
                        styles.summaryPercentage,
                        { color: getGradeColor(courseGrades.summary.weightedAverage) },
                      ]}
                    >
                      {courseGrades.summary.weightedAverage !== null
                        ? `${Math.round(courseGrades.summary.weightedAverage)}%`
                        : '-'}
                    </Text>
                  </View>
                  {courseGrades.course.instructor && (
                    <Text style={[styles.instructorText, { color: colors.textSecondary }]}>
                      {`${t('courses.instructor')}: ${courseGrades.course.instructor}`}
                    </Text>
                  )}
                </View>
              </View>

              {/* Grade Items */}
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {t('grades.gradeBreakdown')}
              </Text>

              {courseGrades.grades.length === 0 ? (
                <View style={[styles.noGradesCard, { backgroundColor: colors.card }]}>
                  <Text style={[styles.noGradesText, { color: colors.textSecondary }]}>
                    {t('grades.noGradesYet')}
                  </Text>
                </View>
              ) : (
                courseGrades.grades.map((grade) => (
                  <View
                    key={grade.columnId}
                    style={[styles.gradeItem, { backgroundColor: colors.card }]}
                  >
                    <View style={styles.gradeItemHeader}>
                      <Text style={[styles.gradeItemName, { color: colors.text }]}>
                        {grade.name}
                      </Text>
                      <View style={[styles.weightBadge, { backgroundColor: colors.primary + '20' }]}>
                        <Text style={[styles.weightText, { color: colors.primary }]}>
                          {`${grade.weight}%`}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.gradeItemContent}>
                      <View style={styles.scoreSection}>
                        <Text style={[styles.scoreLabel, { color: colors.textSecondary }]}>
                          {t('grades.score')}
                        </Text>
                        <Text style={[styles.scoreValue, { color: colors.text }]}>
                          {formatScore(grade.score, grade.maxScore)}
                        </Text>
                      </View>
                      <View style={styles.percentageSection}>
                        <Text style={[styles.scoreLabel, { color: colors.textSecondary }]}>
                          {t('grades.percentage')}
                        </Text>
                        <Text
                          style={[
                            styles.percentageValue,
                            { color: getGradeColor(grade.percentage) },
                          ]}
                        >
                          {formatPercentage(grade.percentage)}
                        </Text>
                      </View>
                      <View style={styles.letterSection}>
                        <Text style={[styles.scoreLabel, { color: colors.textSecondary }]}>
                          {t('grades.grade')}
                        </Text>
                        <Text
                          style={[
                            styles.letterValue,
                            { color: getGradeColor(grade.percentage) },
                          ]}
                        >
                          {getGradeLetter(grade.percentage)}
                        </Text>
                      </View>
                    </View>
                    {/* Progress bar for this grade */}
                    <View style={[styles.gradeProgressBar, { backgroundColor: colors.border }]}>
                      <View
                        style={[
                          styles.gradeProgressFill,
                          {
                            backgroundColor: getGradeColor(grade.percentage),
                            width: `${grade.percentage || 0}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))
              )}

              {/* Info Note */}
              <View style={[styles.infoNote, { backgroundColor: colors.info + '15' }]}>
                <Text style={[styles.infoIcon, { color: colors.info }]}>i</Text>
                <Text style={[styles.infoText, { color: colors.info }]}>
                  {t('grades.gradesUpdatedByInstructor')}
                </Text>
              </View>
            </ScrollView>
          )}

          {/* No Grades Available */}
          {!isLoadingGrades && !courseGrades && (
            <View style={styles.loadingContainer}>
              <View style={[styles.emptyIconContainer, { backgroundColor: colors.textMuted + '20' }]}>
                <Text style={[styles.emptyIcon, { color: colors.textMuted }]}>!</Text>
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t('grades.unableToLoad')}
              </Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t('grades.tryAgainLater')}
              </Text>
            </View>
          )}
        </SafeAreaView>
      </Modal>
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
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#BFDBFE',
    marginTop: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  errorCard: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  errorText: {
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyCard: {
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyIcon: {
    fontSize: 36,
    fontWeight: 'bold',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  courseCard: {
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  courseCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  courseIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  courseIconText: {
    fontSize: 24,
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
  courseInstructor: {
    fontSize: 13,
    marginBottom: 8,
  },
  progressRow: {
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
  chevronContainer: {
    paddingLeft: 8,
  },
  chevron: {
    fontSize: 20,
    fontWeight: '300',
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  closeButton: {
    width: 60,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    textAlign: 'center',
  },
  modalScrollView: {
    flex: 1,
  },
  modalScrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  summaryCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryContent: {
    alignItems: 'center',
  },
  summaryMain: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  summaryGrade: {
    fontSize: 64,
    fontWeight: 'bold',
    marginRight: 12,
  },
  summaryPercentage: {
    fontSize: 28,
    fontWeight: '600',
  },
  instructorText: {
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: 8,
  },
  noGradesCard: {
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  noGradesText: {
    fontSize: 14,
    textAlign: 'center',
  },
  gradeItem: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  gradeItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  gradeItemName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  weightBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  weightText: {
    fontSize: 12,
    fontWeight: '600',
  },
  gradeItemContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  scoreSection: {
    alignItems: 'center',
    flex: 1,
  },
  percentageSection: {
    alignItems: 'center',
    flex: 1,
  },
  letterSection: {
    alignItems: 'center',
    flex: 1,
  },
  scoreLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: '600',
  },
  percentageValue: {
    fontSize: 18,
    fontWeight: '600',
  },
  letterValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  gradeProgressBar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  gradeProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 10,
    marginTop: 16,
  },
  infoIcon: {
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    textAlign: 'center',
    lineHeight: 24,
    borderWidth: 2,
    borderColor: 'currentColor',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
});
