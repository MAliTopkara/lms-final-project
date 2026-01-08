'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { quizApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  XCircle,
  Flag,
  Save,
} from 'lucide-react';

interface Question {
  id: string;
  type: string;
  questionText: string;
  questionHtml?: string;
  options?: any;
  points: number;
  attachments?: any[];
  hints?: string[];
}

interface QuizTakingProps {
  quizId: string;
  attemptId: string;
  questions: Question[];
  timeLimit?: number; // in seconds
  onSubmit: (answers: Record<string, any>) => void;
  showResults?: boolean;
  results?: any[];
}

export default function QuizTaking({
  quizId,
  attemptId,
  questions,
  timeLimit,
  onSubmit,
  showResults = false,
  results = [],
}: QuizTakingProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [timeRemaining, setTimeRemaining] = useState(timeLimit || 0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  const currentQuestion = questions[currentIndex];

  // Timer
  useEffect(() => {
    if (!timeLimit || showResults) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLimit, showResults]);

  // Auto-save answers
  const autoSave = useCallback(
    async (questionId: string, answer: any) => {
      if (showResults) return;

      setAutoSaveStatus('saving');
      try {
        await quizApi.saveAnswer(attemptId, questionId, answer);
        setAutoSaveStatus('saved');
      } catch (error) {
        console.error('Auto-save failed:', error);
        setAutoSaveStatus('error');
      }
    },
    [attemptId, showResults]
  );

  const handleAnswerChange = (questionId: string, answer: any) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));

    // Debounced auto-save
    const timeoutId = setTimeout(() => {
      autoSave(questionId, answer);
    }, 1000);

    return () => clearTimeout(timeoutId);
  };

  const toggleFlag = (questionId: string) => {
    setFlagged((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  const handleSubmit = async () => {
    if (showResults) return;

    setIsSubmitting(true);
    try {
      await onSubmit(answers);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getResultForQuestion = (questionId: string) => {
    return results.find((r) => r.questionId === questionId);
  };

  // Render question based on type
  const renderQuestion = () => {
    if (!currentQuestion) return null;

    const result = showResults ? getResultForQuestion(currentQuestion.id) : null;
    const answer = answers[currentQuestion.id];

    switch (currentQuestion.type) {
      case 'multiple_choice':
        return renderMultipleChoice(currentQuestion, answer, result);
      case 'multiple_select':
        return renderMultipleSelect(currentQuestion, answer, result);
      case 'true_false':
        return renderTrueFalse(currentQuestion, answer, result);
      case 'fill_blank':
        return renderFillBlank(currentQuestion, answer, result);
      case 'short_answer':
        return renderShortAnswer(currentQuestion, answer, result);
      case 'matching':
        return renderMatching(currentQuestion, answer, result);
      case 'ordering':
        return renderOrdering(currentQuestion, answer, result);
      case 'essay':
        return renderEssay(currentQuestion, answer, result);
      default:
        return renderMultipleChoice(currentQuestion, answer, result);
    }
  };

  const renderMultipleChoice = (question: Question, answer: any, result: any) => (
    <div className="space-y-3">
      {question.options?.map((option: any) => {
        const isSelected = answer === option.id;
        const isCorrect = result?.correctAnswer === option.id;
        const showCorrect = showResults && isCorrect;
        const showIncorrect = showResults && isSelected && !isCorrect;

        return (
          <div
            key={option.id}
            onClick={() => !showResults && handleAnswerChange(question.id, option.id)}
            className={`answer-option ${isSelected ? 'selected' : ''} ${showCorrect ? 'correct' : ''
              } ${showIncorrect ? 'incorrect' : ''} ${!showResults ? 'hover:border-blue-300' : ''
              }`}
          >
            <div
              className={`w-6 h-6 rounded-full border-2 mr-4 flex items-center justify-center ${isSelected
                  ? 'border-blue-500 bg-blue-500'
                  : 'border-gray-300 dark:border-gray-600'
                }`}
            >
              {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
            </div>
            <span className="flex-1">{option.text}</span>
            {showCorrect && <CheckCircle className="h-5 w-5 text-green-500" />}
            {showIncorrect && <XCircle className="h-5 w-5 text-red-500" />}
          </div>
        );
      })}
    </div>
  );

  const renderMultipleSelect = (question: Question, answer: any, result: any) => {
    const selectedOptions = Array.isArray(answer) ? answer : [];

    return (
      <div className="space-y-3">
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
          Select all that apply
        </p>
        {question.options?.map((option: any) => {
          const isSelected = selectedOptions.includes(option.id);
          const correctAnswers = result?.correctAnswer || [];
          const isCorrect = correctAnswers.includes(option.id);
          const showCorrect = showResults && isCorrect;
          const showIncorrect = showResults && isSelected && !isCorrect;

          return (
            <div
              key={option.id}
              onClick={() => {
                if (showResults) return;
                const newAnswer = isSelected
                  ? selectedOptions.filter((id: string) => id !== option.id)
                  : [...selectedOptions, option.id];
                handleAnswerChange(question.id, newAnswer);
              }}
              className={`answer-option ${isSelected ? 'selected' : ''} ${showCorrect ? 'correct' : ''
                } ${showIncorrect ? 'incorrect' : ''}`}
            >
              <div
                className={`w-6 h-6 rounded border-2 mr-4 flex items-center justify-center ${isSelected
                    ? 'border-blue-500 bg-blue-500'
                    : 'border-gray-300 dark:border-gray-600'
                  }`}
              >
                {isSelected && (
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </div>
              <span className="flex-1">{option.text}</span>
              {showCorrect && <CheckCircle className="h-5 w-5 text-green-500" />}
              {showIncorrect && <XCircle className="h-5 w-5 text-red-500" />}
            </div>
          );
        })}
      </div>
    );
  };

  const renderTrueFalse = (question: Question, answer: any, result: any) => (
    <div className="space-y-3">
      {[
        { id: true, text: 'True' },
        { id: false, text: 'False' },
      ].map((option) => {
        const isSelected = answer === option.id;
        const isCorrect = result?.correctAnswer === option.id;
        const showCorrect = showResults && isCorrect;
        const showIncorrect = showResults && isSelected && !isCorrect;

        return (
          <div
            key={String(option.id)}
            onClick={() => !showResults && handleAnswerChange(question.id, option.id)}
            className={`answer-option ${isSelected ? 'selected' : ''} ${showCorrect ? 'correct' : ''
              } ${showIncorrect ? 'incorrect' : ''}`}
          >
            <div
              className={`w-6 h-6 rounded-full border-2 mr-4 flex items-center justify-center ${isSelected
                  ? 'border-blue-500 bg-blue-500'
                  : 'border-gray-300 dark:border-gray-600'
                }`}
            >
              {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
            </div>
            <span className="flex-1">{option.text}</span>
            {showCorrect && <CheckCircle className="h-5 w-5 text-green-500" />}
            {showIncorrect && <XCircle className="h-5 w-5 text-red-500" />}
          </div>
        );
      })}
    </div>
  );

  const renderFillBlank = (question: Question, answer: any, result: any) => (
    <div>
      <input
        type="text"
        value={answer || ''}
        onChange={(e) => handleAnswerChange(question.id, e.target.value)}
        disabled={showResults}
        className={`w-full p-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white ${showResults && result?.isCorrect
            ? 'border-green-500'
            : showResults && !result?.isCorrect
              ? 'border-red-500'
              : 'border-gray-300 dark:border-gray-600'
          }`}
        placeholder="Type your answer..."
      />
      {showResults && result?.correctAnswer && (
        <p className="mt-2 text-sm text-green-600 dark:text-green-400">
          Correct answer: {Array.isArray(result.correctAnswer) ? result.correctAnswer.join(' or ') : result.correctAnswer}
        </p>
      )}
    </div>
  );

  const renderShortAnswer = (question: Question, answer: any, result: any) => (
    <div>
      <textarea
        value={answer || ''}
        onChange={(e) => handleAnswerChange(question.id, e.target.value)}
        disabled={showResults}
        rows={4}
        className="w-full p-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white border-gray-300 dark:border-gray-600"
        placeholder="Type your answer..."
      />
    </div>
  );

  const renderMatching = (question: Question, answer: any, result: any) => {
    const options = question.options as { left: string[]; right: string[] };
    const matchings = answer || {};

    return (
      <div className="space-y-4">
        {options?.left?.map((leftItem: string, index: number) => (
          <div key={index} className="flex items-center gap-4">
            <div className="flex-1 p-3 bg-gray-100 dark:bg-gray-700 rounded-lg">
              {leftItem}
            </div>
            <div className="w-8 text-center text-gray-400">-</div>
            <select
              value={matchings[leftItem] || ''}
              onChange={(e) =>
                handleAnswerChange(question.id, { ...matchings, [leftItem]: e.target.value })
              }
              disabled={showResults}
              className="flex-1 p-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white border-gray-300 dark:border-gray-600"
            >
              <option value="">Select...</option>
              {options?.right?.map((rightItem: string, idx: number) => (
                <option key={idx} value={rightItem}>
                  {rightItem}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    );
  };

  const renderOrdering = (question: Question, answer: any, result: any) => {
    const items = answer || question.options || [];

    const moveItem = (fromIndex: number, toIndex: number) => {
      if (showResults) return;
      const newItems = [...items];
      const [removed] = newItems.splice(fromIndex, 1);
      newItems.splice(toIndex, 0, removed);
      handleAnswerChange(question.id, newItems);
    };

    return (
      <div className="space-y-2">
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
          Drag items to arrange in correct order
        </p>
        {items.map((item: string, index: number) => (
          <div
            key={index}
            className="flex items-center gap-3 p-3 bg-gray-100 dark:bg-gray-700 rounded-lg"
          >
            <span className="text-gray-400 font-medium">{index + 1}.</span>
            <span className="flex-1">{item}</span>
            {!showResults && (
              <div className="flex gap-1">
                <button
                  onClick={() => index > 0 && moveItem(index, index - 1)}
                  disabled={index === 0}
                  className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => index < items.length - 1 && moveItem(index, index + 1)}
                  disabled={index === items.length - 1}
                  className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderEssay = (question: Question, answer: any, result: any) => (
    <div>
      <textarea
        value={answer || ''}
        onChange={(e) => handleAnswerChange(question.id, e.target.value)}
        disabled={showResults}
        rows={10}
        className="w-full p-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white border-gray-300 dark:border-gray-600"
        placeholder="Write your essay here..."
      />
      {!showResults && (
        <p className="mt-2 text-sm text-gray-500">
          Word count: {(answer || '').split(/\s+/).filter(Boolean).length}
        </p>
      )}
    </div>
  );

  return (
    <div className="quiz-container">
      {/* Header with timer and progress */}
      <div className="sticky top-0 z-10 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 py-4 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Question {currentIndex + 1} of {questions.length}
            </span>
            {autoSaveStatus === 'saving' && (
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Save className="h-3 w-3 animate-pulse" /> Saving...
              </span>
            )}
            {autoSaveStatus === 'saved' && (
              <span className="text-xs text-green-500 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Saved
              </span>
            )}
          </div>
          {timeLimit && !showResults && (
            <div
              className={`flex items-center gap-2 px-4 py-2 rounded-lg ${timeRemaining < 60
                  ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                  : timeRemaining < 300
                    ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                }`}
            >
              <Clock className="h-5 w-5" />
              <span className="font-mono font-bold">{formatTime(timeRemaining)}</span>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-4 flex gap-1">
          {questions.map((q, idx) => (
            <button
              key={q.id}
              onClick={() => setCurrentIndex(idx)}
              className={`h-2 flex-1 rounded-full transition-colors ${idx === currentIndex
                  ? 'bg-blue-600'
                  : answers[q.id] !== undefined
                    ? 'bg-green-500'
                    : flagged.has(q.id)
                      ? 'bg-yellow-500'
                      : 'bg-gray-200 dark:bg-gray-700'
                }`}
              title={`Question ${idx + 1}${flagged.has(q.id) ? ' (Flagged)' : ''}`}
            />
          ))}
        </div>
      </div>

      {/* Question card */}
      <Card variant="bordered" className="question-card">
        <CardContent>
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="badge badge-info">{currentQuestion?.type.replace('_', ' ')}</span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {currentQuestion?.points} {currentQuestion?.points === 1 ? 'point' : 'points'}
              </span>
            </div>
            <button
              onClick={() => toggleFlag(currentQuestion?.id)}
              className={`p-2 rounded-lg ${flagged.has(currentQuestion?.id)
                  ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30'
                  : 'hover:bg-gray-100 text-gray-400 dark:hover:bg-gray-800'
                }`}
              title={flagged.has(currentQuestion?.id) ? 'Remove flag' : 'Flag for review'}
            >
              <Flag className="h-5 w-5" />
            </button>
          </div>

          <div
            className="text-lg text-gray-900 dark:text-white mb-6"
            dangerouslySetInnerHTML={{
              __html: currentQuestion?.questionHtml || currentQuestion?.questionText || '',
            }}
          />

          {renderQuestion()}

          {/* Show explanation after submission */}
          {showResults && getResultForQuestion(currentQuestion?.id)?.explanation && (
            <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
              <h4 className="font-medium text-blue-800 dark:text-blue-300 mb-2">Explanation</h4>
              <p className="text-blue-700 dark:text-blue-400">
                {getResultForQuestion(currentQuestion?.id)?.explanation}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <Button
          variant="outline"
          onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          disabled={currentIndex === 0}
        >
          <ChevronLeft className="h-5 w-5 mr-1" />
          Previous
        </Button>

        <div className="flex gap-2">
          {!showResults && (
            <Button variant="primary" onClick={handleSubmit} isLoading={isSubmitting}>
              Submit Quiz
            </Button>
          )}
        </div>

        <Button
          variant="outline"
          onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
          disabled={currentIndex === questions.length - 1}
        >
          Next
          <ChevronRight className="h-5 w-5 ml-1" />
        </Button>
      </div>

      {/* Question navigator */}
      <div className="mt-8 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
        <h4 className="font-medium text-gray-900 dark:text-white mb-3">Question Navigator</h4>
        <div className="flex flex-wrap gap-2">
          {questions.map((q, idx) => (
            <button
              key={q.id}
              onClick={() => setCurrentIndex(idx)}
              className={`w-10 h-10 rounded-lg font-medium transition-colors ${idx === currentIndex
                  ? 'bg-blue-600 text-white'
                  : answers[q.id] !== undefined
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    : flagged.has(q.id)
                      ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                      : 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
        <div className="flex gap-4 mt-4 text-sm text-gray-600 dark:text-gray-400">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-green-500" /> Answered
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-yellow-500" /> Flagged
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-gray-300 dark:bg-gray-600" /> Not answered
          </div>
        </div>
      </div>
    </div>
  );
}
