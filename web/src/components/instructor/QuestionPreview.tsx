'use client';

import React from 'react';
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
  X,
  CheckCircle,
  Circle,
  Hash,
  Tag,
  Clock,
  BarChart3,
} from 'lucide-react';

// Question type definitions
const QUESTION_TYPES: Record<string, { label: string; icon: any; color: string }> = {
  multiple_choice: {
    label: 'Multiple Choice',
    icon: ListChecks,
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
  },
  multiple_select: {
    label: 'Multiple Select',
    icon: CheckSquare,
    color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
  },
  true_false: {
    label: 'True/False',
    icon: ToggleLeft,
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
  },
  short_answer: {
    label: 'Short Answer',
    icon: Type,
    color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
  },
  essay: {
    label: 'Essay',
    icon: FileText,
    color: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400'
  },
  fill_blank: {
    label: 'Fill in the Blank',
    icon: PenLine,
    color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400'
  },
  matching: {
    label: 'Matching',
    icon: Link2,
    color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
  },
  ordering: {
    label: 'Ordering',
    icon: ArrowUpDown,
    color: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400'
  },
  calculation: {
    label: 'Calculation',
    icon: Calculator,
    color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
  },
  file_upload: {
    label: 'File Upload',
    icon: Upload,
    color: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
  },
  hotspot: {
    label: 'Hotspot',
    icon: MousePointer2,
    color: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400'
  },
  code_runner: {
    label: 'Code Runner',
    icon: Code,
    color: 'bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400'
  },
};

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  hard: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

interface Question {
  id: string;
  type: string;
  questionText: string;
  questionHtml?: string;
  difficulty: string;
  points: number;
  options: any;
  correctAnswer: any;
  explanation?: string;
  tags?: string[];
  isPublished?: boolean;
  usageCount?: number;
  metadata?: any;
  createdAt?: string;
  updatedAt?: string;
}

interface QuestionPreviewProps {
  question: Question;
  onClose: () => void;
  showCorrectAnswer?: boolean;
}

export default function QuestionPreview({ question, onClose, showCorrectAnswer = false }: QuestionPreviewProps) {
  const typeInfo = QUESTION_TYPES[question.type] || {
    label: question.type,
    icon: FileText,
    color: 'bg-gray-100 text-gray-700'
  };
  const TypeIcon = typeInfo.icon;
  const difficultyColor = DIFFICULTY_COLORS[question.difficulty] || DIFFICULTY_COLORS.medium;

  // Render options based on question type
  const renderOptions = () => {
    switch (question.type) {
      case 'multiple_choice':
      case 'multiple_select':
        if (!Array.isArray(question.options)) return null;
        return (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Options:</h4>
            {question.options.map((option: any, index: number) => {
              const optionId = option.id || option;
              const optionText = option.text || option;
              const isCorrect = question.type === 'multiple_choice'
                ? question.correctAnswer === optionId
                : Array.isArray(question.correctAnswer) && question.correctAnswer.includes(optionId);

              return (
                <div
                  key={index}
                  className={`flex items-center gap-3 p-3 rounded-lg border ${
                    showCorrectAnswer && isCorrect
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                      : 'border-gray-200 dark:border-gray-700'
                  }`}
                >
                  {question.type === 'multiple_choice' ? (
                    <Circle className={`w-5 h-5 ${showCorrectAnswer && isCorrect ? 'text-green-600' : 'text-gray-400'}`} />
                  ) : (
                    <CheckSquare className={`w-5 h-5 ${showCorrectAnswer && isCorrect ? 'text-green-600' : 'text-gray-400'}`} />
                  )}
                  <span className={`flex-1 ${showCorrectAnswer && isCorrect ? 'text-green-700 dark:text-green-300 font-medium' : 'text-gray-700 dark:text-gray-300'}`}>
                    {optionText}
                  </span>
                  {showCorrectAnswer && isCorrect && (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  )}
                </div>
              );
            })}
          </div>
        );

      case 'true_false':
        return (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Options:</h4>
            {['True', 'False'].map((option) => {
              const isCorrect = (question.correctAnswer === true && option === 'True') ||
                (question.correctAnswer === false && option === 'False');

              return (
                <div
                  key={option}
                  className={`flex items-center gap-3 p-3 rounded-lg border ${
                    showCorrectAnswer && isCorrect
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                      : 'border-gray-200 dark:border-gray-700'
                  }`}
                >
                  <Circle className={`w-5 h-5 ${showCorrectAnswer && isCorrect ? 'text-green-600' : 'text-gray-400'}`} />
                  <span className={`flex-1 ${showCorrectAnswer && isCorrect ? 'text-green-700 dark:text-green-300 font-medium' : 'text-gray-700 dark:text-gray-300'}`}>
                    {option}
                  </span>
                  {showCorrectAnswer && isCorrect && (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  )}
                </div>
              );
            })}
          </div>
        );

      case 'short_answer':
        return (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Answer Field:</h4>
            <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
              <input
                type="text"
                disabled
                placeholder="Student enters answer here..."
                className="w-full bg-transparent text-gray-500 dark:text-gray-400"
              />
            </div>
            {showCorrectAnswer && (
              <div className="mt-4">
                <h4 className="text-sm font-medium text-green-700 dark:text-green-300 mb-2">Correct Answer(s):</h4>
                <div className="flex flex-wrap gap-2">
                  {(Array.isArray(question.correctAnswer) ? question.correctAnswer : [question.correctAnswer])
                    .filter(Boolean)
                    .map((answer: string, index: number) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-sm"
                      >
                        {answer}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'essay':
        return (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Answer Field:</h4>
            <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
              <textarea
                disabled
                rows={4}
                placeholder="Student enters essay response here..."
                className="w-full bg-transparent text-gray-500 dark:text-gray-400 resize-none"
              />
            </div>
            {question.metadata?.maxWords && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Maximum words: {question.metadata.maxWords}
              </p>
            )}
            {showCorrectAnswer && question.metadata?.rubric && (
              <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <h4 className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">Grading Rubric:</h4>
                <p className="text-sm text-blue-600 dark:text-blue-400 whitespace-pre-wrap">
                  {question.metadata.rubric}
                </p>
              </div>
            )}
          </div>
        );

      case 'fill_blank':
        // Replace {blank} with input placeholders
        const parts = question.questionText.split('{blank}');
        return (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Fill in the blanks:</h4>
            <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
              {parts.map((part, index) => (
                <React.Fragment key={index}>
                  <span className="text-gray-700 dark:text-gray-300">{part}</span>
                  {index < parts.length - 1 && (
                    <span className="inline-block mx-1 px-4 py-1 border-b-2 border-blue-500 bg-white dark:bg-gray-800 min-w-[100px] text-center">
                      {showCorrectAnswer && question.correctAnswer?.[`blank_${index + 1}`]?.[0] ? (
                        <span className="text-green-600 dark:text-green-400 font-medium">
                          {question.correctAnswer[`blank_${index + 1}`][0]}
                        </span>
                      ) : (
                        <span className="text-gray-400">____</span>
                      )}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        );

      case 'matching':
        if (!question.options?.left || !question.options?.right) return null;
        return (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Match the items:</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Left Column</p>
                {question.options.left.map((item: any, index: number) => (
                  <div
                    key={index}
                    className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  >
                    <span className="text-gray-700 dark:text-gray-300">{item.text || item}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Right Column</p>
                {question.options.right.map((item: any, index: number) => (
                  <div
                    key={index}
                    className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  >
                    <span className="text-gray-700 dark:text-gray-300">{item.text || item}</span>
                  </div>
                ))}
              </div>
            </div>
            {showCorrectAnswer && (
              <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <h4 className="text-sm font-medium text-green-700 dark:text-green-300 mb-2">Correct Matches:</h4>
                <div className="space-y-1">
                  {question.options.left.map((left: any, index: number) => (
                    <p key={index} className="text-sm text-green-600 dark:text-green-400">
                      {left.text || left} → {question.options.right[index]?.text || question.options.right[index]}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'ordering':
        if (!Array.isArray(question.options)) return null;
        return (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Arrange in correct order:</h4>
            <div className="space-y-2">
              {question.options.map((item: any, index: number) => (
                <div
                  key={index}
                  className={`flex items-center gap-3 p-3 rounded-lg border ${
                    showCorrectAnswer
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                      : 'border-gray-200 dark:border-gray-700'
                  }`}
                >
                  <span className={`w-6 h-6 flex items-center justify-center rounded-full text-sm font-medium ${
                    showCorrectAnswer
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                  }`}>
                    {index + 1}
                  </span>
                  <span className="text-gray-700 dark:text-gray-300">{item.text || item}</span>
                </div>
              ))}
            </div>
            {showCorrectAnswer && (
              <p className="text-sm text-green-600 dark:text-green-400">
                Items shown in correct order
              </p>
            )}
          </div>
        );

      case 'calculation':
        return (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Calculation:</h4>
            <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
              <input
                type="number"
                disabled
                placeholder="Enter your calculated answer..."
                className="w-full bg-transparent text-gray-500 dark:text-gray-400"
              />
            </div>
            {showCorrectAnswer && question.metadata?.formula && (
              <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <h4 className="text-sm font-medium text-green-700 dark:text-green-300 mb-2">Formula:</h4>
                <code className="text-sm text-green-600 dark:text-green-400 bg-white dark:bg-gray-800 px-2 py-1 rounded">
                  {question.metadata.formula}
                </code>
                {question.metadata.tolerance > 0 && (
                  <p className="text-sm text-green-600 dark:text-green-400 mt-2">
                    Tolerance: +/- {question.metadata.tolerance}
                  </p>
                )}
              </div>
            )}
          </div>
        );

      case 'file_upload':
        return (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">File Upload:</h4>
            <div className="p-6 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-center">
              <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Drag and drop or click to upload
              </p>
              {question.metadata?.allowedTypes && (
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                  Allowed: {question.metadata.allowedTypes.join(', ')}
                </p>
              )}
              {question.metadata?.maxSizeMB && (
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  Max size: {question.metadata.maxSizeMB}MB
                </p>
              )}
            </div>
          </div>
        );

      case 'hotspot':
        return (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Click on the correct region:</h4>
            {question.metadata?.imageUrl ? (
              <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                <img
                  src={question.metadata.imageUrl}
                  alt="Hotspot question"
                  className="max-w-full"
                />
                {showCorrectAnswer && question.metadata?.regions?.map((region: any, index: number) => (
                  <div
                    key={index}
                    className="absolute border-2 border-green-500 bg-green-500/20"
                    style={{
                      left: `${region.x}%`,
                      top: `${region.y}%`,
                      width: `${region.width}%`,
                      height: `${region.height}%`,
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-center">
                <MousePointer2 className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-500 dark:text-gray-400">No image configured</p>
              </div>
            )}
          </div>
        );

      case 'code_runner':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Code Editor:</h4>
              {question.metadata?.language && (
                <span className="px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs rounded">
                  {question.metadata.language}
                </span>
              )}
            </div>
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="bg-gray-800 p-4">
                <pre className="text-sm text-gray-300 font-mono whitespace-pre-wrap">
                  {question.metadata?.starterCode || '// Write your code here...'}
                </pre>
              </div>
            </div>
            {showCorrectAnswer && question.metadata?.testCases && (
              <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <h4 className="text-sm font-medium text-green-700 dark:text-green-300 mb-2">Test Cases:</h4>
                <div className="space-y-2">
                  {question.metadata.testCases.map((tc: any, index: number) => (
                    <div key={index} className="text-sm">
                      <span className="text-gray-600 dark:text-gray-400">Input: </span>
                      <code className="text-green-600 dark:text-green-400">{tc.input || '(none)'}</code>
                      <span className="text-gray-600 dark:text-gray-400 mx-2">→</span>
                      <span className="text-gray-600 dark:text-gray-400">Expected: </span>
                      <code className="text-green-600 dark:text-green-400">{tc.expectedOutput}</code>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      default:
        return (
          <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-lg">
            <p className="text-gray-600 dark:text-gray-400">
              Preview not available for this question type.
            </p>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
          onClick={onClose}
        />

        {/* Modal */}
        <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${typeInfo.color}`}>
                <TypeIcon className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Question Preview
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">{typeInfo.label}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
            {/* Metadata */}
            <div className="flex flex-wrap gap-3 mb-6">
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${difficultyColor}`}>
                {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full text-xs">
                <Hash className="w-3 h-3" />
                {question.points} pts
              </span>
              {question.usageCount !== undefined && (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full text-xs">
                  <BarChart3 className="w-3 h-3" />
                  Used {question.usageCount}x
                </span>
              )}
            </div>

            {/* Question Text */}
            <div className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                Question
              </h3>
              <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                  {question.questionText}
                </p>
              </div>
            </div>

            {/* Options/Answer Area */}
            <div className="mb-6">
              {renderOptions()}
            </div>

            {/* Explanation */}
            {showCorrectAnswer && question.explanation && (
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <h4 className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">
                  Explanation
                </h4>
                <p className="text-sm text-blue-600 dark:text-blue-400 whitespace-pre-wrap">
                  {question.explanation}
                </p>
              </div>
            )}

            {/* Tags */}
            {question.tags && question.tags.length > 0 && (
              <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-2 flex-wrap">
                  <Tag className="w-4 h-4 text-gray-400" />
                  {question.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 text-xs rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
