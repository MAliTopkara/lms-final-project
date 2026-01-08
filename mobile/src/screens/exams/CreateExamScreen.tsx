import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { examApi, courseApi } from '../../services/api';

interface Course {
  id: string;
  title: string;
  code?: string;
}

export default function CreateExamScreen() {
  const navigation = useNavigation<any>();

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [duration, setDuration] = useState('60');
  const [scheduledDate, setScheduledDate] = useState(new Date());
  const [requiresSEB, setRequiresSEB] = useState(true);
  const [passingScore, setPassingScore] = useState('50');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [showResults, setShowResults] = useState(true);
  const [isPublished, setIsPublished] = useState(true); // Publish immediately

  // Selected questions
  const [selectedQuestions, setSelectedQuestions] = useState<any[]>([]);

  // UI state
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showCourseSelector, setShowCourseSelector] = useState(false);

  // Load courses
  useEffect(() => {
    const loadCourses = async () => {
      try {
        const response = await courseApi.getAll();
        if (response && response.courses) {
          setCourses(response.courses);
        }
      } catch (error) {
        console.error('Failed to load courses:', error);
        Alert.alert('Error', 'Failed to load courses.');
      } finally {
        setIsLoadingCourses(false);
      }
    };

    loadCourses();
  }, []);

  // Validate form
  const validateForm = (): boolean => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter an exam title.');
      return false;
    }
    if (!selectedCourseId) {
      Alert.alert('Error', 'Please select a course.');
      return false;
    }
    if (!duration || parseInt(duration) < 1) {
      Alert.alert('Error', 'Please enter a valid duration (at least 1 minute).');
      return false;
    }
    if (scheduledDate < new Date()) {
      Alert.alert('Error', 'Exam date cannot be in the past.');
      return false;
    }
    if (selectedQuestions.length === 0) {
      Alert.alert('Error', 'Please select at least one question.');
      return false;
    }
    return true;
  };

  // Create exam
  const handleCreateExam = async () => {
    if (!validateForm()) return;

    setIsLoading(true);

    try {
      const examData = {
        title: title.trim(),
        description: description.trim(),
        courseId: selectedCourseId,
        duration: parseInt(duration),
        startTime: scheduledDate.toISOString(),
        requireSEB: requiresSEB,
        passingScore: parseInt(passingScore),
        maxAttempts: parseInt(maxAttempts),
        shuffleQuestions,
        showResults,
        isPublished,
        questionIds: selectedQuestions.map(q => q.id),
      };

      await examApi.create(examData);
      Alert.alert('Success', 'Exam created successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      console.error('Failed to create exam:', error);
      Alert.alert('Error', error.message || 'Failed to create exam.');
    } finally {
      setIsLoading(false);
    }
  };

  // Date change handler
  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      const newDate = new Date(scheduledDate);
      newDate.setFullYear(selectedDate.getFullYear());
      newDate.setMonth(selectedDate.getMonth());
      newDate.setDate(selectedDate.getDate());
      setScheduledDate(newDate);
    }
  };

  // Time change handler
  const onTimeChange = (event: any, selectedTime?: Date) => {
    setShowTimePicker(Platform.OS === 'ios');
    if (selectedTime) {
      const newDate = new Date(scheduledDate);
      newDate.setHours(selectedTime.getHours());
      newDate.setMinutes(selectedTime.getMinutes());
      setScheduledDate(newDate);
    }
  };

  // Selected course
  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  // Format date
  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoadingCourses) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading courses...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Create New Exam</Text>
        <Text style={styles.headerSubtitle}>Enter exam details</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Exam Title */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Exam Title *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Example: Midterm Exam"
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* Course Selection */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Course *</Text>
          <TouchableOpacity
            style={styles.selectorButton}
            onPress={() => setShowCourseSelector(!showCourseSelector)}
          >
            <Text style={selectedCourse ? styles.selectorText : styles.selectorPlaceholder}>
              {selectedCourse ? `${selectedCourse.code ? selectedCourse.code + ' - ' : ''}${selectedCourse.title}` : 'Select Course'}
            </Text>
            <Text style={styles.selectorArrow}>{showCourseSelector ? 'v' : '>'}</Text>
          </TouchableOpacity>

          {showCourseSelector && (
            <View style={styles.courseList}>
              {courses.length === 0 ? (
                <Text style={styles.noCourseText}>No courses available.</Text>
              ) : (
                courses.map((course) => (
                  <TouchableOpacity
                    key={course.id}
                    style={[
                      styles.courseItem,
                      selectedCourseId === course.id && styles.courseItemSelected,
                    ]}
                    onPress={() => {
                      setSelectedCourseId(course.id);
                      setShowCourseSelector(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.courseItemText,
                        selectedCourseId === course.id && styles.courseItemTextSelected,
                      ]}
                    >
                      {course.code ? `${course.code} - ` : ''}{course.title}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>

        {/* Description */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Description (Optional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Add a description about the exam..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>

        {/* Question Selection */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Questions *</Text>
          <TouchableOpacity
            style={styles.selectorButton}
            onPress={() => {
              navigation.navigate('QuestionSelection', {
                onSelect: (questions: any[]) => setSelectedQuestions(questions),
                initialSelected: selectedQuestions.map(q => q.id),
              });
            }}
          >
            <Text style={selectedQuestions.length > 0 ? styles.selectorText : styles.selectorPlaceholder}>
              {selectedQuestions.length > 0
                ? `${selectedQuestions.length} questions selected (${selectedQuestions.reduce((sum, q) => sum + (q.points || 1), 0)} pts)`
                : 'Select Questions'}
            </Text>
            <Text style={styles.selectorArrow}>{'>'}</Text>
          </TouchableOpacity>
          {selectedQuestions.length > 0 && (
            <View style={styles.selectedQuestionsPreview}>
              {selectedQuestions.slice(0, 3).map((q, index) => (
                <Text key={q.id} style={styles.questionPreviewText} numberOfLines={1}>
                  {index + 1}. {q.questionText}
                </Text>
              ))}
              {selectedQuestions.length > 3 && (
                <Text style={styles.moreQuestionsText}>
                  +{selectedQuestions.length - 3} more questions
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Duration */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Duration (minutes) *</Text>
          <TextInput
            style={styles.input}
            value={duration}
            onChangeText={setDuration}
            placeholder="60"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
          />
        </View>

        {/* Date */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Date *</Text>
          <TouchableOpacity
            style={styles.selectorButton}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.selectorText}>{formatDate(scheduledDate)}</Text>
            <Text style={styles.selectorIcon}>[CAL]</Text>
          </TouchableOpacity>
        </View>

        {/* Time */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Time *</Text>
          <TouchableOpacity
            style={styles.selectorButton}
            onPress={() => setShowTimePicker(true)}
          >
            <Text style={styles.selectorText}>{formatTime(scheduledDate)}</Text>
            <Text style={styles.selectorIcon}>[TIME]</Text>
          </TouchableOpacity>
        </View>

        {/* Passing Score */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Passing Score (%)</Text>
          <TextInput
            style={styles.input}
            value={passingScore}
            onChangeText={setPassingScore}
            placeholder="50"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
          />
        </View>

        {/* Max Attempts */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Maximum Attempts</Text>
          <TextInput
            style={styles.input}
            value={maxAttempts}
            onChangeText={setMaxAttempts}
            placeholder="1"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
          />
        </View>

        {/* Toggle Settings */}
        <View style={styles.toggleSection}>
          <Text style={styles.sectionTitle}>Exam Settings</Text>

          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleLabel}>Require Safe Exam Browser</Text>
              <Text style={styles.toggleDescription}>Exam can only be taken with SEB</Text>
            </View>
            <Switch
              value={requiresSEB}
              onValueChange={setRequiresSEB}
              trackColor={{ false: '#D1D5DB', true: '#93C5FD' }}
              thumbColor={requiresSEB ? '#3B82F6' : '#9CA3AF'}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleLabel}>Shuffle Questions</Text>
              <Text style={styles.toggleDescription}>Different order for each student</Text>
            </View>
            <Switch
              value={shuffleQuestions}
              onValueChange={setShuffleQuestions}
              trackColor={{ false: '#D1D5DB', true: '#93C5FD' }}
              thumbColor={shuffleQuestions ? '#3B82F6' : '#9CA3AF'}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleLabel}>Show Results</Text>
              <Text style={styles.toggleDescription}>Students can view their results</Text>
            </View>
            <Switch
              value={showResults}
              onValueChange={setShowResults}
              trackColor={{ false: '#D1D5DB', true: '#93C5FD' }}
              thumbColor={showResults ? '#3B82F6' : '#9CA3AF'}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleLabel}>Publish Immediately</Text>
              <Text style={styles.toggleDescription}>Make exam available to students</Text>
            </View>
            <Switch
              value={isPublished}
              onValueChange={setIsPublished}
              trackColor={{ false: '#D1D5DB', true: '#86EFAC' }}
              thumbColor={isPublished ? '#22C55E' : '#9CA3AF'}
            />
          </View>
        </View>

        {/* Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => navigation.goBack()}
            disabled={isLoading}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
            onPress={handleCreateExam}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.submitButtonText}>Create Exam</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Date Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={scheduledDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onDateChange}
          minimumDate={new Date()}
        />
      )}

      {/* Time Picker */}
      {showTimePicker && (
        <DateTimePicker
          value={scheduledDate}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onTimeChange}
        />
      )}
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1F2937',
  },
  textArea: {
    minHeight: 80,
    paddingTop: 12,
  },
  selectorButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectorText: {
    fontSize: 16,
    color: '#1F2937',
  },
  selectorPlaceholder: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  selectorArrow: {
    fontSize: 14,
    color: '#6B7280',
  },
  selectorIcon: {
    fontSize: 12,
    color: '#6B7280',
  },
  courseList: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    marginTop: 8,
    maxHeight: 200,
  },
  courseItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  courseItemSelected: {
    backgroundColor: '#EFF6FF',
  },
  courseItemText: {
    fontSize: 14,
    color: '#374151',
  },
  courseItemTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  noCourseText: {
    padding: 16,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  toggleSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  toggleInfo: {
    flex: 1,
    marginRight: 16,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  toggleDescription: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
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
  submitButton: {
    flex: 2,
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#93C5FD',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  selectedQuestionsPreview: {
    marginTop: 8,
    padding: 12,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
  },
  questionPreviewText: {
    fontSize: 13,
    color: '#374151',
    marginBottom: 4,
  },
  moreQuestionsText: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
    marginTop: 4,
  },
});
