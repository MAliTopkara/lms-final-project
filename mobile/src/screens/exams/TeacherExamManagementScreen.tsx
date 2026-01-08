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
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { examApi } from '../../services/api';

interface Exam {
  id: string;
  title: string;
  description?: string;
  courseId: string;
  courseName?: string;
  courseCode?: string;
  duration: number;
  scheduledDate: string;
  scheduledTime?: string;
  status: 'draft' | 'scheduled' | 'active' | 'completed';
  totalQuestions?: number;
  assignedStudents?: number;
  requiresSEB?: boolean;
}

export default function TeacherExamManagementScreen() {
  const navigation = useNavigation<any>();
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'scheduled' | 'completed'>('all');

  // Load exams
  const loadExams = useCallback(async () => {
    try {
      const response = await examApi.getAll();
      if (response && response.exams) {
        setExams(response.exams);
      }
    } catch (error) {
      console.error('Failed to load exams:', error);
      setExams([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Refresh data when screen is focused
  useFocusEffect(
    useCallback(() => {
      loadExams();
    }, [loadExams])
  );

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadExams();
  }, [loadExams]);

  // Delete exam
  const handleDeleteExam = (examId: string, examTitle: string) => {
    Alert.alert(
      'Delete Exam',
      `Are you sure you want to delete "${examTitle}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await examApi.delete(examId);
              Alert.alert('Success', 'Exam deleted successfully.');
              loadExams();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete exam.');
            }
          },
        },
      ]
    );
  };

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

  // Get status color
  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'draft':
        return '#6B7280';
      case 'scheduled':
        return '#3B82F6';
      case 'active':
        return '#10B981';
      case 'completed':
        return '#8B5CF6';
      default:
        return '#6B7280';
    }
  };

  // Get status text
  const getStatusText = (status: string): string => {
    switch (status) {
      case 'draft':
        return 'Draft';
      case 'scheduled':
        return 'Scheduled';
      case 'active':
        return 'Active';
      case 'completed':
        return 'Completed';
      default:
        return status;
    }
  };

  // Filtered exams
  const filteredExams = exams.filter((exam) => {
    if (selectedFilter === 'all') return true;
    if (selectedFilter === 'scheduled') return exam.status === 'scheduled' || exam.status === 'draft';
    if (selectedFilter === 'completed') return exam.status === 'completed';
    return true;
  });

  // Render exam card
  const renderExamCard = (exam: Exam) => (
    <View key={exam.id} style={styles.examCard}>
      {/* Header - Title and Status */}
      <View style={styles.cardHeader}>
        <View style={styles.examTitleContainer}>
          <Text style={styles.examIcon}>[DOC]</Text>
          <Text style={styles.examTitle}>{exam.title}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(exam.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(exam.status) }]}>
            {getStatusText(exam.status)}
          </Text>
        </View>
      </View>

      {/* Course info */}
      <View style={styles.courseInfo}>
        <Text style={styles.courseLabel}>Course:</Text>
        <Text style={styles.courseName}>
          {exam.courseCode ? `${exam.courseCode} - ` : ''}{exam.courseName || 'Not specified'}
        </Text>
      </View>

      {/* Details */}
      <View style={styles.detailsContainer}>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>[CAL]</Text>
          <Text style={styles.detailText}>{formatDate(exam.scheduledDate)}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>[TIME]</Text>
          <Text style={styles.detailText}>{formatTime(exam.scheduledDate)}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>[DUR]</Text>
          <Text style={styles.detailText}>{exam.duration} minutes</Text>
        </View>
        {exam.assignedStudents !== undefined && (
          <View style={styles.detailRow}>
            <Text style={styles.detailIcon}>[USER]</Text>
            <Text style={styles.detailText}>{exam.assignedStudents} students assigned</Text>
          </View>
        )}
      </View>

      {/* SEB Info */}
      {exam.requiresSEB && (
        <View style={styles.sebInfo}>
          <Text style={styles.sebIcon}>[LOCK]</Text>
          <Text style={styles.sebText}>Safe Exam Browser required</Text>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, styles.editButton]}
          onPress={() => navigation.navigate('EditExam', { examId: exam.id })}
        >
          <Text style={styles.actionButtonText}>Edit</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.assignButton]}
          onPress={() => navigation.navigate('AssignExam', { examId: exam.id, examTitle: exam.title })}
        >
          <Text style={styles.actionButtonText}>Assign</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.resultsButton]}
          onPress={() => navigation.navigate('ExamResults', { examId: exam.id, examTitle: exam.title })}
        >
          <Text style={styles.actionButtonText}>Results</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDeleteExam(exam.id, exam.title)}
        >
          <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete</Text>
        </TouchableOpacity>
      </View>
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
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>My Exams</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('CreateExam')}
          >
            <Text style={styles.addButtonText}>+ New Exam</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtitle}>Create, edit and manage your exams</Text>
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
          style={[styles.filterButton, selectedFilter === 'scheduled' && styles.filterButtonActive]}
          onPress={() => setSelectedFilter('scheduled')}
        >
          <Text style={[styles.filterText, selectedFilter === 'scheduled' && styles.filterTextActive]}>
            Scheduled ({exams.filter((e) => e.status === 'scheduled' || e.status === 'draft').length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedFilter === 'completed' && styles.filterButtonActive]}
          onPress={() => setSelectedFilter('completed')}
        >
          <Text style={[styles.filterText, selectedFilter === 'completed' && styles.filterTextActive]}>
            Completed ({exams.filter((e) => e.status === 'completed').length})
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
              {selectedFilter === 'scheduled'
                ? 'You have no scheduled exams.'
                : selectedFilter === 'completed'
                  ? 'You have no completed exams.'
                  : 'You have not created any exams yet.'}
            </Text>
            <TouchableOpacity
              style={styles.emptyAddButton}
              onPress={() => navigation.navigate('CreateExam')}
            >
              <Text style={styles.emptyAddButtonText}>Create Your First Exam</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredExams.map(renderExamCard)
        )}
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
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#3B82F6',
    fontWeight: '600',
    fontSize: 14,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#BFDBFE',
    marginTop: 8,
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
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: '#3B82F6',
  },
  filterText: {
    fontSize: 11,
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
  examTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  examIcon: {
    fontSize: 16,
    color: '#3B82F6',
  },
  examTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    flex: 1,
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
  courseInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 4,
  },
  courseLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  courseName: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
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
    width: 70,
  },
  detailText: {
    fontSize: 14,
    color: '#374151',
  },
  sebInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  sebIcon: {
    fontSize: 12,
    color: '#D97706',
  },
  sebText: {
    fontSize: 13,
    color: '#92400E',
    fontWeight: '500',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    minWidth: '22%',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  editButton: {
    backgroundColor: '#3B82F6',
  },
  assignButton: {
    backgroundColor: '#10B981',
  },
  resultsButton: {
    backgroundColor: '#8B5CF6',
  },
  deleteButton: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  deleteButtonText: {
    color: '#EF4444',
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
    marginBottom: 20,
  },
  emptyAddButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyAddButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
});
