import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG, WEB_APP_URL } from '../config/api.config';

// API Base URL - configured in api.config.ts
const API_URL = API_CONFIG.BASE_URL;

// Export for use in other components
export { WEB_APP_URL };

// Token management
const getAccessToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem('accessToken');
  } catch {
    return null;
  }
};

const setTokens = async (accessToken: string, refreshToken: string): Promise<void> => {
  await AsyncStorage.multiSet([
    ['accessToken', accessToken],
    ['refreshToken', refreshToken],
  ]);
};

const clearTokens = async (): Promise<void> => {
  await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
};

// API request helper
const apiRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> => {
  const token = await getAccessToken();

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    // Bypass localtunnel authentication page
    'bypass-tunnel-reminder': 'true',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'An error occurred' }));

    // Handle 401 - try to refresh token
    if (response.status === 401 && token) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        // Retry the request
        return apiRequest(endpoint, options);
      }
    }

    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return response.json();
};

// Refresh access token
const refreshAccessToken = async (): Promise<boolean> => {
  try {
    const refreshToken = await AsyncStorage.getItem('refreshToken');
    if (!refreshToken) return false;

    const response = await fetch(`${API_URL}/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      await clearTokens();
      return false;
    }

    const data = await response.json();
    await setTokens(data.tokens.accessToken, data.tokens.refreshToken);
    return true;
  } catch {
    await clearTokens();
    return false;
  }
};

// Auth API
export const authApi = {
  login: async (email: string, password: string) => {
    const data = await apiRequest<{
      user: any;
      tokens: { accessToken: string; refreshToken: string };
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    await setTokens(data.tokens.accessToken, data.tokens.refreshToken);
    return data;
  },

  register: async (userData: {
    email: string;
    username: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => {
    const data = await apiRequest<{
      user: any;
      tokens: { accessToken: string; refreshToken: string };
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    await setTokens(data.tokens.accessToken, data.tokens.refreshToken);
    return data;
  },

  logout: async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => { });
    await clearTokens();
  },

  getCurrentUser: async () => {
    return apiRequest<{ user: any }>('/auth/me');
  },
};

// Course API
export const courseApi = {
  getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
    const queryString = new URLSearchParams(params as any).toString();
    return apiRequest<{ courses: any[]; pagination: any }>(
      `/courses${queryString ? `?${queryString}` : ''}`
    );
  },

  getById: async (id: string) => {
    return apiRequest<{ course: any; isEnrolled: boolean }>(`/courses/${id}`);
  },

  // Create course (instructor/admin only)
  create: async (courseData: {
    title: string;
    description?: string;
    thumbnail?: string;
    level?: string;
    duration?: number;
    price?: number;
    categoryId?: string;
    isPublished?: boolean;
  }) => {
    return apiRequest<{ course: any }>('/courses', {
      method: 'POST',
      body: JSON.stringify(courseData),
    });
  },

  // Update course (instructor/admin only)
  update: async (id: string, courseData: Partial<{
    title: string;
    description: string;
    thumbnail: string;
    level: string;
    duration: number;
    price: number;
    categoryId: string;
    isPublished: boolean;
  }>) => {
    return apiRequest<{ course: any }>(`/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(courseData),
    });
  },

  // Delete course (instructor/admin only)
  delete: async (id: string) => {
    return apiRequest(`/courses/${id}`, { method: 'DELETE' });
  },

  // Get instructor's courses
  getInstructorCourses: async () => {
    return apiRequest<{ courses: any[] }>('/courses/instructor/my-courses');
  },
};

// Module API (for course content organization)
export const moduleApi = {
  // Get modules for a course
  getAll: async (courseId: string) => {
    return apiRequest<{ modules: any[] }>(`/courses/${courseId}/modules`);
  },

  // Create module
  create: async (courseId: string, moduleData: {
    title: string;
    description?: string;
    order?: number;
    parentId?: string;
  }) => {
    return apiRequest<{ module: any }>(`/courses/${courseId}/modules`, {
      method: 'POST',
      body: JSON.stringify(moduleData),
    });
  },

  // Update module
  update: async (courseId: string, moduleId: string, moduleData: Partial<{
    title: string;
    description: string;
    order: number;
    isPublished: boolean;
  }>) => {
    return apiRequest<{ module: any }>(`/courses/${courseId}/modules/${moduleId}`, {
      method: 'PUT',
      body: JSON.stringify(moduleData),
    });
  },

  // Delete module
  delete: async (courseId: string, moduleId: string) => {
    return apiRequest(`/courses/${courseId}/modules/${moduleId}`, { method: 'DELETE' });
  },

  // Reorder modules
  reorder: async (courseId: string, moduleIds: string[]) => {
    return apiRequest(`/courses/${courseId}/modules/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ moduleIds }),
    });
  },
};

// Content API (for lesson content)
export const contentApi = {
  // Get contents for a module
  getAll: async (moduleId: string) => {
    return apiRequest<{ contents: any[] }>(`/contents?moduleId=${moduleId}`);
  },

  // Get content by ID
  getById: async (id: string) => {
    return apiRequest<{ content: any }>(`/contents/${id}`);
  },

  // Create content
  create: async (contentData: {
    moduleId: string;
    title: string;
    type: 'video' | 'pdf' | 'document' | 'scorm' | 'h5p' | 'external_link' | 'embed';
    url?: string;
    content?: string;
    duration?: number;
    order?: number;
    isPublished?: boolean;
    metadata?: object;
  }) => {
    return apiRequest<{ content: any }>('/contents', {
      method: 'POST',
      body: JSON.stringify(contentData),
    });
  },

  // Upload file
  uploadFile: async (file: { uri: string; name: string; type: string }) => {
    const formData = new FormData();
    // React Native's FormData expects an object with uri, name, type
    formData.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as any);

    return apiRequest<{
      message: string;
      url: string;
      file: any;
    }>('/uploads/file', {
      method: 'POST',
      body: formData,
      headers: {
        // @ts-ignore: Letting fetch set the correct boundary
        'Content-Type': undefined,
      },
    });
  },

  // Update content
  update: async (id: string, contentData: Partial<{
    title: string;
    type: string;
    url: string;
    content: string;
    duration: number;
    order: number;
    isPublished: boolean;
    metadata: object;
  }>) => {
    return apiRequest<{ content: any }>(`/contents/${id}`, {
      method: 'PUT',
      body: JSON.stringify(contentData),
    });
  },

  // Delete content
  delete: async (id: string) => {
    return apiRequest(`/contents/${id}`, { method: 'DELETE' });
  },

  // Reorder contents
  reorder: async (moduleId: string, contentIds: string[]) => {
    return apiRequest(`/contents/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ moduleId, contentIds }),
    });
  },

  // Complete content (mark as done or submit assignment)
  complete: async (id: string, data?: { submissionText?: string; submissionFileUrl?: string }) => {
    if (data && (data.submissionText || data.submissionFileUrl)) {
      return apiRequest(`/contents/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          textResponse: data.submissionText,
          fileUrl: data.submissionFileUrl,
          submittedAt: new Date().toISOString()
        })
      });
    }
    return apiRequest(`/contents/${id}/progress`, {
      method: 'POST',
      body: JSON.stringify({
        status: 'completed',
        progress: 100
      })
    });
  },

  // Get submissions (Instructor only)
  getSubmissions: (id: string) => apiRequest<{ submissions: any[] }>(`/contents/${id}/submissions`),
};

// Question API (for quiz/exam questions)
export const questionApi = {
  // Get all questions
  getAll: async (params?: {
    courseId?: string;
    type?: string;
    difficulty?: string;
    tags?: string[];
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.courseId) queryParams.append('courseId', params.courseId);
    if (params?.type) queryParams.append('type', params.type);
    if (params?.difficulty) queryParams.append('difficulty', params.difficulty);
    if (params?.tags) params.tags.forEach(tag => queryParams.append('tags', tag));
    const queryString = queryParams.toString();
    return apiRequest<{ questions: any[]; pagination: any }>(
      `/questions${queryString ? `?${queryString}` : ''}`
    );
  },

  // Get question by ID
  getById: async (id: string) => {
    return apiRequest<{ question: any }>(`/questions/${id}`);
  },

  // Create question
  create: async (questionData: {
    courseId: string;
    type: string;
    content: string;
    options?: any;
    correctAnswer: any;
    explanation?: string;
    points?: number;
    difficulty?: string;
    tags?: string[];
    metadata?: object;
  }) => {
    return apiRequest<{ question: any }>('/questions', {
      method: 'POST',
      body: JSON.stringify(questionData),
    });
  },

  // Update question
  update: async (id: string, questionData: Partial<{
    content: string;
    options: any;
    correctAnswer: any;
    explanation: string;
    points: number;
    difficulty: string;
    tags: string[];
    metadata: object;
  }>) => {
    return apiRequest<{ question: any }>(`/questions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(questionData),
    });
  },

  // Delete question
  delete: async (id: string) => {
    return apiRequest(`/questions/${id}`, { method: 'DELETE' });
  },
};

// Quiz API
export const quizApi = {
  getAll: async (params?: { courseId?: string }) => {
    const queryString = new URLSearchParams(params as any).toString();
    return apiRequest<{ quizzes: any[] }>(`/quizzes${queryString ? `?${queryString}` : ''}`);
  },

  getById: async (id: string) => {
    return apiRequest<{ quiz: any; attempts: any[] }>(`/quizzes/${id}`);
  },

  startAttempt: async (quizId: string) => {
    return apiRequest<{ attempt: any; quiz: any; timeRemaining: number | null }>(
      `/quizzes/${quizId}/attempt`,
      { method: 'POST' }
    );
  },

  saveAnswer: async (attemptId: string, questionId: string, answer: any) => {
    return apiRequest(`/quizzes/attempt/${attemptId}/save`, {
      method: 'POST',
      body: JSON.stringify({ questionId, answer }),
    });
  },

  submitAttempt: async (attemptId: string, answers: Record<string, any>) => {
    return apiRequest<{ attempt: any; score?: number; results?: any[] }>(
      `/quizzes/attempt/${attemptId}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({ answers }),
      }
    );
  },
};

// Enrollment API
export const enrollmentApi = {
  enroll: async (courseId: string) => {
    return apiRequest<{ enrollment: any }>(`/enrollments/enroll/${courseId}`, {
      method: 'POST',
    });
  },

  getMyEnrollments: async () => {
    return apiRequest<{ enrollments: any[] }>('/enrollments/my-courses');
  },

  updateProgress: async (contentId: string, data: { completed?: boolean; progress?: number }) => {
    return apiRequest(`/enrollments/progress/${contentId}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

// Exam API
export const examApi = {
  // Get all exams (for instructors/admins)
  getAll: async (params?: { courseId?: string; status?: string }) => {
    const queryString = params ? new URLSearchParams(params as any).toString() : '';
    return apiRequest<{ exams: any[] }>(`/exams${queryString ? `?${queryString}` : ''}`);
  },

  // Get exam by ID
  getById: async (id: string) => {
    return apiRequest<{ exam: any; attempts: any[] }>(`/exams/${id}`);
  },

  // Get student's assigned exams (from enrolled courses)
  getStudentExams: async () => {
    return apiRequest<{ exams: any[] }>('/exams/my-exams');
  },

  // Get exam results for a specific exam
  getExamResults: async (examId: string) => {
    return apiRequest<{ exam: any; statistics: any; attempts: any[] }>(`/exams/${examId}/results`);
  },

  // Create new exam (instructor/admin only)
  create: async (examData: {
    title: string;
    description?: string;
    courseId: string;
    quizId?: string;
    questionIds?: string[];
    duration: number;
    scheduledAt?: string;
    startTime?: string;
    endTime?: string;
    instructions?: string;
    passingScore?: number;
    maxAttempts?: number;
    requireSEB?: boolean;
    shuffleQuestions?: boolean;
    shuffleOptions?: boolean;
    showResults?: boolean;
    isPublished?: boolean;
  }) => {
    return apiRequest<{ exam: any }>('/exams', {
      method: 'POST',
      body: JSON.stringify(examData),
    });
  },

  // Update exam
  update: async (id: string, examData: Partial<{
    title: string;
    description: string;
    duration: number;
    scheduledAt: string;
    instructions: string;
    passingScore: number;
    maxAttempts: number;
    requireSEB: boolean;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    isActive: boolean;
  }>) => {
    return apiRequest<{ exam: any }>(`/exams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(examData),
    });
  },

  // Delete exam
  delete: async (id: string) => {
    return apiRequest(`/exams/${id}`, { method: 'DELETE' });
  },

  // Assign exam to students
  assign: async (examId: string, studentIds: string[]) => {
    return apiRequest<{ assignments: any[] }>(`/exams/${examId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ studentIds }),
    });
  },

  // Get students for assignment
  getStudentsForAssignment: async (examId: string) => {
    return apiRequest<{ students: any[]; assigned: any[] }>(`/exams/${examId}/students`);
  },

  // Submit OMR results
  submitOMRResults: async (examId: string, results: { studentId: string; answers: string[] }) => {
    return apiRequest<{ result: any }>(`/exams/${examId}/omr-results`, {
      method: 'POST',
      body: JSON.stringify(results),
    });
  },

  startAttempt: async (examId: string, browserFingerprint?: string) => {
    return apiRequest<{ attempt: any; exam: any; timeRemaining: number | null }>(
      `/exams/${examId}/start`,
      {
        method: 'POST',
        body: JSON.stringify({ browserFingerprint }),
      }
    );
  },

  submitAttempt: async (attemptId: string, answers: Record<string, any>) => {
    return apiRequest<{ result: any }>(`/exams/attempt/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });
  },
};

// User API (for getting students list)
export const userApi = {
  getAll: async (params?: { role?: string; page?: number; limit?: number }) => {
    const queryString = params ? new URLSearchParams(params as any).toString() : '';
    return apiRequest<{ users: any[]; pagination: any }>(`/users${queryString ? `?${queryString}` : ''}`);
  },

  getById: async (id: string) => {
    return apiRequest<{ user: any }>(`/users/${id}`);
  },

  getStudents: async () => {
    return apiRequest<{ users: any[] }>('/users?role=student');
  },

  // Profile management
  getProfile: async () => {
    return apiRequest<{ user: any }>('/users/profile');
  },

  updateProfile: async (data: {
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
  }) => {
    return apiRequest<{ user: any }>('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  changePassword: async (userId: string, currentPassword: string, newPassword: string) => {
    return apiRequest(`/users/${userId}/change-password`, {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  updateEmail: async (newEmail: string, password: string) => {
    return apiRequest('/users/profile/email', {
      method: 'PUT',
      body: JSON.stringify({ newEmail, password }),
    });
  },

  // Preferences/Settings
  getPreferences: async () => {
    return apiRequest<{ preferences: any }>('/users/preferences');
  },

  updatePreferences: async (data: {
    language?: string;
    emailNotifications?: boolean;
    pushNotifications?: boolean;
    courseUpdates?: boolean;
    marketingEmails?: boolean;
  }) => {
    return apiRequest<{ preferences: any }>('/users/preferences', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
};

// Offline storage helpers
export const offlineStorage = {
  saveCourseForOffline: async (course: any) => {
    const offlineCourses = await AsyncStorage.getItem('offlineCourses');
    const courses = offlineCourses ? JSON.parse(offlineCourses) : {};
    courses[course.id] = { ...course, savedAt: new Date().toISOString() };
    await AsyncStorage.setItem('offlineCourses', JSON.stringify(courses));
  },

  getOfflineCourses: async () => {
    const offlineCourses = await AsyncStorage.getItem('offlineCourses');
    return offlineCourses ? JSON.parse(offlineCourses) : {};
  },

  removeOfflineCourse: async (courseId: string) => {
    const offlineCourses = await AsyncStorage.getItem('offlineCourses');
    const courses = offlineCourses ? JSON.parse(offlineCourses) : {};
    delete courses[courseId];
    await AsyncStorage.setItem('offlineCourses', JSON.stringify(courses));
  },

  saveQuizAttemptOffline: async (attemptData: any) => {
    const pendingAttempts = await AsyncStorage.getItem('pendingQuizAttempts');
    const attempts = pendingAttempts ? JSON.parse(pendingAttempts) : [];
    attempts.push({ ...attemptData, savedAt: new Date().toISOString() });
    await AsyncStorage.setItem('pendingQuizAttempts', JSON.stringify(attempts));
  },

  getPendingQuizAttempts: async () => {
    const pendingAttempts = await AsyncStorage.getItem('pendingQuizAttempts');
    return pendingAttempts ? JSON.parse(pendingAttempts) : [];
  },

  clearPendingQuizAttempts: async () => {
    await AsyncStorage.removeItem('pendingQuizAttempts');
  },
};

// Gradebook API (Student view - read only)
export const gradebookApi = {
  // Get student's own grades for a specific course
  getStudentGrades: async (courseId: string) => {
    return apiRequest<{
      course: {
        id: string;
        title: string;
        instructor: string | null;
      };
      grades: Array<{
        columnId: string;
        name: string;
        weight: number;
        maxScore: number;
        score: number | null;
        percentage: number | null;
      }>;
      summary: {
        totalWeight: number;
        weightedAverage: number | null;
      };
    }>(`/gradebook/student/course/${courseId}`);
  },
};

export default {
  auth: authApi,
  courses: courseApi,
  modules: moduleApi,
  contents: contentApi,
  questions: questionApi,
  quizzes: quizApi,
  enrollments: enrollmentApi,
  exams: examApi,
  users: userApi,
  offline: offlineStorage,
  gradebook: gradebookApi,
};
