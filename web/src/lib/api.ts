import axios, { AxiosInstance, AxiosError } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Request interceptor for adding auth token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for handling token refresh
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as any;

    // If 401 and not already retrying
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/auth/refresh-token`, {
            refreshToken,
          });

          const { accessToken, refreshToken: newRefreshToken } = response.data.tokens;
          localStorage.setItem('accessToken', accessToken);
          localStorage.setItem('refreshToken', newRefreshToken);

          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Clear tokens and redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (email: string, password: string, twoFactorToken?: string) =>
    api.post('/auth/login', { email, password, twoFactorToken }),

  register: (data: {
    email: string;
    username: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => api.post('/auth/register', data),

  logout: () => api.post('/auth/logout'),

  getCurrentUser: () => api.get('/auth/me'),

  refreshToken: (refreshToken: string) =>
    api.post('/auth/refresh-token', { refreshToken }),



  // Password policy
  getPasswordRules: () => api.get('/auth/password-rules'),

  // 2FA endpoints
  get2FAStatus: () => api.get('/auth/2fa/status'),
  setup2FA: () => api.post('/auth/2fa/setup'),
  verify2FA: (token: string) => api.post('/auth/2fa/verify', { token }),
  disable2FA: async (code: string) => {
    return api.post('/auth/2fa/disable', { code });
  },

  forgotPassword: async (email: string) => {
    return api.post('/auth/forgot-password', { email });
  },

  resetPassword: async (token: string, password: string) => {
    return api.post('/auth/reset-password', { token, password });
  },
};

// User API
export const userApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string; role?: string }) =>
    api.get('/users', { params }),

  getById: (id: string) => api.get(`/users/${id}`),

  create: (data: any) => api.post('/users', data),

  update: (id: string, data: any) => api.put(`/users/${id}`, data),

  delete: (id: string) => api.delete(`/users/${id}`),

  getProfile: () => api.get('/users/profile'),

  updateProfile: (data: any) => api.put('/users/profile', data),

  changePassword: (id: string, currentPassword: string, newPassword: string) =>
    api.post(`/users/${id}/change-password`, { currentPassword, newPassword }),

  getRoles: () => api.get('/users/roles'),

  // Email update
  updateEmail: (newEmail: string, password: string) =>
    api.put('/users/profile/email', { newEmail, password }),

  // Avatar upload
  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return api.post('/users/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  // Preferences/Settings
  getPreferences: () => api.get('/users/preferences'),

  updatePreferences: (data: {
    language?: string;
    emailNotifications?: boolean;
    pushNotifications?: boolean;
    courseUpdates?: boolean;
    marketingEmails?: boolean;
  }) => api.put('/users/preferences', data),
};

// Course API
export const courseApi = {
  getAll: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    level?: string;
    isFree?: boolean;
  }) => api.get('/courses', { params }),

  getById: (id: string) => api.get(`/courses/${id}`),

  create: (data: any) => api.post('/courses', data),

  update: (id: string, data: any) => api.put(`/courses/${id}`, data),

  delete: (id: string, force: boolean = false) => api.delete(`/courses/${id}${force ? '?force=true' : ''}`),

  togglePublish: (id: string) => api.post(`/courses/${id}/publish`),

  getMyCourses: () => api.get('/courses/instructor/my-courses'),

  getCategories: () => api.get('/courses/categories'),

  // Module management
  createModule: (courseId: string, data: any) =>
    api.post(`/courses/${courseId}/modules`, data),

  updateModule: (moduleId: string, data: any) =>
    api.put(`/courses/modules/${moduleId}`, data),

  deleteModule: (moduleId: string) =>
    api.delete(`/courses/modules/${moduleId}`),

  reorderModules: (courseId: string, moduleOrders: { id: string; orderIndex: number }[]) =>
    api.post(`/courses/${courseId}/modules/reorder`, { moduleOrders }),

  // Content management
  createContent: (moduleId: string, data: any) =>
    api.post(`/courses/modules/${moduleId}/contents`, data),

  updateContent: (contentId: string, data: any) =>
    api.put(`/courses/contents/${contentId}`, data),

  deleteContent: (contentId: string) =>
    api.delete(`/courses/contents/${contentId}`),

  // Course duplication
  duplicate: (courseId: string, data?: { newTitle?: string; newSlug?: string }) =>
    api.post(`/courses/${courseId}/duplicate`, data || {}),
};

// Quiz API
export const quizApi = {
  getAll: (params?: { page?: number; courseId?: string; isPublished?: boolean }) =>
    api.get('/quizzes', { params }),

  getById: (id: string, includeAnswers = false) =>
    api.get(`/quizzes/${id}`, { params: { includeAnswers } }),

  create: (data: any) => api.post('/quizzes', data),

  update: (id: string, data: any) => api.put(`/quizzes/${id}`, data),

  delete: (id: string) => api.delete(`/quizzes/${id}`),

  addQuestions: (quizId: string, questionIds: string[]) =>
    api.post(`/quizzes/${quizId}/questions`, { questionIds }),

  removeQuestion: (quizId: string, questionId: string) =>
    api.delete(`/quizzes/${quizId}/questions/${questionId}`),

  getStatistics: (id: string) => api.get(`/quizzes/${id}/statistics`),

  // Attempt management
  startAttempt: (quizId: string) => api.post(`/quizzes/${quizId}/attempt`),

  saveAnswer: (attemptId: string, questionId: string, answer: any) =>
    api.post(`/quizzes/attempt/${attemptId}/save`, { questionId, answer }),

  submitAttempt: (attemptId: string, answers: Record<string, any>) =>
    api.post(`/quizzes/attempt/${attemptId}/submit`, { answers }),

  getAttemptDetails: (attemptId: string) =>
    api.get(`/quizzes/attempt/${attemptId}`),

  // Instructor Results APIs
  getResults: (quizId: string, params?: {
    page?: number;
    limit?: number;
    status?: string;
    sortBy?: string;
    sortOrder?: string;
    search?: string;
  }) => api.get(`/quizzes/${quizId}/results`, { params }),

  getAttemptReview: (attemptId: string) =>
    api.get(`/quizzes/attempt/${attemptId}/review`),

  updateAttemptGrade: (attemptId: string, data: {
    questionId?: string;
    points?: number;
    feedback?: string;
    totalScore?: number;
    grade?: string;
  }) => api.patch(`/quizzes/attempt/${attemptId}/grade`, data),

  exportResults: (quizId: string, format: 'csv' | 'pdf' = 'csv') =>
    api.get(`/quizzes/${quizId}/results/export`, {
      params: { format },
      responseType: format === 'pdf' ? 'blob' : 'text'
    }),
};

// Question API
export const questionApi = {
  getAll: (params?: {
    page?: number;
    limit?: number;
    type?: string;
    difficulty?: string;
    categoryId?: string;
    tags?: string;
    search?: string;
  }) => api.get('/questions', { params }),

  getById: (id: string, includeAnswer = false) =>
    api.get(`/questions/${id}`, { params: { includeAnswer } }),

  create: (data: any) => api.post('/questions', data),

  update: (id: string, data: any) => api.put(`/questions/${id}`, data),

  delete: (id: string) => api.delete(`/questions/${id}`),

  bulkCreate: (questions: any[]) => api.post('/questions/bulk', { questions }),

  import: (questions: any[], categoryId?: string) =>
    api.post('/questions/import', { questions, categoryId }),

  duplicate: (id: string) => api.post(`/questions/${id}/duplicate`),

  getTypes: () => api.get('/questions/types'),
};

// Exam API
export const examApi = {
  getAll: (params?: { page?: number; courseId?: string; requiresSEB?: boolean }) =>
    api.get('/exams', { params }),

  getMyExams: () => api.get('/exams/my-exams'),

  getById: (id: string) => api.get(`/exams/${id}`),

  create: (data: any) => api.post('/exams', data),

  update: (id: string, data: any) => api.put(`/exams/${id}`, data),

  delete: (id: string, force?: boolean) => api.delete(`/exams/${id}${force ? '?force=true' : ''}`),

  // SEB
  verifySEB: (examId: string, browserKey: string, configKeyHash: string) =>
    api.post(`/exams/${examId}/verify-seb`, { browserKey, configKeyHash }),

  getSEBConfig: (id: string) => api.get(`/exams/${id}/seb-config`),

  // Attempt management
  startAttempt: (examId: string, browserFingerprint?: string) =>
    api.post(`/exams/${examId}/start`, { browserFingerprint }),

  getActiveAttempt: (attemptId: string) =>
    api.get(`/exams/attempt/${attemptId}/active`),

  submitProctoringData: (attemptId: string, type: string, data: any) =>
    api.post(`/exams/attempt/${attemptId}/proctoring`, { type, data }),

  reportViolation: (attemptId: string, violationType: string, description: string, severity?: string) =>
    api.post(`/exams/attempt/${attemptId}/violation`, { violationType, description, severity }),

  saveAnswers: (attemptId: string, answers: Record<string, any>) =>
    api.post(`/exams/attempt/${attemptId}/save-answers`, { answers }),

  submitAttempt: (attemptId: string, answers: Record<string, any>) =>
    api.post(`/exams/attempt/${attemptId}/submit`, { answers }),

  getAttemptReview: (attemptId: string) =>
    api.get(`/exams/attempt/${attemptId}/review`),

  getProctoringSnapshots: (attemptId: string, page = 1, limit = 20) =>
    api.get(`/exams/attempt/${attemptId}/snapshots`, { params: { page, limit } }),

  // Instructor Results APIs
  getResults: (examId: string, params?: {
    page?: number;
    limit?: number;
    status?: string;
    hasViolations?: boolean;
    sortBy?: string;
    sortOrder?: string;
    search?: string;
  }) => api.get(`/exams/${examId}/results`, { params }),

  getAttemptDetails: (attemptId: string) =>
    api.get(`/exams/attempt/${attemptId}`),

  updateAttemptGrade: (attemptId: string, data: {
    questionId?: string;
    points?: number;
    feedback?: string;
    totalScore?: number;
    grade?: string;
  }) => api.patch(`/exams/attempt/${attemptId}/grade`, data),

  exportResults: (examId: string, format: 'csv' | 'pdf' = 'csv') =>
    api.get(`/exams/${examId}/results/export`, {
      params: { format },
      responseType: format === 'pdf' ? 'blob' : 'text'
    }),

  flagAttemptForReview: (attemptId: string, reason: string) =>
    api.post(`/exams/attempt/${attemptId}/flag`, { reason }),

  grantRetake: (attemptId: string, reason?: string) =>
    api.post(`/exams/attempt/${attemptId}/grant-retake`, { reason }),
};

// Enrollment API
export const enrollmentApi = {
  enroll: (courseId: string, data?: { enrollmentPassword?: string }) =>
    api.post(`/enrollments/enroll/${courseId}`, data),

  unenroll: (courseId: string) => api.post(`/enrollments/unenroll/${courseId}`),

  getMyEnrollments: (params?: { status?: string; page?: number }) =>
    api.get('/enrollments/my-courses', { params }),

  getEnrollmentDetails: (enrollmentId: string) =>
    api.get(`/enrollments/${enrollmentId}`),

  updateProgress: (contentId: string, data: { completed?: boolean; progress?: number; duration?: number }) =>
    api.post(`/enrollments/progress/${contentId}`, data),

  getCourseStudents: (courseId: string, params?: { status?: string; page?: number }) =>
    api.get(`/enrollments/course/${courseId}/students`, { params }),

  getCertificate: (courseId: string) =>
    api.get(`/enrollments/certificate/${courseId}`),

  // Instructor enrollment management
  getPendingEnrollments: (courseId: string, params?: { page?: number }) =>
    api.get(`/enrollments/course/${courseId}/pending`, { params }),

  searchUsersForEnrollment: (courseId: string, params?: { search?: string; page?: number }) =>
    api.get(`/enrollments/course/${courseId}/search-users`, { params }),

  bulkEnroll: (courseId: string, data: { userIds?: string[]; emails?: string[] }) =>
    api.post(`/enrollments/course/${courseId}/bulk-enroll`, data),

  bulkApprove: (courseId: string, data: { enrollmentIds: string[] }) =>
    api.post(`/enrollments/course/${courseId}/bulk-approve`, data),

  approveEnrollment: (enrollmentId: string) =>
    api.post(`/enrollments/${enrollmentId}/approve`),

  rejectEnrollment: (enrollmentId: string, reason?: string) =>
    api.post(`/enrollments/${enrollmentId}/reject`, { reason }),

  removeStudent: (enrollmentId: string) =>
    api.delete(`/enrollments/${enrollmentId}/remove`),
};

// Assignment API
export const assignmentApi = {
  getAll: (params?: {
    page?: number;
    limit?: number;
    courseId?: string;
    moduleId?: string;
    isPublished?: boolean;
    search?: string;
  }) => api.get('/assignments', { params }),

  getById: (id: string) => api.get(`/assignments/${id}`),

  create: (data: any) => api.post('/assignments', data),

  update: (id: string, data: any) => api.put(`/assignments/${id}`, data),

  delete: (id: string) => api.delete(`/assignments/${id}`),

  togglePublish: (id: string) => api.post(`/assignments/${id}/publish`),

  // Student submission
  submit: (assignmentId: string, data: { textContent?: string; files?: any[]; isDraft?: boolean }) =>
    api.post(`/assignments/${assignmentId}/submit`, data),

  getMySubmission: (assignmentId: string) =>
    api.get(`/assignments/${assignmentId}/my-submission`),

  // Instructor
  getSubmissions: (assignmentId: string, params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }) => api.get(`/assignments/${assignmentId}/submissions`, { params }),

  getSubmissionDetails: (submissionId: string) =>
    api.get(`/assignments/submission/${submissionId}`),

  gradeSubmission: (submissionId: string, data: {
    score?: number;
    feedback?: string;
    rubricScores?: any;
    status?: string;
  }) => api.post(`/assignments/submission/${submissionId}/grade`, data),

  requestResubmission: (submissionId: string, feedback?: string) =>
    api.post(`/assignments/submission/${submissionId}/resubmit`, { feedback }),

  uploadFile: (file: File, assignmentId?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (assignmentId) formData.append('assignmentId', assignmentId);
    return api.post('/assignments/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
};

// SCORM API
export const scormApi = {
  upload: (file: File, data: { moduleId: string; title: string; description?: string }) => {
    const formData = new FormData();
    formData.append('scormPackage', file);
    formData.append('moduleId', data.moduleId);
    formData.append('title', data.title);
    if (data.description) formData.append('description', data.description);
    return api.post('/scorm/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  getProgress: (contentId: string) => api.get(`/scorm/progress/${contentId}`),

  // SCORM API adapter methods
  getValue: (contentId: string, element: string) =>
    api.get(`/scorm/api/${contentId}/getValue`, { params: { element } }),

  setValue: (contentId: string, element: string, value: string) =>
    api.post(`/scorm/api/${contentId}/setValue`, { element, value }),

  commit: (contentId: string) =>
    api.post(`/scorm/api/${contentId}/commit`),

  finish: (contentId: string) =>
    api.post(`/scorm/api/${contentId}/finish`),
};

// Template API
export const templateApi = {
  getAll: (params?: { search?: string; category?: string; isPublic?: boolean }) =>
    api.get('/templates', { params }),

  getById: (id: string) => api.get(`/templates/${id}`),

  create: (data: {
    name: string;
    description?: string;
    category?: string;
    thumbnail?: string;
    structure?: any;
    isPublic?: boolean;
    tags?: string[];
    courseId?: string; // Export existing course as template
    level?: string;
  }) => api.post('/templates', data),

  update: (id: string, data: Partial<{
    name: string;
    description: string;
    category: string;
    thumbnail: string;
    structure: any;
    isPublic: boolean;
    tags: string[];
    level: string;
  }>) => api.put(`/templates/${id}`, data),

  delete: (id: string) => api.delete(`/templates/${id}`),

  createCourseFromTemplate: (templateId: string, data?: { title?: string; slug?: string }) =>
    api.post(`/templates/${templateId}/use`, data || {}),
};

// Rubric API
export const rubricApi = {
  getAll: (params?: { courseId?: string; search?: string }) =>
    api.get('/rubrics', { params }),

  getById: (id: string) => api.get(`/rubrics/${id}`),

  create: (data: {
    name: string;
    description?: string;
    courseId?: string;
    criteria: Array<{
      id: string;
      name: string;
      description?: string;
      weight: number;
      levels: Array<{ score: number; label: string; description?: string }>;
    }>;
    maxScore?: number;
    isPublic?: boolean;
  }) => api.post('/rubrics', data),

  update: (id: string, data: any) => api.put(`/rubrics/${id}`, data),

  delete: (id: string) => api.delete(`/rubrics/${id}`),

  apply: (id: string, data: {
    submissionId: string;
    submissionType: string;
    evaluations: Array<{ criterionId: string; selectedLevel: number; comment?: string }>;
    feedback?: string;
  }) => api.post(`/rubrics/${id}/apply`, data),
};

// Gradebook API
export const gradebookApi = {
  getCourseGradebook: (courseId: string) =>
    api.get(`/gradebook/course/${courseId}`),

  exportGradebook: (courseId: string) =>
    api.get(`/gradebook/course/${courseId}/export`, { responseType: 'blob' }),

  // Column management
  addColumn: (courseId: string, data: { name: string; weight: number; maxScore?: number }) =>
    api.post(`/gradebook/course/${courseId}/columns`, data),

  updateColumn: (columnId: string, data: { name?: string; weight?: number; maxScore?: number }) =>
    api.put(`/gradebook/columns/${columnId}`, data),

  deleteColumn: (columnId: string) =>
    api.delete(`/gradebook/columns/${columnId}`),

  // Grade management
  updateGrade: (columnId: string, studentId: string, data: { score: number | null }) =>
    api.put(`/gradebook/columns/${columnId}/student/${studentId}`, data),

  // Student view
  getStudentGrades: (courseId: string) =>
    api.get(`/gradebook/student/course/${courseId}`),
};

// Plagiarism API
export const plagiarismApi = {
  checkSubmission: (submissionType: string, submissionId: string, threshold?: number) =>
    api.get(`/plagiarism/check/${submissionType}/${submissionId}`, { params: { threshold } }),

  batchCheck: (type: string, itemId: string, threshold?: number) =>
    api.get(`/plagiarism/batch/${type}/${itemId}`, { params: { threshold } }),
};

export default api;
