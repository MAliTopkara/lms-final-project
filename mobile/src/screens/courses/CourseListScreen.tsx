import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { courseApi, enrollmentApi } from '../../services/api';

interface Course {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  instructorId: string;
  instructor?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  };
  category?: {
    id: string;
    name: string;
  };
  level: 'beginner' | 'intermediate' | 'advanced';
  duration?: number;
  price?: number;
  isFree: boolean;
  isPublished: boolean;
  enrollmentCount?: number;
  rating?: number;
  moduleCount?: number;
}

interface CourseListScreenProps {
  navigation: any;
}

export default function CourseListScreen({ navigation }: CourseListScreenProps) {
  const { colors, isDark } = useTheme();
  const { isInstructor, isAdmin } = useAuth();

  // Check if user can create courses
  const canCreateCourse = isInstructor || isAdmin;

  // State
  const [courses, setCourses] = useState<Course[]>([]);
  const [filteredCourses, setFilteredCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<Set<string>>(new Set());

  // Fetch courses
  const fetchCourses = useCallback(async () => {
    try {
      setError(null);
      const response = await courseApi.getAll();
      const coursesData = (response.courses || []).map((course: any) => ({
        ...course,
        title: course.title || 'Untitled Course',
        description: course.description || '',
        level: course.level || 'beginner',
        isFree: course.isFree ?? true,
        isPublished: course.isPublished ?? false,
      }));
      setCourses(coursesData);
      setFilteredCourses(coursesData);
    } catch (err: any) {
      console.error('Error fetching courses:', err);
      setError(err.message || 'Failed to load courses');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Fetch enrollments
  const fetchEnrollments = useCallback(async () => {
    try {
      const response = await enrollmentApi.getMyEnrollments();
      const enrollments = response.enrollments || [];
      const enrolledIds = new Set(enrollments.map((e: any) => e.courseId));
      setEnrolledCourseIds(enrolledIds);
    } catch (err) {
      console.error('Error fetching enrollments:', err);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
    fetchEnrollments();
  }, [fetchCourses, fetchEnrollments]);

  // Filter courses based on search and level
  useEffect(() => {
    let filtered = courses;

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (course) =>
          course.title.toLowerCase().includes(query) ||
          course.description?.toLowerCase().includes(query) ||
          course.instructor?.firstName?.toLowerCase().includes(query) ||
          course.instructor?.lastName?.toLowerCase().includes(query)
      );
    }

    // Level filter
    if (selectedLevel) {
      filtered = filtered.filter((course) => course.level === selectedLevel);
    }

    setFilteredCourses(filtered);
  }, [searchQuery, selectedLevel, courses]);

  // Handle refresh
  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchCourses();
    fetchEnrollments();
  };

  // Navigate to course detail
  const handleCoursePress = (courseId: string) => {
    navigation.navigate('CourseDetail', { courseId });
  };

  // Get level badge color
  const getLevelColor = (level: string) => {
    switch (level) {
      case 'beginner':
        return colors.success;
      case 'intermediate':
        return colors.warning;
      case 'advanced':
        return colors.error;
      default:
        return colors.primary;
    }
  };

  // Format duration
  const formatDuration = (minutes?: number) => {
    if (!minutes) return '';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  // Render course card
  const renderCourseCard = ({ item: course }: { item: Course }) => {
    const isEnrolled = enrolledCourseIds.has(course.id);

    return (
      <TouchableOpacity
        style={[
          styles.courseCard,
          viewMode === 'list' && styles.courseCardList,
          { backgroundColor: colors.card },
        ]}
        onPress={() => handleCoursePress(course.id)}
        activeOpacity={0.7}
      >
        {/* Thumbnail */}
        <View style={[styles.thumbnailContainer, viewMode === 'list' && styles.thumbnailContainerList]}>
          {course.thumbnail ? (
            <Image
              source={{ uri: course.thumbnail }}
              style={styles.thumbnail}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.thumbnailPlaceholder, { backgroundColor: colors.primary }]}>
              <Text style={styles.thumbnailPlaceholderText}>
                {(course.title || 'C').charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {isEnrolled && (
            <View style={[styles.enrolledBadge, { backgroundColor: colors.success }]}>
              <Text style={styles.enrolledBadgeText}>Enrolled</Text>
            </View>
          )}
        </View>

        {/* Course Info */}
        <View style={[styles.courseInfo, viewMode === 'list' && styles.courseInfoList]}>
          {/* Category & Level */}
          <View style={styles.tagRow}>
            {course.category && (
              <View style={[styles.categoryTag, { backgroundColor: colors.primaryLight + '20' }]}>
                <Text style={[styles.categoryTagText, { color: colors.primary }]}>
                  {course.category.name}
                </Text>
              </View>
            )}
            <View style={[styles.levelTag, { backgroundColor: getLevelColor(course.level) + '20' }]}>
              <Text style={[styles.levelTagText, { color: getLevelColor(course.level) }]}>
                {course.level}
              </Text>
            </View>
          </View>

          {/* Title */}
          <Text
            style={[styles.courseTitle, { color: colors.text }]}
            numberOfLines={2}
          >
            {course.title}
          </Text>

          {/* Instructor */}
          {course.instructor && (
            <Text style={[styles.instructorName, { color: colors.textSecondary }]}>
              {course.instructor.firstName} {course.instructor.lastName}
            </Text>
          )}

          {/* Stats Row */}
          <View style={styles.statsRow}>
            {course.duration ? (
              <Text style={[styles.statText, { color: colors.textMuted }]}>
                {formatDuration(course.duration)}
              </Text>
            ) : null}
            {course.moduleCount ? (
              <Text style={[styles.statText, { color: colors.textMuted }]}>
                {course.moduleCount} modules
              </Text>
            ) : null}
            {course.enrollmentCount !== undefined ? (
              <Text style={[styles.statText, { color: colors.textMuted }]}>
                {course.enrollmentCount} students
              </Text>
            ) : null}
          </View>

          {/* Course Stats */}
          <View style={styles.priceRow}>
            {course.rating ? (
              <View style={styles.ratingContainer}>
                <Text style={styles.starIcon}>*</Text>
                <Text style={[styles.ratingText, { color: colors.warning }]}>
                  {course.rating.toFixed(1)}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Render filter chips
  const renderFilterChip = (label: string, value: string | null) => {
    const isSelected = selectedLevel === value;
    return (
      <TouchableOpacity
        style={[
          styles.filterChip,
          {
            backgroundColor: isSelected ? colors.primary : colors.surface,
            borderColor: isSelected ? colors.primary : colors.border,
          },
        ]}
        onPress={() => setSelectedLevel(isSelected ? null : value)}
      >
        <Text
          style={[
            styles.filterChipText,
            { color: isSelected ? '#FFFFFF' : colors.text },
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>No courses found</Text>
      <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
        {searchQuery || selectedLevel
          ? 'Try adjusting your filters'
          : 'Check back later for new courses'}
      </Text>
    </View>
  );

  // Render error state
  const renderErrorState = () => (
    <View style={styles.errorContainer}>
      <Text style={[styles.errorTitle, { color: colors.error }]}>Something went wrong</Text>
      <Text style={[styles.errorSubtitle, { color: colors.textSecondary }]}>{error}</Text>
      <TouchableOpacity
        style={[styles.retryButton, { backgroundColor: colors.primary }]}
        onPress={fetchCourses}
      >
        <Text style={styles.retryButtonText}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Courses</Text>
        <View style={styles.headerActions}>
          {canCreateCourse && (
            <TouchableOpacity
              style={[styles.createButton, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('CreateCourse')}
            >
              <Text style={styles.createButtonText}>+ Create</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.viewModeButton, { backgroundColor: colors.surface }]}
            onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
          >
            <Text style={[styles.viewModeText, { color: colors.text }]}>
              {viewMode === 'grid' ? 'List' : 'Grid'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchContainer, { backgroundColor: colors.surface }]}>
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search courses..."
          placeholderTextColor={colors.placeholder}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => setSearchQuery('')}
          >
            <Text style={[styles.clearButtonText, { color: colors.textMuted }]}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Chips */}
      <View style={styles.filterContainer}>
        {renderFilterChip('Beginner', 'beginner')}
        {renderFilterChip('Intermediate', 'intermediate')}
        {renderFilterChip('Advanced', 'advanced')}
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading courses...
          </Text>
        </View>
      ) : error ? (
        renderErrorState()
      ) : (
        <FlatList
          data={filteredCourses}
          keyExtractor={(item) => item.id}
          renderItem={renderCourseCard}
          numColumns={viewMode === 'grid' ? 2 : 1}
          key={viewMode}
          contentContainerStyle={[
            styles.listContent,
            filteredCourses.length === 0 && styles.emptyListContent,
          ]}
          columnWrapperStyle={viewMode === 'grid' ? styles.columnWrapper : undefined}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={renderEmptyState}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const { width } = Dimensions.get('window');
const cardWidth = (width - 48) / 2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  viewModeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewModeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    height: 48,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  clearButton: {
    padding: 8,
  },
  clearButtonText: {
    fontSize: 14,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  listContent: {
    padding: 16,
    paddingTop: 4,
  },
  emptyListContent: {
    flex: 1,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  courseCard: {
    width: cardWidth,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  courseCardList: {
    width: '100%',
    flexDirection: 'row',
    marginBottom: 12,
  },
  thumbnailContainer: {
    width: '100%',
    height: 100,
    position: 'relative',
  },
  thumbnailContainerList: {
    width: 120,
    height: 90,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  thumbnailPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbnailPlaceholderText: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: 'bold',
  },
  enrolledBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  enrolledBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  courseInfo: {
    padding: 12,
  },
  courseInfoList: {
    flex: 1,
    justifyContent: 'center',
  },
  tagRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  categoryTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  categoryTagText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  levelTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  levelTagText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  courseTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
    lineHeight: 20,
  },
  instructorName: {
    fontSize: 12,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  statText: {
    fontSize: 11,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceText: {
    fontSize: 14,
    fontWeight: '700',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  starIcon: {
    fontSize: 12,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  errorSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
