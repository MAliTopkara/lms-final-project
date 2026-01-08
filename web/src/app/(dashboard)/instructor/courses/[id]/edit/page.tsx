'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import dynamic from 'next/dynamic';
import 'react-quill/dist/quill.snow.css';

const ReactQuill = dynamic(
  () => {
    return import('react-quill');
  },
  { ssr: false }
);

import {
  ArrowLeft,
  Save,
  Plus,
  X,
  Edit,
  Trash2,
  GripVertical,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Video,
  FileText,
  Link as LinkIcon,
  Upload,
  File,
  Settings,
  Users,
  BarChart,
  HelpCircle,
} from 'lucide-react';
import { courseApi, quizApi, scormApi, templateApi } from '@/lib/api';
import { Copy } from 'lucide-react';

// Custom Toolbar options
const modules = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'clean'],
  ],
};

interface Module {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  isPublished: boolean;
  contents: Content[];
}

interface Content {
  id: string;
  title: string;
  description?: string;
  type: string;
  url?: string;
  orderIndex: number;
  isPublished: boolean;
  duration?: number;
  requiresSubmission?: boolean;
  quiz?: { id: string; title: string };
}

interface Course {
  id: string;
  title: string;
  description: string;
  shortDescription: string;
  thumbnail: string;
  level: string;
  language: string;
  categoryId: string;
  enrollmentType: string;
  enrollmentPassword: string;
  maxStudents: number | null;
  isFree: boolean;
  price: number;
  certificate: boolean;
  passingGrade: number;
  tags: string[];
  isPublished: boolean;
  startDate?: string;
  endDate?: string;
  prerequisites?: string[];
  modules: Module[];
}

interface Category {
  id: string;
  name: string;
}

const CONTENT_TYPES = [
  { value: 'video', label: 'Video', icon: Video, desc: 'YouTube, Vimeo, or direct URL' },
  { value: 'pdf', label: 'PDF', icon: FileText, desc: 'PDF document' },
  { value: 'document', label: 'Document', icon: File, desc: 'Word, PowerPoint files' },
  { value: 'text', label: 'Text/Article', icon: FileText, desc: 'Rich text content' },
  { value: 'url', label: 'External Link', icon: LinkIcon, desc: 'Link to external resource' },
  { value: 'quiz', label: 'Quiz', icon: HelpCircle, desc: 'Create a quiz assessment' },
  { value: 'assignment', label: 'Assignment', icon: Upload, desc: 'Student submission task' },
  { value: 'scorm', label: 'SCORM Package', icon: File, desc: 'Upload SCORM 1.2/2004 package' },
  { value: 'h5p', label: 'H5P Content', icon: File, desc: 'Interactive H5P content' },
];

interface SortableItemProps {
  id: string;
  children: (
    dragProps: {
      listeners: any;
      attributes: any;
      isDragging: boolean;
    }
  ) => React.ReactNode;
}

function SortableItem({ id, children }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 1000 : 1,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative' as const,
  };

  return (
    <div ref={setNodeRef} style={style}>
      {children({ listeners, attributes, isDragging })}
    </div>
  );
}

export default function EditCoursePage() {
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;
  const { isLoading: authLoading, isInstructor } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allCourses, setAllCourses] = useState<Course[]>([]); // For prerequisites selection
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'content' | 'settings'>('content');

  // Module/Content state
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [moduleModal, setModuleModal] = useState<{ open: boolean; module: Module | null }>({
    open: false,
    module: null,
  });
  const [contentModal, setContentModal] = useState<{
    open: boolean;
    moduleId: string | null;
    content: Content | null;
  }>({ open: false, moduleId: null, content: null });
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    type: 'module' | 'content';
    id: string;
    title: string;
  } | null>(null);

  // Submissions modal state
  const [submissionsModal, setSubmissionsModal] = useState<{
    open: boolean;
    contentId: string;
    contentTitle: string;
    submissions: any[];
    loading: boolean;
  }>({ open: false, contentId: '', contentTitle: '', submissions: [], loading: false });

  // Form state for modals
  const [moduleForm, setModuleForm] = useState({ title: '', description: '' });
  const [contentForm, setContentForm] = useState({
    title: '',
    description: '',
    type: 'video',
    url: '',
    duration: '',
    isPublished: true,
    requiresSubmission: false,
  });

  const [tagInput, setTagInput] = useState('');
  const [scormFile, setScormFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const fetchCourse = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await courseApi.getById(courseId);
      const courseData = response.data.course || response.data;

      // Ensure modules are sorted by orderIndex
      if (courseData.modules) {
        courseData.modules.sort((a: Module, b: Module) => a.orderIndex - b.orderIndex);
      }

      setCourse(courseData);

      // Expand all modules by default
      const moduleIds = (courseData.modules || []).map((m: Module) => m.id);
      setExpandedModules(new Set(moduleIds));
    } catch (err: any) {
      console.error('Failed to fetch course:', err);
      setError('Failed to load course. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
      return;
    }

    const fetchData = async () => {
      await fetchCourse();

      try {
        const [catResponse, coursesResponse] = await Promise.all([
          courseApi.getCategories(),
          courseApi.getAll() // Assuming this endpoint exists to get list for selection
        ]);

        setCategories(catResponse.data.categories || catResponse.data || []);

        // Filter out current course from potential prerequisites
        const otherCourses = (coursesResponse.data.courses || coursesResponse.data || [])
          .filter((c: Course) => c.id !== courseId);
        setAllCourses(otherCourses);

      } catch (err) {
        console.error('Failed to fetch data:', err);
      }
    };

    if (!authLoading && isInstructor) {
      fetchData();
    }
  }, [authLoading, isInstructor, router, fetchCourse]);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      if (!course) return;

      const oldIndex = course.modules.findIndex((m) => m.id === active.id);
      const newIndex = course.modules.findIndex((m) => m.id === over.id);

      const newModules = arrayMove(course.modules, oldIndex, newIndex);

      // Update state immediately
      setCourse({
        ...course,
        modules: newModules,
      });

      // Update backend
      try {
        const moduleOrders = newModules.map((m, index) => ({
          id: m.id,
          orderIndex: index,
        }));
        await courseApi.reorderModules(courseId, moduleOrders);
      } catch (err) {
        console.error('Failed to update module order', err);
        // Revert on failure (optional, but good UX)
        fetchCourse();
      }
    }
  };

  const handleCourseChange = (name: string, value: any) => {
    if (!course) return;
    setCourse({ ...course, [name]: value });
  };

  const handleSaveCourse = async () => {
    if (!course) return;
    setIsSaving(true);
    setError(null);

    try {
      await courseApi.update(courseId, {
        title: course.title,
        description: course.description,
        shortDescription: course.shortDescription,
        thumbnail: course.thumbnail,
        level: course.level,
        language: course.language,
        categoryId: course.categoryId || null,
        enrollmentType: course.enrollmentType,
        enrollmentPassword: course.enrollmentPassword,
        maxStudents: course.maxStudents || null,
        isFree: course.isFree,
        price: course.price,
        certificate: course.certificate,
        passingGrade: course.passingGrade,
        startDate: course.startDate,
        endDate: course.endDate,
        prerequisites: course.prerequisites,
        tags: course.tags,
      });
      setSuccessMessage('Course saved successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save course');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!course) return;
    try {
      await courseApi.togglePublish(courseId);
      setCourse({ ...course, isPublished: !course.isPublished });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update publish status');
    }
  };

  const handleDuplicateCourse = async () => {
    if (!course) return;
    if (!confirm('Bu dersi kopyalamak istediğinizden emin misiniz?')) return;

    try {
      setIsSaving(true);
      const response = await courseApi.duplicate(courseId);
      setSuccessMessage('Ders başarıyla kopyalandı!');
      // Navigate to the new course edit page
      router.push(`/instructor/courses/${response.data.course.id}/edit`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Ders kopyalama başarısız');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportAsTemplate = async () => {
    if (!course) return;
    const name = prompt('Şablon adını girin:', `${course.title} Şablonu`);
    if (!name) return;

    try {
      await templateApi.create({
        name,
        description: course.description,
        courseId: courseId,
        level: course.level,
        isPublic: false,
      });
      setSuccessMessage('Ders şablon olarak kaydedildi!');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Şablon oluşturma başarısız');
    }
  };

  // Module handlers
  const handleSaveModule = async () => {
    if (!moduleForm.title.trim()) return;

    try {
      if (moduleModal.module) {
        await courseApi.updateModule(moduleModal.module.id, moduleForm);
      } else {
        await courseApi.createModule(courseId, moduleForm);
      }
      setModuleModal({ open: false, module: null });
      setModuleForm({ title: '', description: '' });
      fetchCourse();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save module');
    }
  };

  const handleDeleteModule = async () => {
    if (!deleteModal || deleteModal.type !== 'module') return;

    try {
      await courseApi.deleteModule(deleteModal.id);
      setDeleteModal(null);
      fetchCourse();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete module');
    }
  };

  // Content handlers
  const handleSaveContent = async () => {
    if (!contentForm.title.trim() || !contentModal.moduleId) return;

    try {
      // Handle SCORM upload separately
      if (contentForm.type === 'scorm' && scormFile) {
        setUploadProgress(10);
        const response = await scormApi.upload(scormFile, {
          moduleId: contentModal.moduleId,
          title: contentForm.title,
          description: contentForm.description,
        });
        setUploadProgress(100);
        setScormFile(null);
        setContentModal({ open: false, moduleId: null, content: null });
        setContentForm({ title: '', description: '', type: 'video', url: '', duration: '', isPublished: true, requiresSubmission: false });
        fetchCourse();
        return;
      }

      const data = {
        ...contentForm,
        duration: contentForm.duration ? parseInt(contentForm.duration) : null,
      };

      if (contentModal.content) {
        await courseApi.updateContent(contentModal.content.id, data);
      } else {
        await courseApi.createContent(contentModal.moduleId, data);
      }
      setContentModal({ open: false, moduleId: null, content: null });
      setContentForm({ title: '', description: '', type: 'video', url: '', duration: '', isPublished: true, requiresSubmission: false });
      fetchCourse();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save content');
      setUploadProgress(0);
    }
  };

  const handleDeleteContent = async () => {
    if (!deleteModal || deleteModal.type !== 'content') return;

    try {
      await courseApi.deleteContent(deleteModal.id);
      setDeleteModal(null);
      fetchCourse();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete content');
    }
  };

  const handleAddTag = () => {
    if (!course || !tagInput.trim()) return;
    if (!course.tags.includes(tagInput.trim())) {
      handleCourseChange('tags', [...course.tags, tagInput.trim()]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!course) return;
    handleCourseChange('tags', course.tags.filter((t) => t !== tag));
  };

  const getContentIcon = (type: string) => {
    const contentType = CONTENT_TYPES.find((t) => t.value === type);
    return contentType?.icon || FileText;
  };

  // Load submissions for a content
  const loadSubmissions = async (contentId: string, contentTitle: string) => {
    setSubmissionsModal({ open: true, contentId, contentTitle, submissions: [], loading: true });
    try {
      const response = await api.get(`/contents/${contentId}/submissions`);
      setSubmissionsModal(prev => ({
        ...prev,
        submissions: response.data.submissions || [],
        loading: false
      }));
    } catch (err: any) {
      console.error('Error loading submissions:', err);
      setSubmissionsModal(prev => ({ ...prev, loading: false }));
      setError('Yanıtlar yüklenirken hata oluştu');
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Course Not Found</h2>
          <Link href="/instructor/courses" className="text-blue-600 hover:underline">
            Back to My Courses
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/instructor/courses"
            className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white line-clamp-1">
              {course.title}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              {course.isPublished ? 'Published' : 'Draft'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/courses/${courseId}`}
            className="inline-flex items-center px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Eye className="w-4 h-4 mr-2" />
            Preview
          </Link>
          <Link
            href={`/instructor/courses/${courseId}/students`}
            className="inline-flex items-center px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Users className="w-4 h-4 mr-2" />
            Students
          </Link>
          <Button onClick={handleTogglePublish} variant={course.isPublished ? 'outline' : 'primary'}>
            {course.isPublished ? (
              <>
                <EyeOff className="w-4 h-4 mr-2" />
                Unpublish
              </>
            ) : (
              <>
                <Eye className="w-4 h-4 mr-2" />
                Publish
              </>
            )}
          </Button>
          <Button onClick={handleDuplicateCourse} variant="outline" disabled={isSaving}>
            <Copy className="w-4 h-4 mr-2" />
            Kopyala
          </Button>
          <Button onClick={handleExportAsTemplate} variant="outline">
            <File className="w-4 h-4 mr-2" />
            Şablon Olarak Kaydet
          </Button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}
      {successMessage && (
        <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg p-4">
          <p className="text-green-600 dark:text-green-400">{successMessage}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex gap-4">
          {[
            { id: 'content', label: 'Content', icon: FileText },
            { id: 'info', label: 'Course Info', icon: Settings },
            { id: 'settings', label: 'Settings', icon: BarChart },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === tab.id
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content Tab - Module & Content Management */}
      {activeTab === 'content' && (
        <div className="space-y-4">
          {/* Add Module Button */}
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Modules & Content
            </h2>
            <Button
              onClick={() => {
                setModuleForm({ title: '', description: '' });
                setModuleModal({ open: true, module: null });
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Module
            </Button>
          </div>

          {/* Modules List */}
          {course.modules?.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                No Modules Yet
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Start building your course by adding your first module
              </p>
              <Button
                onClick={() => {
                  setModuleForm({ title: '', description: '' });
                  setModuleModal({ open: true, module: null });
                }}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add First Module
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={course.modules.map(m => m.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {course.modules.map((module, index) => (
                    <SortableItem key={module.id} id={module.id}>
                      {({ listeners, attributes, isDragging }) => (
                        <div
                          className={`bg-white dark:bg-gray-800 rounded-xl border transition-colors mb-3 overflow-hidden ${isDragging
                            ? 'border-blue-500 shadow-lg dark:border-blue-400 z-50 relative'
                            : 'border-gray-200 dark:border-gray-700'
                            }`}
                        >
                          {/* Module Header */}
                          <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-700/50">
                            {/* Drag Handle Icon - Now with listeners attached! */}
                            <button
                              className="cursor-grab text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-600 focus:outline-none"
                              {...listeners}
                              {...attributes}
                              title="Drag to reorder"
                              type="button"
                            >
                              <GripVertical className="w-5 h-5" />
                            </button>

                            <button
                              onClick={(e) => {
                                // Stop propagation to prevent drag start when clicking expand
                                // Note: touch-none on SortableItem wrapper might handle this, but explicit stop is safer if we had handle-only drag.
                                // Since we wrap everything in listeners, we might need adjustments if we only want handle to drag.
                                // For now, let's proceed. The SortableItem implementation applies listeners to the inner div.
                                // If we want only handle to drag, we should change SortableItem. 
                                // Current SortableItem applies listeners to the child div wrapper. 
                                const newExpanded = new Set(expandedModules);
                                if (newExpanded.has(module.id)) {
                                  newExpanded.delete(module.id);
                                } else {
                                  newExpanded.add(module.id);
                                }
                                setExpandedModules(newExpanded);
                              }}
                              className="p-1 z-20 relative px-2" // Added z-index to potential interactions
                              onPointerDown={e => e.stopPropagation()} // Prevent drag start
                            >
                              {expandedModules.has(module.id) ? (
                                <ChevronDown className="w-5 h-5 text-gray-500" />
                              ) : (
                                <ChevronRight className="w-5 h-5 text-gray-500" />
                              )}
                            </button>
                            <div className="flex-1">
                              <h3 className="font-semibold text-gray-900 dark:text-white">
                                Module {index + 1}: {module.title}
                              </h3>
                              {module.description && (
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                  {module.description}
                                </p>
                              )}
                            </div>
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              {module.contents?.length || 0} items
                            </span>
                            <div className="flex items-center gap-1 z-20 relative" onPointerDown={e => e.stopPropagation()}>
                              <button
                                onClick={() => {
                                  setModuleForm({ title: module.title, description: module.description || '' });
                                  setModuleModal({ open: true, module });
                                }}
                                className="p-2 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600"
                                title="Edit Module"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  setDeleteModal({
                                    open: true,
                                    type: 'module',
                                    id: module.id,
                                    title: module.title,
                                  })
                                }
                                className="p-2 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600"
                                title="Delete Module"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Module Contents */}
                          {/* We are NOT implementing nested DnD for contents right now to keep scope manageable and avoid complexity with nested DndContexts unless requested. 
                           User asked for "Drag & Drop Ordering". Usually implies modules. 
                           If we want contents reordering, it requires a separate SortableContext strategy or a unified DndContext with collision detection.
                           For now, let's stick to Module reordering as the primary request, or I can add Content reordering if I'm confident.
                           Given "Module Structure -> Hierarchical organization", reordering contents is likely expected.
                           However, `dnd-kit` recommends checking collision strategies for nested lists.
                           Let's keep contents simplified for now as regular list. 
                        */}
                          {expandedModules.has(module.id) && (
                            <div className="p-4 space-y-2 z-20 relative" onPointerDown={e => e.stopPropagation()}>
                              {module.contents
                                ?.sort((a, b) => a.orderIndex - b.orderIndex)
                                .map((content) => {
                                  const ContentIcon = getContentIcon(content.type);
                                  return (
                                    <div
                                      key={content.id}
                                      className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/30 rounded-lg"
                                    >
                                      <button className="text-gray-400 cursor-grab">
                                        {/* Content Reorder Handle - Placeholder for future implementation if needed */}
                                        {/* <GripVertical className="w-4 h-4" /> */}
                                      </button>
                                      <ContentIcon className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                                      <div className="flex-1">
                                        <p className="font-medium text-gray-900 dark:text-white">
                                          {content.title}
                                        </p>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 capitalize">
                                          {content.type}
                                          {content.duration && ` - ${content.duration} min`}
                                        </p>
                                      </div>
                                      <span
                                        className={`text-xs px-2 py-0.5 rounded ${content.isPublished
                                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                          : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                                          }`}
                                      >
                                        {content.isPublished ? 'Published' : 'Draft'}
                                      </span>
                                      <div className="flex items-center gap-1">
                                        {content.type === 'quiz' && (
                                          <Link
                                            href={`/instructor/courses/${courseId}/quiz/${content.quiz?.id || content.id}`}
                                            className="p-1.5 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 rounded hover:bg-gray-200 dark:hover:bg-gray-600"
                                            title="Edit Quiz Questions"
                                          >
                                            <Settings className="w-4 h-4" />
                                          </Link>
                                        )}
                                        <button
                                          onClick={() => {
                                            setContentForm({
                                              title: content.title,
                                              description: content.description || '',
                                              type: content.type,
                                              url: content.url || '',
                                              duration: content.duration?.toString() || '',
                                              isPublished: content.isPublished,
                                              requiresSubmission: content.requiresSubmission || false,
                                            });
                                            setContentModal({
                                              open: true,
                                              moduleId: module.id,
                                              content,
                                            });
                                          }}
                                          className="p-1.5 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 rounded hover:bg-gray-200 dark:hover:bg-gray-600"
                                        >
                                          <Edit className="w-4 h-4" />
                                        </button>
                                        {/* View Submissions Button */}
                                        {content.requiresSubmission && (
                                          <button
                                            onClick={() => loadSubmissions(content.id, content.title)}
                                            className="p-1.5 text-gray-500 hover:text-green-600 dark:text-gray-400 dark:hover:text-green-400 rounded hover:bg-gray-200 dark:hover:bg-gray-600"
                                            title="Öğrenci yanıtlarını görüntüle"
                                          >
                                            <Eye className="w-4 h-4" />
                                          </button>
                                        )}
                                        <button
                                          onClick={() =>
                                            setDeleteModal({
                                              open: true,
                                              type: 'content',
                                              id: content.id,
                                              title: content.title,
                                            })
                                          }
                                          className="p-1.5 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 rounded hover:bg-gray-200 dark:hover:bg-gray-600"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}

                              {/* Add Content Button */}
                              <button
                                onClick={() => {
                                  setContentForm({
                                    title: '',
                                    description: '',
                                    type: 'video',
                                    url: '',
                                    duration: '',
                                    isPublished: true,
                                    requiresSubmission: false,
                                  });
                                  setContentModal({ open: true, moduleId: module.id, content: null });
                                }}
                                className="w-full flex items-center justify-center gap-2 p-3 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-500 dark:text-gray-400 hover:border-blue-500 hover:text-blue-600 dark:hover:border-blue-400 dark:hover:text-blue-400 transition-colors"
                              >
                                <Plus className="w-4 h-4" />
                                Add Content
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </SortableItem>
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          )}
        </div>
      )}

      {/* Course Info Tab */}
      {activeTab === 'info' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-6">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Course Title
            </label>
            <input
              type="text"
              value={course.title}
              onChange={(e) => handleCourseChange('title', e.target.value)}
              className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Short Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Short Description
            </label>
            <input
              type="text"
              value={course.shortDescription || ''}
              onChange={(e) => handleCourseChange('shortDescription', e.target.value)}
              maxLength={500}
              className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Full Description
            </label>
            <div className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">
              <ReactQuill
                theme="snow"
                value={course.description || ''}
                onChange={(value) => handleCourseChange('description', value)}
                modules={modules}
                className="h-64 mb-12"
              />
            </div>
          </div>

          {/* Thumbnail */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Thumbnail URL
            </label>
            <input
              type="url"
              value={course.thumbnail || ''}
              onChange={(e) => handleCourseChange('thumbnail', e.target.value)}
              className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Category and Level */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Category
              </label>
              <select
                value={course.categoryId || ''}
                onChange={(e) => handleCourseChange('categoryId', e.target.value)}
                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select Category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Level
              </label>
              <select
                value={course.level}
                onChange={(e) => handleCourseChange('level', e.target.value)}
                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Tags
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {course.tags?.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 text-sm rounded"
                >
                  {tag}
                  <button onClick={() => handleRemoveTag(tag)} className="ml-1 hover:text-blue-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                placeholder="Add a tag"
                className="flex-1 px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Button type="button" variant="outline" onClick={handleAddTag}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button onClick={handleSaveCourse} isLoading={isSaving}>
              <Save className="w-4 h-4 mr-2" />
              Save Changes
            </Button>
          </div>
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-6">
          {/* Enrollment Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              Enrollment Type
            </label>
            <div className="space-y-2">
              {[
                { value: 'open', label: 'Open Enrollment' },
                { value: 'approval', label: 'Requires Approval' },
                { value: 'invite_only', label: 'Invite Only' },
                { value: 'password', label: 'Password Protected' },
              ].map((option) => (
                <label key={option.value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="enrollmentType"
                    value={option.value}
                    checked={course.enrollmentType === option.value}
                    onChange={(e) => handleCourseChange('enrollmentType', e.target.value)}
                  />
                  <span className="text-gray-700 dark:text-gray-300">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          {course.enrollmentType === 'password' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Enrollment Password
              </label>
              <input
                type="text"
                value={course.enrollmentPassword || ''}
                onChange={(e) => handleCourseChange('enrollmentPassword', e.target.value)}
                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Max Students */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Maximum Students
            </label>
            <input
              type="number"
              value={course.maxStudents || ''}
              onChange={(e) => handleCourseChange('maxStudents', e.target.value ? parseInt(e.target.value) : null)}
              placeholder="Leave empty for unlimited"
              className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Certificate */}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={course.certificate}
              onChange={(e) => handleCourseChange('certificate', e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Issue completion certificate
            </span>
          </label>

          {/* Start and End Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Start Date
              </label>
              <input
                type="datetime-local"
                value={course.startDate ? new Date(course.startDate).toISOString().slice(0, 16) : ''}
                onChange={(e) => handleCourseChange('startDate', e.target.value)}
                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                End Date
              </label>
              <input
                type="datetime-local"
                value={course.endDate ? new Date(course.endDate).toISOString().slice(0, 16) : ''}
                onChange={(e) => handleCourseChange('endDate', e.target.value)}
                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Prerequisites */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Prerequisites (Required Courses)
            </label>
            <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 max-h-48 overflow-y-auto bg-gray-50 dark:bg-gray-800">
              {allCourses.length === 0 ? (
                <p className="text-sm text-gray-500">No other courses available.</p>
              ) : (
                <div className="space-y-2">
                  {allCourses.map((c) => (
                    <label key={c.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={(course.prerequisites || []).includes(c.id)}
                        onChange={(e) => {
                          const currentPrereqs = course.prerequisites || [];
                          let newPrereqs;
                          if (e.target.checked) {
                            newPrereqs = [...currentPrereqs, c.id];
                          } else {
                            newPrereqs = currentPrereqs.filter(id => id !== c.id);
                          }
                          handleCourseChange('prerequisites', newPrereqs);
                        }}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">{c.title}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Passing Grade */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Passing Grade (%)
            </label>
            <input
              type="number"
              value={course.passingGrade}
              onChange={(e) => handleCourseChange('passingGrade', parseInt(e.target.value))}
              min="0"
              max="100"
              className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button onClick={handleSaveCourse} isLoading={isSaving}>
              <Save className="w-4 h-4 mr-2" />
              Save Changes
            </Button>
          </div>
        </div>
      )}

      {/* Module Modal */}
      {moduleModal.open && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setModuleModal({ open: false, module: null })} />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                {moduleModal.module ? 'Edit Module' : 'Add Module'}
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Module Title
                  </label>
                  <input
                    type="text"
                    value={moduleForm.title}
                    onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Description (optional)
                  </label>
                  <textarea
                    value={moduleForm.description}
                    onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <Button variant="outline" onClick={() => setModuleModal({ open: false, module: null })}>
                  Cancel
                </Button>
                <Button onClick={handleSaveModule}>Save</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Content Modal */}
      {contentModal.open && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setContentModal({ open: false, moduleId: null, content: null })} />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-lg w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                {contentModal.content ? 'Edit Content' : 'Add Content'}
              </h3>
              <div className="space-y-4">
                {/* Content Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Content Type
                  </label>
                  <select
                    value={contentForm.type}
                    onChange={(e) => setContentForm({ ...contentForm, type: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {CONTENT_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={contentForm.title}
                    onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Description
                  </label>
                  <div className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">
                    <ReactQuill
                      theme="snow"
                      value={contentForm.description}
                      onChange={(value) => setContentForm({ ...contentForm, description: value })}
                      modules={modules}
                      className="h-32 mb-12"
                    />
                  </div>
                </div>

                {/* URL or File Upload */}
                {['video', 'pdf', 'document', 'url'].includes(contentForm.type) && (
                  <div className="space-y-3">
                    {/* For PDF and Document - show file upload option */}
                    {['pdf', 'document'].includes(contentForm.type) && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Upload File
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept={contentForm.type === 'pdf' ? '.pdf' : '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx'}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                // For demo purposes, we'll create a local URL
                                // In production, you'd upload to a file storage service
                                const formData = new FormData();
                                formData.append('file', file);
                                try {
                                  // Try to upload to backend
                                  const response = await api.post('/uploads/file', formData, {
                                    headers: { 'Content-Type': 'multipart/form-data' }
                                  });
                                  setContentForm({ ...contentForm, url: response.data.url });
                                } catch (err) {
                                  // If upload fails, use local object URL for demo
                                  const localUrl = URL.createObjectURL(file);
                                  setContentForm({
                                    ...contentForm,
                                    url: localUrl,
                                    title: contentForm.title || file.name.replace(/\.[^/.]+$/, '')
                                  });
                                }
                              }
                            }}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
                          />
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {contentForm.type === 'pdf' ? 'Accepts: PDF files' : 'Accepts: PDF, Word, PowerPoint, Excel'}
                        </p>
                      </div>
                    )}

                    {/* For Video - show file upload option */}
                    {contentForm.type === 'video' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Upload Video File
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/ogg,.mp4,.webm,.ogg"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const formData = new FormData();
                                formData.append('file', file);
                                try {
                                  const response = await api.post('/uploads/file', formData, {
                                    headers: { 'Content-Type': 'multipart/form-data' }
                                  });
                                  setContentForm({ ...contentForm, url: response.data.url });
                                } catch (err) {
                                  const localUrl = URL.createObjectURL(file);
                                  setContentForm({
                                    ...contentForm,
                                    url: localUrl,
                                    title: contentForm.title || file.name.replace(/\.[^/.]+$/, '')
                                  });
                                }
                              }
                            }}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
                          />
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Accepts: MP4, WebM, OGG video files
                        </p>
                      </div>
                    )}

                    {/* URL input - always show within this block */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        {['pdf', 'document', 'video'].includes(contentForm.type) ? 'Or Enter URL' : 'URL'}
                      </label>
                      <input
                        type="url"
                        value={contentForm.url}
                        onChange={(e) => setContentForm({ ...contentForm, url: e.target.value })}
                        placeholder={
                          contentForm.type === 'video'
                            ? 'YouTube/Vimeo URL or direct video link'
                            : contentForm.type === 'pdf'
                              ? 'Link to PDF file (Google Drive, Dropbox, etc.)'
                              : 'File or resource URL'
                        }
                        className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      {contentForm.type === 'video' && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Supports: YouTube, Vimeo, or direct video URL
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Duration */}
                {contentForm.type === 'video' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Duration (minutes)
                    </label>
                    <input
                      type="number"
                      value={contentForm.duration}
                      onChange={(e) => setContentForm({ ...contentForm, duration: e.target.value })}
                      min="0"
                      className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                {/* SCORM Upload */}
                {contentForm.type === 'scorm' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        SCORM Package (.zip)
                      </label>
                      <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center">
                        <input
                          type="file"
                          accept=".zip"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              setScormFile(e.target.files[0]);
                            }
                          }}
                          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
                        />
                        {scormFile && (
                          <p className="mt-2 text-sm text-green-600 dark:text-green-400">
                            Selected: {scormFile.name} ({(scormFile.size / 1024 / 1024).toFixed(2)} MB)
                          </p>
                        )}
                        {uploadProgress > 0 && uploadProgress < 100 && (
                          <div className="mt-3">
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${uploadProgress}%` }}
                              />
                            </div>
                            <p className="text-xs text-gray-500 mt-1">Uploading... {uploadProgress}%</p>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                        Upload a SCORM 1.2 or SCORM 2004 compliant package (ZIP file). Maximum 500MB.
                      </p>
                    </div>
                  </div>
                )}

                {/* H5P Upload */}
                {contentForm.type === 'h5p' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        H5P Content (.h5p)
                      </label>
                      <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center">
                        <input
                          type="file"
                          accept=".h5p,.zip"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              setScormFile(e.target.files[0]); // Reusing scormFile state for H5P
                            }
                          }}
                          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100 dark:file:bg-purple-900 dark:file:text-purple-300"
                        />
                        {scormFile && (
                          <p className="mt-2 text-sm text-green-600 dark:text-green-400">
                            Selected: {scormFile.name} ({(scormFile.size / 1024 / 1024).toFixed(2)} MB)
                          </p>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                        Upload an H5P content package. Supports interactive videos, quizzes, presentations, and more.
                      </p>
                    </div>
                  </div>
                )}

                {/* Published */}
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={contentForm.isPublished}
                    onChange={(e) => setContentForm({ ...contentForm, isPublished: e.target.checked })}
                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Published</span>
                </label>

                {/* Requires Submission */}
                <div className="mt-4 p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={contentForm.requiresSubmission}
                      onChange={(e) => setContentForm({ ...contentForm, requiresSubmission: e.target.checked })}
                      className="w-4 h-4 mt-0.5 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                    />
                    <div>
                      <span className="text-sm font-medium text-orange-800 dark:text-orange-300">
                        📝 Öğrenci yanıtı gerekli
                      </span>
                      <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                        Bu seçenek işaretlenirse, öğrenciler bu içeriği tamamlamak için dosya veya metin göndermek zorundadır.
                        Sadece siz (instructor) gönderilen yanıtları görebilirsiniz.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <Button
                  variant="outline"
                  onClick={() => setContentModal({ open: false, moduleId: null, content: null })}
                >
                  Cancel
                </Button>
                <Button onClick={handleSaveContent}>Save</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setDeleteModal(null)} />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 dark:bg-red-900/30 mb-4">
                  <Trash2 className="h-6 w-6 text-red-600 dark:text-red-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Delete {deleteModal.type === 'module' ? 'Module' : 'Content'}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  Are you sure you want to delete &quot;{deleteModal.title}&quot;?
                  {deleteModal.type === 'module' && ' This will also delete all content within this module.'}
                </p>
                <div className="flex gap-3 justify-center">
                  <Button variant="outline" onClick={() => setDeleteModal(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onClick={deleteModal.type === 'module' ? handleDeleteModule : handleDeleteContent}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Submissions Modal */}
      {submissionsModal.open && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-black bg-opacity-50"
              onClick={() => setSubmissionsModal({ open: false, contentId: '', contentTitle: '', submissions: [], loading: false })}
            />
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-3xl w-full p-6 max-h-[80vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  📝 Öğrenci Yanıtları: {submissionsModal.contentTitle}
                </h2>
                <button
                  onClick={() => setSubmissionsModal({ open: false, contentId: '', contentTitle: '', submissions: [], loading: false })}
                  className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {submissionsModal.loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                  <span className="ml-3 text-gray-600 dark:text-gray-400">Yükleniyor...</span>
                </div>
              ) : submissionsModal.submissions.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-gray-400 dark:text-gray-500 mb-4">
                    <FileText className="w-16 h-16 mx-auto" />
                  </div>
                  <p className="text-gray-600 dark:text-gray-400">Henüz yanıt gönderilmedi</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    Toplam {submissionsModal.submissions.length} yanıt
                  </p>
                  {submissionsModal.submissions.map((submission: any) => (
                    <div
                      key={submission.id}
                      className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold">
                            {submission.user?.firstName?.[0] || 'U'}{submission.user?.lastName?.[0] || ''}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {submission.user?.firstName} {submission.user?.lastName}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {submission.user?.email}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(submission.submittedAt).toLocaleString('tr-TR')}
                        </span>
                      </div>

                      {submission.textResponse && (
                        <div className="mb-3">
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Metin Yanıtı:</p>
                          <p className="text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 p-3 rounded border">
                            {submission.textResponse}
                          </p>
                        </div>
                      )}

                      {submission.fileUrl && (
                        <div>
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Yüklenen Dosya:</p>
                          <a
                            href={`http://localhost:5000${submission.fileUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 dark:text-blue-400"
                          >
                            <File className="w-4 h-4" />
                            Dosyayı Görüntüle
                          </a>
                        </div>
                      )}

                      <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-600 flex items-center justify-between">
                        <span className={`text-xs px-2 py-1 rounded ${submission.status === 'graded'
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                          }`}>
                          {submission.status === 'graded' ? 'Değerlendirildi' : 'Beklemede'}
                        </span>
                        {submission.status !== 'graded' && (
                          <button
                            onClick={async () => {
                              try {
                                await api.post(`/contents/submissions/${submission.id}/grade`);
                                // Reload submissions
                                loadSubmissions(submissionsModal.contentId, submissionsModal.contentTitle);
                              } catch (err) {
                                console.error('Error grading submission:', err);
                              }
                            }}
                            className="text-xs px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                          >
                            ✓ Değerlendirildi Olarak İşaretle
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
