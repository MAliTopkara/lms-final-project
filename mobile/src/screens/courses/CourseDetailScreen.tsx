import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { courseApi, enrollmentApi, moduleApi, contentApi } from '../../services/api';

interface Module {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  contents?: Content[];
}

interface Content {
  id: string;
  title: string;
  type: string;
  duration?: number;
  isFree: boolean;
  isPublished: boolean;
  orderIndex: number;
}

interface Course {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  instructor?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
    bio?: string;
  };
  category?: {
    id: string;
    name: string;
  };
  level: string;
  duration?: number;
  price?: number;
  isFree: boolean;
  isPublished: boolean;
  enrollmentCount?: number;
  rating?: number;
  modules?: Module[];
  prerequisites?: string;
  objectives?: string[];
  language?: string;
}

interface CourseDetailScreenProps {
  route: {
    params: {
      courseId: string;
    };
  };
  navigation: any;
}

export default function CourseDetailScreen({ route, navigation }: CourseDetailScreenProps) {
  const { courseId } = route.params;
  const { colors, isDark } = useTheme();
  const { user, isAuthenticated, isInstructor, isAdmin } = useAuth();

  // Check if user is the course owner or admin
  const [isOwner, setIsOwner] = useState(false);
  const canManage = isOwner || isAdmin;

  // State
  const [course, setCourse] = useState<Course | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<number>(0);

  // Fetch course details
  const fetchCourseDetails = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await courseApi.getById(courseId);
      setCourse(response.course);
      setIsEnrolled(response.isEnrolled || false);

      // Check if current user is the course owner
      if (user && response.course.instructor && response.course.instructor.id === user.id) {
        setIsOwner(true);
      }

      // Calculate progress if enrolled
      if (response.isEnrolled && (response as any).progress) {
        setProgress((response as any).progress);
      }
    } catch (err: any) {
      console.error('Error fetching course:', err);
      setError(err.message || 'Failed to load course details');
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchCourseDetails();
  }, [fetchCourseDetails]);

  // Handle enrollment
  const handleEnroll = async () => {
    if (!isAuthenticated) {
      Alert.alert(
        'Login Required',
        'Please login to enroll in this course.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Login', onPress: () => navigation.navigate('Auth') },
        ]
      );
      return;
    }

    setIsEnrolling(true);
    try {
      await enrollmentApi.enroll(courseId);
      setIsEnrolled(true);
      Alert.alert('Success', 'You have successfully enrolled in this course!');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to enroll in course');
    } finally {
      setIsEnrolling(false);
    }
  };

  // Toggle module expansion
  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(moduleId)) {
        newSet.delete(moduleId);
      } else {
        newSet.add(moduleId);
      }
      return newSet;
    });
  };

  // Delete module (instructor only)
  const handleDeleteModule = (module: Module) => {
    Alert.alert(
      'Delete Module',
      `Are you sure you want to delete "${module.title}"? All contents will also be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await moduleApi.delete(courseId, module.id);
              Alert.alert('Success', 'Module deleted successfully');
              fetchCourseDetails(); // Refresh
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete module');
            }
          },
        },
      ]
    );
  };

  // Delete content (instructor only)
  const handleDeleteContent = (content: Content) => {
    Alert.alert(
      'Delete Content',
      `Are you sure you want to delete "${content.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await contentApi.delete(content.id);
              Alert.alert('Success', 'Content deleted successfully');
              fetchCourseDetails(); // Refresh
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete content');
            }
          },
        },
      ]
    );
  };

  // Edit module (navigate to edit screen)
  const handleEditModule = (module: Module) => {
    navigation.navigate('EditModule', {
      courseId,
      moduleId: module.id,
      moduleTitle: module.title,
      moduleDescription: module.description,
    });
  };

  // Navigate to content
  const handleContentPress = (content: Content) => {
    // Allow access if enrolled, free content, OR user is owner/admin
    if (!isEnrolled && !content.isFree && !canManage) {
      Alert.alert('Enrollment Required', 'Please enroll in this course to access this content.');
      return;
    }

    // Navigate based on content type
    switch (content.type) {
      case 'quiz':
        navigation.navigate('QuizTaking', { contentId: content.id });
        break;
      // Video and other types now go to universal ContentView
      case 'video':
      default:
        navigation.navigate('ContentView', { contentId: content.id });
    }
  };

  // Format duration
  const formatDuration = (minutes?: number) => {
    if (!minutes) return '';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  // Get content type icon
  const getContentTypeIcon = (type: string) => {
    switch (type) {
      case 'video':
        return '[V]';
      case 'pdf':
        return '[P]';
      case 'quiz':
        return '[Q]';
      case 'assignment':
        return '[A]';
      case 'text':
        return '[T]';
      default:
        return '[*]';
    }
  };

  // Get level color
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

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Loading course...
        </Text>
      </View>
    );
  }

  if (error || !course) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorTitle, { color: colors.error }]}>
          {error || 'Course not found'}
        </Text>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: colors.primary }]}
          onPress={fetchCourseDetails}
        >
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.backLink, { color: colors.link }]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header Image */}
        <View style={styles.headerImageContainer}>
          {course.thumbnail ? (
            <Image
              source={{ uri: course.thumbnail }}
              style={styles.headerImage}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.headerImagePlaceholder, { backgroundColor: colors.primary }]}>
              <Text style={styles.headerImagePlaceholderText}>
                {course.title.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {/* Back Button */}
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: colors.background + 'CC' }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={[styles.backButtonIcon, { color: colors.text }]}>{'<'}</Text>
          </TouchableOpacity>
          {/* Management Buttons for Instructor */}
          {canManage && (
            <View style={styles.manageButtonsContainer}>
              <TouchableOpacity
                style={[styles.manageButton, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('CreateModule', { courseId: course.id, courseName: course.title })}
              >
                <Text style={styles.manageButtonText}>+ Module</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Course Info */}
        <View style={styles.contentContainer}>
          {/* Tags */}
          <View style={styles.tagRow}>
            {course.category && (
              <View style={[styles.tag, { backgroundColor: colors.primaryLight + '20' }]}>
                <Text style={[styles.tagText, { color: colors.primary }]}>
                  {course.category.name}
                </Text>
              </View>
            )}
            <View style={[styles.tag, { backgroundColor: getLevelColor(course.level) + '20' }]}>
              <Text style={[styles.tagText, { color: getLevelColor(course.level) }]}>
                {course.level}
              </Text>
            </View>
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: colors.text }]}>{course.title}</Text>

          {/* Stats */}
          <View style={styles.statsContainer}>
            {course.duration && (
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {formatDuration(course.duration)}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>Duration</Text>
              </View>
            )}
            {course.modules && (
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {course.modules.length}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>Modules</Text>
              </View>
            )}
            {course.enrollmentCount !== undefined && (
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {course.enrollmentCount}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>Students</Text>
              </View>
            )}
            {course.rating && (
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {course.rating.toFixed(1)}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>Rating</Text>
              </View>
            )}
          </View>

          {/* Progress (if enrolled) */}
          {isEnrolled && (
            <View style={styles.progressSection}>
              <View style={styles.progressHeader}>
                <Text style={[styles.progressLabel, { color: colors.text }]}>Your Progress</Text>
                <Text style={[styles.progressValue, { color: colors.primary }]}>
                  {Math.round(progress)}%
                </Text>
              </View>
              <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: colors.primary, width: `${progress}%` },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Instructor */}
          {course.instructor && (
            <View style={[styles.instructorCard, { backgroundColor: colors.card }]}>
              <View style={styles.instructorInfo}>
                {course.instructor.avatar ? (
                  <Image
                    source={{ uri: course.instructor.avatar }}
                    style={styles.instructorAvatar}
                  />
                ) : (
                  <View style={[styles.instructorAvatarPlaceholder, { backgroundColor: colors.primary }]}>
                    <Text style={styles.instructorAvatarText}>
                      {course.instructor.firstName?.charAt(0)}
                      {course.instructor.lastName?.charAt(0)}
                    </Text>
                  </View>
                )}
                <View style={styles.instructorDetails}>
                  <Text style={[styles.instructorLabel, { color: colors.textMuted }]}>
                    Instructor
                  </Text>
                  <Text style={[styles.instructorName, { color: colors.text }]}>
                    {course.instructor.firstName} {course.instructor.lastName}
                  </Text>
                </View>
              </View>
              {course.instructor.bio && (
                <Text style={[styles.instructorBio, { color: colors.textSecondary }]} numberOfLines={3}>
                  {course.instructor.bio}
                </Text>
              )}
            </View>
          )}

          {/* Description */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>About this course</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {course.description}
            </Text>
          </View>

          {/* Objectives */}
          {course.objectives && course.objectives.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>What you will learn</Text>
              {course.objectives.map((objective, index) => (
                <View key={index} style={styles.objectiveItem}>
                  <Text style={[styles.objectiveBullet, { color: colors.success }]}>[*]</Text>
                  <Text style={[styles.objectiveText, { color: colors.textSecondary }]}>
                    {objective}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Course Content (Modules) */}
          {course.modules && course.modules.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Course Content</Text>
              {course.modules
                .sort((a, b) => a.orderIndex - b.orderIndex)
                .map((module) => (
                  <View key={module.id} style={[styles.moduleCard, { backgroundColor: colors.card }]}>
                    <TouchableOpacity
                      style={styles.moduleHeader}
                      onPress={() => toggleModule(module.id)}
                    >
                      <View style={styles.moduleInfo}>
                        <Text style={[styles.moduleTitle, { color: colors.text }]}>
                          {module.title}
                        </Text>
                        {module.contents && (
                          <Text style={[styles.moduleContentCount, { color: colors.textMuted }]}>
                            {module.contents.length} items
                          </Text>
                        )}
                      </View>
                      <Text style={[styles.expandIcon, { color: colors.textMuted }]}>
                        {expandedModules.has(module.id) ? 'v' : '>'}
                      </Text>
                    </TouchableOpacity>

                    {expandedModules.has(module.id) && (
                      <View style={styles.contentList}>
                        {/* Module Actions for instructors */}
                        {canManage && (
                          <View style={styles.moduleActions}>
                            <TouchableOpacity
                              style={[styles.moduleActionButton, { backgroundColor: colors.primary }]}
                              onPress={() => handleEditModule(module)}
                            >
                              <Text style={styles.moduleActionText}>Edit</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.moduleActionButton, { backgroundColor: '#EF4444' }]}
                              onPress={() => handleDeleteModule(module)}
                            >
                              <Text style={styles.moduleActionText}>Delete</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                        {/* Add Content Button for instructors */}
                        {canManage && (
                          <TouchableOpacity
                            style={[styles.addContentButton, { borderColor: colors.primary }]}
                            onPress={() => navigation.navigate('AddContent', { moduleId: module.id, courseId: course.id, moduleName: module.title })}
                          >
                            <Text style={[styles.addContentButtonText, { color: colors.primary }]}>
                              + Add Content
                            </Text>
                          </TouchableOpacity>
                        )}
                        {module.contents && module.contents
                          .sort((a, b) => a.orderIndex - b.orderIndex)
                          .map((content) => (
                            <TouchableOpacity
                              key={content.id}
                              style={[
                                styles.contentItem,
                                { borderTopColor: colors.border },
                              ]}
                              onPress={() => handleContentPress(content)}
                            >
                              <Text style={[styles.contentIcon, { color: colors.primary }]}>
                                {getContentTypeIcon(content.type)}
                              </Text>
                              <View style={styles.contentInfo}>
                                <Text style={[styles.contentTitle, { color: colors.text }]}>
                                  {content.title}
                                </Text>
                                {content.duration && (
                                  <Text style={[styles.contentDuration, { color: colors.textMuted }]}>
                                    {formatDuration(content.duration)}
                                  </Text>
                                )}
                              </View>
                              {content.isFree && !isEnrolled && (
                                <View style={[styles.freeBadge, { backgroundColor: colors.success + '20' }]}>
                                  <Text style={[styles.freeBadgeText, { color: colors.success }]}>
                                    Free
                                  </Text>
                                </View>
                              )}
                              {!content.isFree && !isEnrolled && !canManage && (
                                <Text style={[styles.lockIcon, { color: colors.textMuted }]}>[L]</Text>
                              )}
                              {canManage && (
                                <TouchableOpacity
                                  style={styles.contentDeleteButton}
                                  onPress={() => handleDeleteContent(content)}
                                >
                                  <Text style={styles.contentDeleteText}>X</Text>
                                </TouchableOpacity>
                              )}
                            </TouchableOpacity>
                          ))}
                      </View>
                    )}
                  </View>
                ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={[styles.actionBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        {/* Instructor/Admin - no enroll needed */}
        {isInstructor || isAdmin ? (
          isOwner ? (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#9333EA' }]}
              onPress={() => navigation.navigate('CreateModule', { courseId: course.id })}
            >
              <Text style={styles.actionButtonText}>Manage Course</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.actionButton, { backgroundColor: colors.textMuted }]}>
              <Text style={styles.actionButtonText}>Instructor View</Text>
            </View>
          )
        ) : isEnrolled ? (
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.primary }]}
            onPress={() => {
              // Navigate to first content or continue where left off
              if (course.modules && course.modules.length > 0) {
                const firstModule = course.modules.sort((a, b) => a.orderIndex - b.orderIndex)[0];
                if (firstModule.contents && firstModule.contents.length > 0) {
                  const firstContent = firstModule.contents.sort((a, b) => a.orderIndex - b.orderIndex)[0];
                  handleContentPress(firstContent);
                }
              }
            }}
          >
            <Text style={styles.actionButtonText}>Continue Learning</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.actionButton,
              { backgroundColor: colors.primary },
              isEnrolling && styles.actionButtonDisabled,
            ]}
            onPress={handleEnroll}
            disabled={isEnrolling}
          >
            {isEnrolling ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.actionButtonText}>
                {course.isFree ? 'Enroll Now - Free' : 'Enroll Now'}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const { width } = Dimensions.get('window');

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
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 16,
    marginBottom: 16,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  backLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  headerImageContainer: {
    width: '100%',
    height: 200,
    position: 'relative',
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  headerImagePlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerImagePlaceholderText: {
    color: '#FFFFFF',
    fontSize: 64,
    fontWeight: 'bold',
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonIcon: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  manageButtonsContainer: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    gap: 8,
  },
  manageButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  manageButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    lineHeight: 32,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  progressSection: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  instructorCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  instructorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instructorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  instructorAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  instructorAvatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  instructorDetails: {
    marginLeft: 12,
  },
  instructorLabel: {
    fontSize: 12,
  },
  instructorName: {
    fontSize: 16,
    fontWeight: '600',
  },
  instructorBio: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
  },
  objectiveItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  objectiveBullet: {
    fontSize: 14,
    marginRight: 8,
    marginTop: 2,
  },
  objectiveText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  moduleCard: {
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  moduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  moduleInfo: {
    flex: 1,
  },
  moduleTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  moduleContentCount: {
    fontSize: 12,
    marginTop: 4,
  },
  expandIcon: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  contentList: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  addContentButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  addContentButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  contentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  contentIcon: {
    fontSize: 14,
    marginRight: 12,
    fontWeight: '600',
  },
  contentInfo: {
    flex: 1,
  },
  contentTitle: {
    fontSize: 14,
  },
  contentDuration: {
    fontSize: 12,
    marginTop: 2,
  },
  freeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  freeBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  lockIcon: {
    fontSize: 14,
  },
  actionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
  },
  priceContainer: {
    flex: 1,
  },
  priceText: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  actionButton: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    minWidth: 180,
    alignItems: 'center',
  },
  actionButtonDisabled: {
    opacity: 0.7,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  moduleActions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 8,
  },
  moduleActionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  moduleActionText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  contentDeleteButton: {
    padding: 8,
    marginLeft: 8,
  },
  contentDeleteText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
});
