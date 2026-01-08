'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { questionApi, courseApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import QuestionPreview from '@/components/instructor/QuestionPreview';
import {
  ListChecks,
  CheckSquare,
  ToggleLeft,
  Type,
  FileText,
  PenLine,
  ArrowUpDown,
  Link2,
  Calculator,
  Upload,
  MousePointer2,
  Code,
  ArrowLeft,
  Plus,
  Trash2,
  Eye,
  GripVertical,
  X,
  Save,
  Info,
} from 'lucide-react';

// Question type definitions
const QUESTION_TYPES = [
  {
    value: 'multiple_choice',
    label: 'Multiple Choice',
    icon: ListChecks,
    description: 'Single correct answer from multiple options',
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
  },
  {
    value: 'multiple_select',
    label: 'Multiple Select',
    icon: CheckSquare,
    description: 'Multiple correct answers from options',
    color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
  },
  {
    value: 'true_false',
    label: 'True/False',
    icon: ToggleLeft,
    description: 'Simple true or false question',
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
  },
  {
    value: 'short_answer',
    label: 'Short Answer',
    icon: Type,
    description: 'Brief text response with correct answers',
    color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
  },
  {
    value: 'essay',
    label: 'Essay',
    icon: FileText,
    description: 'Long-form written response',
    color: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400'
  },
  {
    value: 'fill_blank',
    label: 'Fill in the Blank',
    icon: PenLine,
    description: 'Complete sentences with missing words',
    color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400'
  },
  {
    value: 'matching',
    label: 'Matching',
    icon: Link2,
    description: 'Match items from two columns',
    color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
  },
  {
    value: 'ordering',
    label: 'Ordering',
    icon: ArrowUpDown,
    description: 'Arrange items in correct sequence',
    color: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400'
  },
  {
    value: 'calculation',
    label: 'Calculation',
    icon: Calculator,
    description: 'Mathematical problem with formula',
    color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
  },
  {
    value: 'file_upload',
    label: 'File Upload',
    icon: Upload,
    description: 'Submit files as answer',
    color: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
  },
  {
    value: 'hotspot',
    label: 'Hotspot',
    icon: MousePointer2,
    description: 'Click on image regions',
    color: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400'
  },
  {
    value: 'code_runner',
    label: 'Code Runner',
    icon: Code,
    description: 'Write and execute code',
    color: 'bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400'
  },
];

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const PROGRAMMING_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
  { value: 'csharp', label: 'C#' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'php', label: 'PHP' },
  { value: 'sql', label: 'SQL' },
];

interface Course {
  id: string;
  title: string;
}

interface QuestionFormData {
  type: string;
  questionText: string;
  questionHtml: string;
  points: number;
  difficulty: string;
  tags: string[];
  explanation: string;
  categoryId: string;
  options: any;
  correctAnswer: any;
  metadata: any;
}

export default function CreateQuestionPage() {
  const router = useRouter();
  const { isLoading: authLoading, isInstructor } = useAuth();

  // Form state
  const [formData, setFormData] = useState<QuestionFormData>({
    type: '',
    questionText: '',
    questionHtml: '',
    points: 1,
    difficulty: 'medium',
    tags: [],
    explanation: '',
    categoryId: '',
    options: [],
    correctAnswer: null,
    metadata: {},
  });

  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tagInput, setTagInput] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  // Type-specific state
  const [mcOptions, setMcOptions] = useState([{ id: '1', text: '', isCorrect: false }]);
  const [tfAnswer, setTfAnswer] = useState<boolean | null>(null);
  const [shortAnswers, setShortAnswers] = useState<string[]>(['']);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [essayMaxWords, setEssayMaxWords] = useState(500);
  const [essayRubric, setEssayRubric] = useState('');
  const [fillBlanks, setFillBlanks] = useState<{ blank: string; answers: string[] }[]>([]);
  const [matchingPairs, setMatchingPairs] = useState([{ id: '1', left: '', right: '' }]);
  const [orderingItems, setOrderingItems] = useState([{ id: '1', text: '' }]);
  const [calcFormula, setCalcFormula] = useState('');
  const [calcVariables, setCalcVariables] = useState<{ name: string; min: number; max: number }[]>([]);
  const [calcTolerance, setCalcTolerance] = useState(0);
  const [fileTypes, setFileTypes] = useState<string[]>(['pdf', 'doc', 'docx']);
  const [maxFileSize, setMaxFileSize] = useState(10);
  const [hotspotImage, setHotspotImage] = useState('');
  const [hotspotRegions, setHotspotRegions] = useState<{ x: number; y: number; width: number; height: number }[]>([]);
  const [codeLanguage, setCodeLanguage] = useState('javascript');
  const [starterCode, setStarterCode] = useState('');
  const [testCases, setTestCases] = useState<{ input: string; expectedOutput: string }[]>([{ input: '', expectedOutput: '' }]);

  // Fetch courses
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const response = await courseApi.getMyCourses().catch(() => ({ data: { courses: [] } }));
        setCourses(response.data.courses || response.data || []);
      } catch (err) {
        console.error('Failed to fetch courses:', err);
      }
    };

    if (!authLoading && isInstructor) {
      fetchCourses();
    }
  }, [authLoading, isInstructor]);

  // Redirect if not instructor
  useEffect(() => {
    if (!authLoading && !isInstructor) {
      router.push('/dashboard');
    }
  }, [authLoading, isInstructor, router]);

  // Handle form field changes
  const handleChange = (field: keyof QuestionFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Handle tag input
  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      handleChange('tags', [...formData.tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    handleChange('tags', formData.tags.filter(t => t !== tag));
  };

  // MC options handlers
  const addMcOption = () => {
    setMcOptions(prev => [...prev, { id: Date.now().toString(), text: '', isCorrect: false }]);
  };

  const removeMcOption = (id: string) => {
    if (mcOptions.length > 1) {
      setMcOptions(prev => prev.filter(opt => opt.id !== id));
    }
  };

  const updateMcOption = (id: string, field: 'text' | 'isCorrect', value: any) => {
    setMcOptions(prev => prev.map(opt => {
      if (opt.id === id) {
        if (field === 'isCorrect' && formData.type === 'multiple_choice') {
          // For single choice, only one can be correct
          return { ...opt, isCorrect: true };
        }
        return { ...opt, [field]: value };
      }
      if (field === 'isCorrect' && formData.type === 'multiple_choice' && value) {
        return { ...opt, isCorrect: false };
      }
      return opt;
    }));
  };

  // Short answer handlers
  const addShortAnswer = () => {
    setShortAnswers(prev => [...prev, '']);
  };

  const removeShortAnswer = (index: number) => {
    if (shortAnswers.length > 1) {
      setShortAnswers(prev => prev.filter((_, i) => i !== index));
    }
  };

  // Matching pairs handlers
  const addMatchingPair = () => {
    setMatchingPairs(prev => [...prev, { id: Date.now().toString(), left: '', right: '' }]);
  };

  const removeMatchingPair = (id: string) => {
    if (matchingPairs.length > 1) {
      setMatchingPairs(prev => prev.filter(pair => pair.id !== id));
    }
  };

  // Ordering items handlers
  const addOrderingItem = () => {
    setOrderingItems(prev => [...prev, { id: Date.now().toString(), text: '' }]);
  };

  const removeOrderingItem = (id: string) => {
    if (orderingItems.length > 1) {
      setOrderingItems(prev => prev.filter(item => item.id !== id));
    }
  };

  // Calculation variables handlers
  const addCalcVariable = () => {
    setCalcVariables(prev => [...prev, { name: '', min: 0, max: 100 }]);
  };

  const removeCalcVariable = (index: number) => {
    setCalcVariables(prev => prev.filter((_, i) => i !== index));
  };

  // Test cases handlers
  const addTestCase = () => {
    setTestCases(prev => [...prev, { input: '', expectedOutput: '' }]);
  };

  const removeTestCase = (index: number) => {
    if (testCases.length > 1) {
      setTestCases(prev => prev.filter((_, i) => i !== index));
    }
  };

  // Parse fill in the blank text
  const parseFillBlanks = (text: string) => {
    const blankRegex = /\{blank\}/g;
    const matches = text.match(blankRegex);
    if (matches) {
      const newBlanks = matches.map((_, index) => ({
        blank: `blank_${index + 1}`,
        answers: fillBlanks[index]?.answers || ['']
      }));
      setFillBlanks(newBlanks);
    } else {
      setFillBlanks([]);
    }
  };

  // Build question data for submission
  const buildQuestionData = () => {
    const data: any = {
      type: formData.type,
      questionText: formData.questionText,
      questionHtml: formData.questionHtml || formData.questionText,
      points: Number(formData.points),
      difficulty: formData.difficulty,
      tags: formData.tags,
      explanation: formData.explanation,
      categoryId: formData.categoryId || undefined,
      options: [],
      correctAnswer: null,
      metadata: {},
    };

    switch (formData.type) {
      case 'multiple_choice':
      case 'multiple_select':
        data.options = mcOptions.map(opt => ({ id: opt.id, text: opt.text }));
        data.correctAnswer = formData.type === 'multiple_choice'
          ? mcOptions.find(opt => opt.isCorrect)?.id || null
          : mcOptions.filter(opt => opt.isCorrect).map(opt => opt.id);
        break;

      case 'true_false':
        data.options = [
          { id: 'true', text: 'True' },
          { id: 'false', text: 'False' }
        ];
        data.correctAnswer = tfAnswer;
        break;

      case 'short_answer':
        data.correctAnswer = shortAnswers.filter(a => a.trim());
        data.metadata = { caseSensitive };
        break;

      case 'essay':
        data.metadata = { maxWords: essayMaxWords, rubric: essayRubric };
        data.correctAnswer = null; // Manual grading
        break;

      case 'fill_blank':
        data.correctAnswer = fillBlanks.reduce((acc, blank) => {
          acc[blank.blank] = blank.answers.filter(a => a.trim());
          return acc;
        }, {} as Record<string, string[]>);
        break;

      case 'matching':
        data.options = {
          left: matchingPairs.map(p => ({ id: p.id, text: p.left })),
          right: matchingPairs.map(p => ({ id: p.id, text: p.right }))
        };
        data.correctAnswer = matchingPairs.reduce((acc, p) => {
          acc[p.id] = p.id;
          return acc;
        }, {} as Record<string, string>);
        break;

      case 'ordering':
        data.options = orderingItems.map((item, index) => ({
          id: item.id,
          text: item.text,
          correctPosition: index + 1
        }));
        data.correctAnswer = orderingItems.map(item => item.id);
        break;

      case 'calculation':
        data.metadata = {
          formula: calcFormula,
          variables: calcVariables,
          tolerance: calcTolerance
        };
        // Correct answer is calculated based on formula
        data.correctAnswer = { formula: calcFormula, tolerance: calcTolerance };
        break;

      case 'file_upload':
        data.metadata = {
          allowedTypes: fileTypes,
          maxSizeMB: maxFileSize
        };
        data.correctAnswer = null; // Manual grading
        break;

      case 'hotspot':
        data.metadata = {
          imageUrl: hotspotImage,
          regions: hotspotRegions
        };
        data.correctAnswer = hotspotRegions;
        break;

      case 'code_runner':
        data.metadata = {
          language: codeLanguage,
          starterCode,
          testCases
        };
        data.correctAnswer = testCases;
        break;
    }

    return data;
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.type) {
      newErrors.type = 'Please select a question type';
    }
    if (!formData.questionText.trim()) {
      newErrors.questionText = 'Question text is required';
    }
    if (formData.points <= 0) {
      newErrors.points = 'Points must be greater than 0';
    }

    // Type-specific validation
    switch (formData.type) {
      case 'multiple_choice':
      case 'multiple_select':
        if (mcOptions.filter(opt => opt.text.trim()).length < 2) {
          newErrors.options = 'At least 2 options are required';
        }
        if (!mcOptions.some(opt => opt.isCorrect)) {
          newErrors.correctAnswer = 'Please select at least one correct answer';
        }
        break;

      case 'true_false':
        if (tfAnswer === null) {
          newErrors.correctAnswer = 'Please select the correct answer';
        }
        break;

      case 'short_answer':
        if (!shortAnswers.some(a => a.trim())) {
          newErrors.correctAnswer = 'At least one correct answer is required';
        }
        break;

      case 'fill_blank':
        if (!formData.questionText.includes('{blank}')) {
          newErrors.questionText = 'Question must contain at least one {blank} placeholder';
        }
        if (fillBlanks.some(b => !b.answers.some(a => a.trim()))) {
          newErrors.correctAnswer = 'All blanks must have at least one correct answer';
        }
        break;

      case 'matching':
        if (matchingPairs.filter(p => p.left.trim() && p.right.trim()).length < 2) {
          newErrors.options = 'At least 2 matching pairs are required';
        }
        break;

      case 'ordering':
        if (orderingItems.filter(item => item.text.trim()).length < 2) {
          newErrors.options = 'At least 2 items are required for ordering';
        }
        break;

      case 'calculation':
        if (!calcFormula.trim()) {
          newErrors.formula = 'Formula is required';
        }
        break;

      case 'code_runner':
        if (!testCases.some(tc => tc.expectedOutput.trim())) {
          newErrors.testCases = 'At least one test case with expected output is required';
        }
        break;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit form
  const handleSubmit = async (publish: boolean = true) => {
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      const questionData = buildQuestionData();
      questionData.isPublished = publish;

      await questionApi.create(questionData);
      router.push('/instructor/questions');
    } catch (err: any) {
      console.error('Failed to create question:', err);
      setErrors({ submit: err.response?.data?.message || 'Failed to create question' });
    } finally {
      setIsSaving(false);
    }
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Access denied
  if (!isInstructor) {
    return null;
  }

  // Get question type info
  const selectedType = QUESTION_TYPES.find(t => t.value === formData.type);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/instructor/questions"
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create Question</h1>
          <p className="text-gray-600 dark:text-gray-400">Add a new question to your question bank</p>
        </div>
      </div>

      {/* Error Display */}
      {errors.submit && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-600 dark:text-red-400">{errors.submit}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Question Type Selector */}
          {!formData.type ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Select Question Type</h2>
              {errors.type && <p className="text-red-500 text-sm mb-4">{errors.type}</p>}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {QUESTION_TYPES.map((type) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      onClick={() => handleChange('type', type.value)}
                      className="flex flex-col items-center p-4 rounded-lg border-2 border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-400 transition-colors text-center group"
                    >
                      <div className={`p-3 rounded-lg ${type.color} mb-2 group-hover:scale-110 transition-transform`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{type.label}</span>
                      <span className="text-xs text-gray-500 dark:text-gray-400 mt-1">{type.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {/* Selected Type Header */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {selectedType && (
                      <>
                        <div className={`p-2 rounded-lg ${selectedType.color}`}>
                          <selectedType.icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-medium text-gray-900 dark:text-white">{selectedType.label}</h3>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{selectedType.description}</p>
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    onClick={() => handleChange('type', '')}
                    className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Change Type
                  </button>
                </div>
              </div>

              {/* Question Text */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Question Text</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Question *
                      {formData.type === 'fill_blank' && (
                        <span className="text-gray-500 font-normal ml-2">
                          (Use {'{blank}'} for blanks)
                        </span>
                      )}
                    </label>
                    <textarea
                      value={formData.questionText}
                      onChange={(e) => {
                        handleChange('questionText', e.target.value);
                        if (formData.type === 'fill_blank') {
                          parseFillBlanks(e.target.value);
                        }
                      }}
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder={formData.type === 'fill_blank' ? 'The capital of France is {blank}.' : 'Enter your question here...'}
                    />
                    {errors.questionText && <p className="text-red-500 text-sm mt-1">{errors.questionText}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Explanation (shown after answering)
                    </label>
                    <textarea
                      value={formData.explanation}
                      onChange={(e) => handleChange('explanation', e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Explain the correct answer..."
                    />
                  </div>
                </div>
              </div>

              {/* Type-Specific Fields */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Answer Options</h2>

                {/* Multiple Choice / Multiple Select */}
                {(formData.type === 'multiple_choice' || formData.type === 'multiple_select') && (
                  <div className="space-y-3">
                    {errors.options && <p className="text-red-500 text-sm">{errors.options}</p>}
                    {errors.correctAnswer && <p className="text-red-500 text-sm">{errors.correctAnswer}</p>}
                    {mcOptions.map((option, index) => (
                      <div key={option.id} className="flex items-center gap-3">
                        <input
                          type={formData.type === 'multiple_choice' ? 'radio' : 'checkbox'}
                          name="correctAnswer"
                          checked={option.isCorrect}
                          onChange={(e) => updateMcOption(option.id, 'isCorrect', e.target.checked)}
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          value={option.text}
                          onChange={(e) => updateMcOption(option.id, 'text', e.target.value)}
                          className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder={`Option ${index + 1}`}
                        />
                        <button
                          onClick={() => removeMcOption(option.id)}
                          className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                          disabled={mcOptions.length === 1}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={addMcOption}
                      className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Plus className="w-4 h-4" />
                      Add Option
                    </button>
                  </div>
                )}

                {/* True/False */}
                {formData.type === 'true_false' && (
                  <div className="space-y-3">
                    {errors.correctAnswer && <p className="text-red-500 text-sm">{errors.correctAnswer}</p>}
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="tfAnswer"
                          checked={tfAnswer === true}
                          onChange={() => setTfAnswer(true)}
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-gray-700 dark:text-gray-300">True</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="tfAnswer"
                          checked={tfAnswer === false}
                          onChange={() => setTfAnswer(false)}
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-gray-700 dark:text-gray-300">False</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* Short Answer */}
                {formData.type === 'short_answer' && (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Enter acceptable answers. Any of these will be marked correct.
                    </p>
                    {errors.correctAnswer && <p className="text-red-500 text-sm">{errors.correctAnswer}</p>}
                    {shortAnswers.map((answer, index) => (
                      <div key={index} className="flex items-center gap-3">
                        <input
                          type="text"
                          value={answer}
                          onChange={(e) => {
                            const newAnswers = [...shortAnswers];
                            newAnswers[index] = e.target.value;
                            setShortAnswers(newAnswers);
                          }}
                          className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder={`Correct answer ${index + 1}`}
                        />
                        <button
                          onClick={() => removeShortAnswer(index)}
                          className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                          disabled={shortAnswers.length === 1}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between">
                      <button
                        onClick={addShortAnswer}
                        className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <Plus className="w-4 h-4" />
                        Add Alternative Answer
                      </button>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={caseSensitive}
                          onChange={(e) => setCaseSensitive(e.target.checked)}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-600 dark:text-gray-400">Case sensitive</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* Essay */}
                {formData.type === 'essay' && (
                  <div className="space-y-4">
                    <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                          Essay questions require manual grading by the instructor.
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Maximum Words
                      </label>
                      <input
                        type="number"
                        value={essayMaxWords}
                        onChange={(e) => setEssayMaxWords(Number(e.target.value))}
                        min={50}
                        className="w-32 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Grading Rubric (optional)
                      </label>
                      <textarea
                        value={essayRubric}
                        onChange={(e) => setEssayRubric(e.target.value)}
                        rows={4}
                        className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter grading criteria..."
                      />
                    </div>
                  </div>
                )}

                {/* Fill in the Blank */}
                {formData.type === 'fill_blank' && (
                  <div className="space-y-4">
                    {errors.correctAnswer && <p className="text-red-500 text-sm">{errors.correctAnswer}</p>}
                    {fillBlanks.length === 0 ? (
                      <p className="text-gray-500 dark:text-gray-400 text-sm">
                        Add {'{blank}'} placeholders in your question to create blanks.
                      </p>
                    ) : (
                      fillBlanks.map((blank, blankIndex) => (
                        <div key={blank.blank} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Blank {blankIndex + 1} Answers
                          </h4>
                          <div className="space-y-2">
                            {blank.answers.map((answer, ansIndex) => (
                              <div key={ansIndex} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={answer}
                                  onChange={(e) => {
                                    const newBlanks = [...fillBlanks];
                                    newBlanks[blankIndex].answers[ansIndex] = e.target.value;
                                    setFillBlanks(newBlanks);
                                  }}
                                  className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  placeholder={`Answer ${ansIndex + 1}`}
                                />
                                <button
                                  onClick={() => {
                                    if (blank.answers.length > 1) {
                                      const newBlanks = [...fillBlanks];
                                      newBlanks[blankIndex].answers = blank.answers.filter((_, i) => i !== ansIndex);
                                      setFillBlanks(newBlanks);
                                    }
                                  }}
                                  className="p-2 text-gray-400 hover:text-red-500"
                                  disabled={blank.answers.length === 1}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() => {
                                const newBlanks = [...fillBlanks];
                                newBlanks[blankIndex].answers.push('');
                                setFillBlanks(newBlanks);
                              }}
                              className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              Add alternative answer
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Matching */}
                {formData.type === 'matching' && (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Create matching pairs. Items will be shuffled for students.
                    </p>
                    {errors.options && <p className="text-red-500 text-sm">{errors.options}</p>}
                    <div className="grid grid-cols-2 gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                      <span>Left Items</span>
                      <span>Right Items (Matches)</span>
                    </div>
                    {matchingPairs.map((pair, index) => (
                      <div key={pair.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={pair.left}
                          onChange={(e) => {
                            const newPairs = [...matchingPairs];
                            newPairs[index].left = e.target.value;
                            setMatchingPairs(newPairs);
                          }}
                          className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Left item"
                        />
                        <Link2 className="w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={pair.right}
                          onChange={(e) => {
                            const newPairs = [...matchingPairs];
                            newPairs[index].right = e.target.value;
                            setMatchingPairs(newPairs);
                          }}
                          className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Right item"
                        />
                        <button
                          onClick={() => removeMatchingPair(pair.id)}
                          className="p-2 text-gray-400 hover:text-red-500"
                          disabled={matchingPairs.length === 1}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={addMatchingPair}
                      className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Plus className="w-4 h-4" />
                      Add Pair
                    </button>
                  </div>
                )}

                {/* Ordering */}
                {formData.type === 'ordering' && (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Enter items in the correct order. They will be shuffled for students.
                    </p>
                    {errors.options && <p className="text-red-500 text-sm">{errors.options}</p>}
                    {orderingItems.map((item, index) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <span className="w-6 text-center text-sm text-gray-500">{index + 1}.</span>
                        <GripVertical className="w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) => {
                            const newItems = [...orderingItems];
                            newItems[index].text = e.target.value;
                            setOrderingItems(newItems);
                          }}
                          className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder={`Item ${index + 1}`}
                        />
                        <button
                          onClick={() => removeOrderingItem(item.id)}
                          className="p-2 text-gray-400 hover:text-red-500"
                          disabled={orderingItems.length === 1}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={addOrderingItem}
                      className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Plus className="w-4 h-4" />
                      Add Item
                    </button>
                  </div>
                )}

                {/* Calculation */}
                {formData.type === 'calculation' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Formula (use variable names like x, y, etc.)
                      </label>
                      <input
                        type="text"
                        value={calcFormula}
                        onChange={(e) => setCalcFormula(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="x + y * 2"
                      />
                      {errors.formula && <p className="text-red-500 text-sm mt-1">{errors.formula}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Variables (random values will be generated)
                      </label>
                      {calcVariables.map((variable, index) => (
                        <div key={index} className="flex items-center gap-2 mb-2">
                          <input
                            type="text"
                            value={variable.name}
                            onChange={(e) => {
                              const newVars = [...calcVariables];
                              newVars[index].name = e.target.value;
                              setCalcVariables(newVars);
                            }}
                            className="w-20 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="x"
                          />
                          <span className="text-gray-500">Min:</span>
                          <input
                            type="number"
                            value={variable.min}
                            onChange={(e) => {
                              const newVars = [...calcVariables];
                              newVars[index].min = Number(e.target.value);
                              setCalcVariables(newVars);
                            }}
                            className="w-20 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <span className="text-gray-500">Max:</span>
                          <input
                            type="number"
                            value={variable.max}
                            onChange={(e) => {
                              const newVars = [...calcVariables];
                              newVars[index].max = Number(e.target.value);
                              setCalcVariables(newVars);
                            }}
                            className="w-20 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <button
                            onClick={() => removeCalcVariable(index)}
                            className="p-2 text-gray-400 hover:text-red-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <button
                        onClick={addCalcVariable}
                        className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Add Variable
                      </button>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Tolerance (+/-)
                      </label>
                      <input
                        type="number"
                        value={calcTolerance}
                        onChange={(e) => setCalcTolerance(Number(e.target.value))}
                        min={0}
                        step={0.01}
                        className="w-32 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}

                {/* File Upload */}
                {formData.type === 'file_upload' && (
                  <div className="space-y-4">
                    <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                          File upload questions require manual grading.
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Allowed File Types
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {['pdf', 'doc', 'docx', 'txt', 'png', 'jpg', 'jpeg', 'zip'].map((type) => (
                          <label key={type} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={fileTypes.includes(type)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setFileTypes(prev => [...prev, type]);
                                } else {
                                  setFileTypes(prev => prev.filter(t => t !== type));
                                }
                              }}
                              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-600 dark:text-gray-400">.{type}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Maximum File Size (MB)
                      </label>
                      <input
                        type="number"
                        value={maxFileSize}
                        onChange={(e) => setMaxFileSize(Number(e.target.value))}
                        min={1}
                        max={100}
                        className="w-32 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}

                {/* Hotspot */}
                {formData.type === 'hotspot' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Image URL
                      </label>
                      <input
                        type="url"
                        value={hotspotImage}
                        onChange={(e) => setHotspotImage(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="https://example.com/image.jpg"
                      />
                    </div>
                    {hotspotImage && (
                      <div className="space-y-2">
                        <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden select-none inline-block">
                          <img
                            src={hotspotImage}
                            alt="Hotspot"
                            className="max-w-full cursor-crosshair"
                            style={{ maxHeight: '500px' }}
                            draggable={false}
                            onClick={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const x = e.clientX - rect.left;
                              const y = e.clientY - rect.top;

                              // Add a 40x40 box centered at click
                              const newRegion = {
                                x: Math.max(0, x - 20),
                                y: Math.max(0, y - 20),
                                width: 40,
                                height: 40
                              };
                              setHotspotRegions([...hotspotRegions, newRegion]);
                            }}
                          />
                          {hotspotRegions.map((region, index) => (
                            <div
                              key={index}
                              className="absolute border-2 border-red-500 bg-red-500/20"
                              style={{
                                left: region.x,
                                top: region.y,
                                width: region.width,
                                height: region.height,
                              }}
                            >
                              <div className="absolute -top-6 -right-6">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setHotspotRegions(hotspotRegions.filter((_, i) => i !== index));
                                  }}
                                  className="p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Click on the image to add target regions.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Code Runner */}
                {formData.type === 'code_runner' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Programming Language
                      </label>
                      <select
                        value={codeLanguage}
                        onChange={(e) => setCodeLanguage(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {PROGRAMMING_LANGUAGES.map((lang) => (
                          <option key={lang.value} value={lang.value}>{lang.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Starter Code (optional)
                      </label>
                      <textarea
                        value={starterCode}
                        onChange={(e) => setStarterCode(e.target.value)}
                        rows={6}
                        className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="// Write your starter code here..."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Test Cases
                      </label>
                      {errors.testCases && <p className="text-red-500 text-sm mb-2">{errors.testCases}</p>}
                      {testCases.map((testCase, index) => (
                        <div key={index} className="flex gap-2 mb-2">
                          <div className="flex-1">
                            <input
                              type="text"
                              value={testCase.input}
                              onChange={(e) => {
                                const newCases = [...testCases];
                                newCases[index].input = e.target.value;
                                setTestCases(newCases);
                              }}
                              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Input"
                            />
                          </div>
                          <div className="flex-1">
                            <input
                              type="text"
                              value={testCase.expectedOutput}
                              onChange={(e) => {
                                const newCases = [...testCases];
                                newCases[index].expectedOutput = e.target.value;
                                setTestCases(newCases);
                              }}
                              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Expected Output"
                            />
                          </div>
                          <button
                            onClick={() => removeTestCase(index)}
                            className="p-2 text-gray-400 hover:text-red-500"
                            disabled={testCases.length === 1}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <button
                        onClick={addTestCase}
                        className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Add Test Case
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Settings Card */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Settings</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Points *
                </label>
                <input
                  type="number"
                  value={formData.points}
                  onChange={(e) => handleChange('points', Number(e.target.value))}
                  min={0.5}
                  step={0.5}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {errors.points && <p className="text-red-500 text-sm mt-1">{errors.points}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Difficulty
                </label>
                <select
                  value={formData.difficulty}
                  onChange={(e) => handleChange('difficulty', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DIFFICULTY_OPTIONS.map((diff) => (
                    <option key={diff.value} value={diff.value}>{diff.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Course (optional)
                </label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => handleChange('categoryId', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">No specific course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Tags
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {formData.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 text-sm rounded-full"
                    >
                      {tag}
                      <button
                        onClick={() => handleRemoveTag(tag)}
                        className="ml-1 hover:text-blue-600"
                      >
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
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Add tag..."
                  />
                  <button
                    onClick={handleAddTag}
                    className="px-3 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Preview Card */}
          {formData.type && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Preview</h2>
                <button
                  onClick={() => setShowPreview(true)}
                  className="text-sm text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  <Eye className="w-4 h-4" />
                  Full Preview
                </button>
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400 line-clamp-4">
                {formData.questionText || 'Enter question text to see preview...'}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="space-y-3">
              <Button
                variant="primary"
                className="w-full"
                onClick={() => handleSubmit(true)}
                isLoading={isSaving}
                disabled={!formData.type}
              >
                <Save className="w-4 h-4 mr-2" />
                Save & Publish
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => handleSubmit(false)}
                isLoading={isSaving}
                disabled={!formData.type}
              >
                Save as Draft
              </Button>
              <Link
                href="/instructor/questions"
                className="block w-full text-center px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                Cancel
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Full Preview Modal */}
      {showPreview && formData.type && (
        <QuestionPreview
          question={{
            id: 'preview',
            ...buildQuestionData(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            usageCount: 0,
            isPublished: true,
          }}
          onClose={() => setShowPreview(false)}
          showCorrectAnswer={true}
        />
      )}
    </div>
  );
}
