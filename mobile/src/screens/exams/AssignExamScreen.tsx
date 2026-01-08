import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { teacherExamApi } from '../../services/api';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  username?: string;
  isAssigned?: boolean;
}

type RouteParams = {
  AssignExam: {
    examId: string;
    examTitle: string;
  };
};

export default function AssignExamScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<RouteParams, 'AssignExam'>>();
  const { examId, examTitle } = route.params;

  // State
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [initialAssignments, setInitialAssignments] = useState<Set<string>>(new Set());

  // Load students
  const loadStudents = useCallback(async () => {
    try {
      const response = await teacherExamApi.getExamStudents(examId);

      if (response) {
        // All students and assigned ones
        const allStudents = response.allStudents || [];
        const assignedIds = new Set((response.assignedStudents || []).map((s: Student) => s.id));

        setStudents(allStudents);
        setSelectedStudents(assignedIds);
        setInitialAssignments(assignedIds);
      }
    } catch (error) {
      console.error('Failed to load students:', error);
      Alert.alert('Error', 'Failed to load student list.');
    } finally {
      setIsLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Toggle student selection
  const toggleStudent = (studentId: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentId)) {
      newSelected.delete(studentId);
    } else {
      newSelected.add(studentId);
    }
    setSelectedStudents(newSelected);
  };

  // Select/deselect all
  const toggleSelectAll = () => {
    const filteredStudents = getFilteredStudents();
    const allSelected = filteredStudents.every((s) => selectedStudents.has(s.id));

    const newSelected = new Set(selectedStudents);
    if (allSelected) {
      filteredStudents.forEach((s) => newSelected.delete(s.id));
    } else {
      filteredStudents.forEach((s) => newSelected.add(s.id));
    }
    setSelectedStudents(newSelected);
  };

  // Filtered students
  const getFilteredStudents = (): Student[] => {
    if (!searchQuery.trim()) return students;

    const query = searchQuery.toLowerCase();
    return students.filter(
      (student) =>
        student.firstName.toLowerCase().includes(query) ||
        student.lastName.toLowerCase().includes(query) ||
        student.email.toLowerCase().includes(query) ||
        (student.username && student.username.toLowerCase().includes(query))
    );
  };

  // Save assignments
  const handleSave = async () => {
    setIsSaving(true);

    try {
      const studentIds = Array.from(selectedStudents);
      await teacherExamApi.assignExam(examId, studentIds);

      Alert.alert('Success', `${studentIds.length} students assigned to the exam.`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      console.error('Failed to assign:', error);
      Alert.alert('Error', error.message || 'Failed to assign students to exam.');
    } finally {
      setIsSaving(false);
    }
  };

  // Check for changes
  const hasChanges = (): boolean => {
    if (selectedStudents.size !== initialAssignments.size) return true;
    for (const id of selectedStudents) {
      if (!initialAssignments.has(id)) return true;
    }
    return false;
  };

  const filteredStudents = getFilteredStudents();
  const allSelected = filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudents.has(s.id));

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading students...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Assign Students</Text>
        <Text style={styles.headerSubtitle} numberOfLines={1}>
          {examTitle}
        </Text>
      </View>

      {/* Search and Stats */}
      <View style={styles.searchSection}>
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>[SEARCH]</Text>
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search students (name, email)..."
            placeholderTextColor="#9CA3AF"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={styles.clearIcon}>[X]</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{students.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, styles.statNumberActive]}>{selectedStudents.size}</Text>
            <Text style={styles.statLabel}>Selected</Text>
          </View>
        </View>
      </View>

      {/* Select All */}
      <TouchableOpacity style={styles.selectAllContainer} onPress={toggleSelectAll}>
        <View style={[styles.checkbox, allSelected && styles.checkboxSelected]}>
          {allSelected && <Text style={styles.checkmark}>V</Text>}
        </View>
        <Text style={styles.selectAllText}>
          {allSelected ? 'Deselect All' : 'Select All'} ({filteredStudents.length})
        </Text>
      </TouchableOpacity>

      {/* Student List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {filteredStudents.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>[USER]</Text>
            <Text style={styles.emptyTitle}>No Students Found</Text>
            <Text style={styles.emptyText}>
              {searchQuery
                ? 'No students match your search criteria.'
                : 'No students enrolled in this course.'}
            </Text>
          </View>
        ) : (
          filteredStudents.map((student) => (
            <TouchableOpacity
              key={student.id}
              style={[
                styles.studentCard,
                selectedStudents.has(student.id) && styles.studentCardSelected,
              ]}
              onPress={() => toggleStudent(student.id)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, selectedStudents.has(student.id) && styles.checkboxSelected]}>
                {selectedStudents.has(student.id) && <Text style={styles.checkmark}>V</Text>}
              </View>

              <View style={styles.studentInfo}>
                <Text style={styles.studentName}>
                  {student.firstName} {student.lastName}
                </Text>
                <Text style={styles.studentEmail}>{student.email}</Text>
                {student.username && (
                  <Text style={styles.studentUsername}>@{student.username}</Text>
                )}
              </View>

              {initialAssignments.has(student.id) && (
                <View style={styles.assignedBadge}>
                  <Text style={styles.assignedBadgeText}>Assigned</Text>
                </View>
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Bottom Buttons */}
      <View style={styles.bottomContainer}>
        <View style={styles.selectionInfo}>
          <Text style={styles.selectionInfoText}>
            {selectedStudents.size} students selected
          </Text>
          {hasChanges() && (
            <Text style={styles.changesText}>Unsaved changes</Text>
          )}
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => navigation.goBack()}
            disabled={isSaving}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.saveButton,
              (!hasChanges() || isSaving) && styles.saveButtonDisabled,
            ]}
            onPress={handleSave}
            disabled={!hasChanges() || isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.saveButtonText}>Save Assignment</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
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
  searchSection: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchIcon: {
    fontSize: 12,
    color: '#6B7280',
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1F2937',
  },
  clearIcon: {
    fontSize: 12,
    color: '#6B7280',
    padding: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E5E7EB',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#374151',
  },
  statNumberActive: {
    color: '#3B82F6',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  selectAllContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  checkboxSelected: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  checkmark: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  selectAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 120,
  },
  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  studentCardSelected: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  studentInfo: {
    flex: 1,
    marginLeft: 4,
  },
  studentName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  studentEmail: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  studentUsername: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  assignedBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  assignedBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#059669',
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
  bottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    padding: 16,
    paddingBottom: 24,
  },
  selectionInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  selectionInfoText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  changesText: {
    fontSize: 12,
    color: '#F59E0B',
    fontStyle: 'italic',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  saveButton: {
    flex: 2,
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#A7F3D0',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
