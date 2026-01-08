import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { examApi, WEB_APP_URL } from '../../services/api';

// Exam status types
type ExamStatus = 'upcoming' | 'active' | 'completed' | 'missed';

interface Exam {
  id: string;
  title: string;
  courseName: string;
  courseCode: string;
  scheduledDate: string;
  duration: number; // minutes
  location?: string;
  status: ExamStatus;
  score?: number;
  maxScore?: number;
  requiresSEB: boolean;
  instructions?: string;
}

// Helper function to determine exam status based on dates and completion
const getExamStatus = (exam: any): ExamStatus => {
  const now = new Date();
  const scheduledDate = new Date(exam.scheduledAt || exam.scheduledDate);
  const endDate = new Date(scheduledDate.getTime() + (exam.duration || 60) * 60000);

  if (exam.completed || exam.status === 'completed') return 'completed';
  if (exam.missed || exam.status === 'missed') return 'missed';
  if (now > endDate) return 'missed';
  if (now >= scheduledDate && now <= endDate) return 'active';
  return 'upcoming';
};

export default function StudentExamNotificationsScreen() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'upcoming' | 'completed'>('all');

  // Load exams from backend
  const loadExams = useCallback(async () => {
    try {
      // Fetch assigned exams from backend
      const response = await examApi.getStudentExams();
      const apiExams = response.exams || [];

      // Transform API response to match our Exam interface
      const transformedExams: Exam[] = apiExams.map((exam: any) => ({
        id: exam.id,
        title: exam.title,
        courseName: exam.course?.title || exam.courseName || 'Unknown Course',
        courseCode: exam.course?.code || exam.courseCode || '',
        scheduledDate: exam.scheduledAt || exam.scheduledDate,
        duration: exam.duration || 60,
        location: exam.location,
        status: getExamStatus(exam),
        score: exam.score,
        maxScore: exam.maxScore || 100,
        requiresSEB: exam.requireSEB || false,
        instructions: exam.instructions,
      }));

      setExams(transformedExams);
    } catch (error) {
      console.error('Failed to load exams:', error);
      // Fallback to empty array on error
      setExams([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);


  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadExams();
  }, [loadExams]);

  // Format date
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatTime = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Calculate remaining time
  const getTimeRemaining = (dateString: string): string => {
    const examDate = new Date(dateString);
    const now = new Date();
    const diff = examDate.getTime() - now.getTime();

    if (diff <= 0) return 'Passed';

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) return `${days} days ${hours} hours`;
    if (hours > 0) return `${hours} hours ${minutes} minutes`;
    return `${minutes} minutes`;
  };

  // Get status color
  const getStatusColor = (status: ExamStatus): string => {
    switch (status) {
      case 'upcoming':
        return '#3B82F6'; // blue
      case 'active':
        return '#10B981'; // green
      case 'completed':
        return '#6B7280'; // gray
      case 'missed':
        return '#EF4444'; // red
      default:
        return '#6B7280';
    }
  };

  // Get status text
  const getStatusText = (status: ExamStatus): string => {
    switch (status) {
      case 'upcoming':
        return 'Upcoming';
      case 'active':
        return 'In Progress';
      case 'completed':
        return 'Completed';
      case 'missed':
        return 'Missed';
      default:
        return status;
    }
  };

  // Filtered exams
  const filteredExams = exams.filter((exam) => {
    if (selectedFilter === 'all') return true;
    if (selectedFilter === 'upcoming') return exam.status === 'upcoming' || exam.status === 'active';
    if (selectedFilter === 'completed') return exam.status === 'completed' || exam.status === 'missed';
    return true;
  });

  // Redirect to web app for taking exams
  const handleOpenWebApp = () => {
    Linking.openURL(`${WEB_APP_URL}/my-exams`);
  };

  // Render exam card
  const renderExamCard = (exam: Exam) => (
    <View key={exam.id} style={styles.examCard}>
      {/* Header - Title and Status */}
      <View style={styles.cardHeader}>
        <View style={styles.courseInfo}>
          <Text style={styles.courseCode}>{exam.courseCode || ''}</Text>
          <Text style={styles.courseName}>{exam.courseName || 'Unknown Course'}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(exam.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(exam.status) }]}>
            {getStatusText(exam.status)}
          </Text>
        </View>
      </View>

      {/* Exam title */}
      <Text style={styles.examTitle}>{exam.title || 'Untitled Exam'}</Text>

      {/* Details */}
      <View style={styles.detailsContainer}>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>[CAL]</Text>
          <Text style={styles.detailText}>{exam.scheduledDate ? formatDate(exam.scheduledDate) : 'TBD'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>[TIME]</Text>
          <Text style={styles.detailText}>{exam.scheduledDate ? formatTime(exam.scheduledDate) : 'TBD'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>[DUR]</Text>
          <Text style={styles.detailText}>{exam.duration || 0} minutes</Text>
        </View>
        {exam.location ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailIcon}>[LOC]</Text>
            <Text style={styles.detailText}>{exam.location}</Text>
          </View>
        ) : null}
      </View>

      {/* SEB Warning */}
      {exam.requiresSEB && exam.status === 'upcoming' ? (
        <View style={styles.sebWarning}>
          <Text style={styles.sebWarningIcon}>[LOCK]</Text>
          <Text style={styles.sebWarningText}>
            Safe Exam Browser required
          </Text>
        </View>
      ) : null}

      {/* Completed exam score */}
      {exam.status === 'completed' && exam.score !== undefined ? (
        <View style={styles.scoreContainer}>
          <Text style={styles.scoreLabel}>Score:</Text>
          <Text style={styles.scoreValue}>
            {exam.score} / {exam.maxScore || 100}
          </Text>
          <Text style={styles.scorePercentage}>
            ({Math.round((exam.score / (exam.maxScore || 100)) * 100)}%)
          </Text>
        </View>
      ) : null}

      {/* Countdown for upcoming exams */}
      {exam.status === 'upcoming' && exam.scheduledDate ? (
        <View style={styles.countdownContainer}>
          <Text style={styles.countdownLabel}>Time remaining:</Text>
          <Text style={styles.countdownValue}>{getTimeRemaining(exam.scheduledDate)}</Text>
        </View>
      ) : null}

      {/* Instructions */}
      {exam.instructions && exam.status === 'upcoming' ? (
        <View style={styles.instructionsContainer}>
          <Text style={styles.instructionsTitle}>Instructions:</Text>
          <Text style={styles.instructionsText}>{exam.instructions}</Text>
        </View>
      ) : null}

      {/* CRITICAL: Web warning - NO EXAM BUTTON */}
      {(exam.status === 'upcoming' || exam.status === 'active') ? (
        <View style={styles.webWarningContainer}>
          <View style={styles.webWarningIcon}>
            <Text style={styles.webWarningIconText}>!</Text>
          </View>
          <View style={styles.webWarningContent}>
            <Text style={styles.webWarningTitle}>
              Use a computer to take this exam
            </Text>
            <Text style={styles.webWarningText}>
              For security reasons, exams can only be taken via web or desktop application.
              Please log in from your computer at the exam time.
            </Text>
            <TouchableOpacity style={styles.webLinkButton} onPress={handleOpenWebApp}>
              <Text style={styles.webLinkButtonText}>Open Web Application</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading exams...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Exams</Text>
        <Text style={styles.headerSubtitle}>View your assigned exams and results</Text>
      </View>

      {/* Filters */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, selectedFilter === 'all' && styles.filterButtonActive]}
          onPress={() => setSelectedFilter('all')}
        >
          <Text style={[styles.filterText, selectedFilter === 'all' && styles.filterTextActive]}>
            All ({exams.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedFilter === 'upcoming' && styles.filterButtonActive]}
          onPress={() => setSelectedFilter('upcoming')}
        >
          <Text style={[styles.filterText, selectedFilter === 'upcoming' && styles.filterTextActive]}>
            Upcoming ({exams.filter((e) => e.status === 'upcoming' || e.status === 'active').length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedFilter === 'completed' && styles.filterButtonActive]}
          onPress={() => setSelectedFilter('completed')}
        >
          <Text style={[styles.filterText, selectedFilter === 'completed' && styles.filterTextActive]}>
            Past ({exams.filter((e) => e.status === 'completed' || e.status === 'missed').length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Exam List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#3B82F6']} />
        }
        showsVerticalScrollIndicator={false}
      >
        {filteredExams.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>[DOC]</Text>
            <Text style={styles.emptyTitle}>No Exams Found</Text>
            <Text style={styles.emptyText}>
              {selectedFilter === 'upcoming'
                ? 'You have no upcoming exams.'
                : selectedFilter === 'completed'
                  ? 'You have no completed exams.'
                  : 'You have no assigned exams yet.'}
            </Text>
          </View>
        ) : (
          filteredExams.map(renderExamCard)
        )}

        {/* Info Note */}
        <View style={styles.infoNote}>
          <Text style={styles.infoNoteIcon}>[INFO]</Text>
          <View style={styles.infoNoteContent}>
            <Text style={styles.infoNoteTitle}>Important Information</Text>
            <Text style={styles.infoNoteText}>
              Exams cannot be taken via the mobile app. All exams must be taken through
              the web browser or desktop application using Safe Exam Browser (SEB) for
              security protocols.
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
    backgroundColor: '#F3F4F6',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    padding: 20,
    backgroundColor: '#3B82F6',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#BFDBFE',
    marginTop: 4,
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: '#3B82F6',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterTextActive: {
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  examCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  courseInfo: {
    flex: 1,
  },
  courseCode: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
    marginBottom: 2,
  },
  courseName: {
    fontSize: 14,
    color: '#6B7280',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  examTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  detailsContainer: {
    gap: 8,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailIcon: {
    fontSize: 12,
    color: '#6B7280',
    width: 60,
  },
  detailText: {
    fontSize: 14,
    color: '#374151',
  },
  sebWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  sebWarningIcon: {
    fontSize: 14,
    color: '#D97706',
  },
  sebWarningText: {
    fontSize: 13,
    color: '#92400E',
    fontWeight: '500',
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  scoreLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10B981',
  },
  scorePercentage: {
    fontSize: 14,
    color: '#6B7280',
  },
  countdownContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  countdownLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  countdownValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
  },
  instructionsContainer: {
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  instructionsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  instructionsText: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
  },
  // CRITICAL: Web warning styles
  webWarningContainer: {
    flexDirection: 'row',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  webWarningIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  webWarningIconText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  webWarningContent: {
    flex: 1,
  },
  webWarningTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#991B1B',
    marginBottom: 4,
  },
  webWarningText: {
    fontSize: 12,
    color: '#7F1D1D',
    lineHeight: 18,
    marginBottom: 12,
  },
  webLinkButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  webLinkButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    color: '#D1D5DB',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  infoNote: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    gap: 12,
  },
  infoNoteIcon: {
    fontSize: 20,
    color: '#3B82F6',
  },
  infoNoteContent: {
    flex: 1,
  },
  infoNoteTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E40AF',
    marginBottom: 4,
  },
  infoNoteText: {
    fontSize: 12,
    color: '#1E3A8A',
    lineHeight: 18,
  },
});
