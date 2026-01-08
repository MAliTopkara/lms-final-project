import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { quizApi } from '../../services/api';
import { antiCheatService } from '../../services/antiCheatService';

// Types
interface QuestionOption {
  id: string;
  text: string;
  isCorrect?: boolean;
}

interface MatchingPair {
  left: string[];
  right: string[];
}

interface Question {
  id: string;
  type: string;
  questionText: string;
  questionHtml?: string;
  options?: QuestionOption[] | MatchingPair | string[];
  points: number;
  hints?: string[];
  explanation?: string;
  metadata?: any;
}

interface QuizAttempt {
  id: string;
  quizId: string;
  startedAt: string;
  timeRemaining?: number;
}

interface Quiz {
  id: string;
  title: string;
  description?: string;
  timeLimit?: number;
  passingScore?: number;
  questions: Question[];
}

interface QuizResult {
  questionId: string;
  isCorrect: boolean;
  earnedPoints: number;
  correctAnswer?: any;
  explanation?: string;
}

interface QuizTakingScreenProps {
  route: {
    params: {
      quizId: string;
      contentId?: string;
    };
  };
  navigation: any;
}

export default function QuizTakingScreen({ route, navigation }: QuizTakingScreenProps) {
  const { quizId } = route.params;
  const { colors, isDark } = useTheme();

  // State
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [totalScore, setTotalScore] = useState<number>(0);
  const [violationCount, setViolationCount] = useState<number>(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  // Start quiz attempt
  const startQuiz = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await quizApi.startAttempt(quizId);
      setQuiz(response.quiz);
      setAttempt(response.attempt);

      // Start Anti-Cheat monitoring
      antiCheatService.startMonitoring(response.attempt.id, (violation, total) => {
        setViolationCount(total);
        console.log('[Quiz] Anti-cheat violation:', violation.type, 'Total:', total);

        // Auto-submit if max violations reached
        if (antiCheatService.isMaxViolationsReached()) {
          Alert.alert(
            '⚠️ Exam Auto-Submit',
            'Due to multiple violations, your exam will be automatically submitted.',
            [{ text: 'OK', onPress: () => submitQuiz() }]
          );
        }
      });

      if (response.timeRemaining) {
        setTimeRemaining(response.timeRemaining);
      } else if (response.quiz.timeLimit) {
        setTimeRemaining(response.quiz.timeLimit * 60);
      }
    } catch (err: any) {
      console.error('Error starting quiz:', err);
      setError(err.message || 'Failed to start quiz');
    } finally {
      setIsLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    startQuiz();
  }, [startQuiz]);

  // Timer
  useEffect(() => {
    if (!timeRemaining || showResults || !attempt) return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timeRemaining, showResults, attempt]);

  // Format time
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Handle answer change
  const handleAnswerChange = (questionId: string, answer: any) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));

    // Auto-save (debounced in production)
    if (attempt) {
      quizApi.saveAnswer(attempt.id, questionId, answer).catch(console.error);
    }
  };

  // Toggle flag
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

  // Navigate questions
  const goToQuestion = (index: number) => {
    setCurrentIndex(index);
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  };

  // Submit quiz
  const handleSubmit = async () => {
    if (!attempt) return;

    const unansweredCount = quiz!.questions.filter((q) => answers[q.id] === undefined).length;

    if (unansweredCount > 0 && !showResults) {
      Alert.alert(
        'Unanswered Questions',
        `You have ${unansweredCount} unanswered question(s). Are you sure you want to submit?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Submit Anyway', onPress: submitQuiz },
        ]
      );
      return;
    }

    submitQuiz();
  };

  const submitQuiz = async () => {
    if (!attempt || isSubmitting) return;

    setIsSubmitting(true);
    try {
      // Stop anti-cheat monitoring and save violations
      await antiCheatService.saveViolations();
      antiCheatService.stopMonitoring();

      const response = await quizApi.submitAttempt(attempt.id, answers);
      setResults(response.results || []);
      setTotalScore(response.score || 0);
      setShowResults(true);

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to submit quiz');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get result for question
  const getResultForQuestion = (questionId: string): QuizResult | undefined => {
    return results.find((r) => r.questionId === questionId);
  };

  // Current question
  const currentQuestion = quiz?.questions[currentIndex];

  // Render question based on type
  const renderQuestion = () => {
    if (!currentQuestion) return null;

    const result = showResults ? getResultForQuestion(currentQuestion.id) : undefined;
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
      case 'hotspot':
        return renderHotspot(currentQuestion, answer, result);
      case 'calculation':
        return renderCalculation(currentQuestion, answer, result);
      case 'code_runner':
        return renderCodeRunner(currentQuestion, answer, result);
      case 'file_upload':
        return renderFileUpload(currentQuestion, answer, result);
      default:
        return renderMultipleChoice(currentQuestion, answer, result);
    }
  };

  // Multiple Choice
  const renderMultipleChoice = (question: Question, answer: any, result?: QuizResult) => {
    const options = question.options as QuestionOption[];

    return (
      <View style={styles.optionsContainer}>
        {options?.map((option) => {
          const isSelected = answer === option.id;
          const isCorrectAnswer = result?.correctAnswer === option.id;
          const showCorrect = showResults && isCorrectAnswer;
          const showIncorrect = showResults && isSelected && !isCorrectAnswer;

          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.optionItem,
                { backgroundColor: colors.card, borderColor: colors.border },
                isSelected && { borderColor: colors.primary, backgroundColor: colors.primary + '10' },
                showCorrect && { borderColor: colors.success, backgroundColor: colors.success + '10' },
                showIncorrect && { borderColor: colors.error, backgroundColor: colors.error + '10' },
              ]}
              onPress={() => !showResults && handleAnswerChange(question.id, option.id)}
              disabled={showResults}
            >
              <View
                style={[
                  styles.radioOuter,
                  { borderColor: isSelected ? colors.primary : colors.border },
                ]}
              >
                {isSelected && <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />}
              </View>
              <Text style={[styles.optionText, { color: colors.text }]}>{option.text}</Text>
              {showCorrect && <Text style={[styles.resultIcon, { color: colors.success }]}>[OK]</Text>}
              {showIncorrect && <Text style={[styles.resultIcon, { color: colors.error }]}>[X]</Text>}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // Multiple Select
  const renderMultipleSelect = (question: Question, answer: any, result?: QuizResult) => {
    const options = question.options as QuestionOption[];
    const selectedOptions = Array.isArray(answer) ? answer : [];
    const correctAnswers = result?.correctAnswer || [];

    return (
      <View style={styles.optionsContainer}>
        <Text style={[styles.helperText, { color: colors.textMuted }]}>
          Select all that apply
        </Text>
        {options?.map((option) => {
          const isSelected = selectedOptions.includes(option.id);
          const isCorrectAnswer = correctAnswers.includes(option.id);
          const showCorrect = showResults && isCorrectAnswer;
          const showIncorrect = showResults && isSelected && !isCorrectAnswer;

          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.optionItem,
                { backgroundColor: colors.card, borderColor: colors.border },
                isSelected && { borderColor: colors.primary, backgroundColor: colors.primary + '10' },
                showCorrect && { borderColor: colors.success, backgroundColor: colors.success + '10' },
                showIncorrect && { borderColor: colors.error, backgroundColor: colors.error + '10' },
              ]}
              onPress={() => {
                if (showResults) return;
                const newAnswer = isSelected
                  ? selectedOptions.filter((id: string) => id !== option.id)
                  : [...selectedOptions, option.id];
                handleAnswerChange(question.id, newAnswer);
              }}
              disabled={showResults}
            >
              <View
                style={[
                  styles.checkboxOuter,
                  { borderColor: isSelected ? colors.primary : colors.border },
                  isSelected && { backgroundColor: colors.primary },
                ]}
              >
                {isSelected && <Text style={styles.checkmark}>[v]</Text>}
              </View>
              <Text style={[styles.optionText, { color: colors.text }]}>{option.text}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // True/False
  const renderTrueFalse = (question: Question, answer: any, result?: QuizResult) => {
    const options = [
      { id: 'true', text: 'True' },
      { id: 'false', text: 'False' },
    ];

    return (
      <View style={styles.optionsContainer}>
        {options.map((option) => {
          const isSelected = answer === (option.id === 'true');
          const isCorrectAnswer = result?.correctAnswer === (option.id === 'true');
          const showCorrect = showResults && isCorrectAnswer;
          const showIncorrect = showResults && isSelected && !isCorrectAnswer;

          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.optionItem,
                styles.trueFalseOption,
                { backgroundColor: colors.card, borderColor: colors.border },
                isSelected && { borderColor: colors.primary, backgroundColor: colors.primary + '10' },
                showCorrect && { borderColor: colors.success, backgroundColor: colors.success + '10' },
                showIncorrect && { borderColor: colors.error, backgroundColor: colors.error + '10' },
              ]}
              onPress={() => !showResults && handleAnswerChange(question.id, option.id === 'true')}
              disabled={showResults}
            >
              <Text style={[styles.trueFalseText, { color: colors.text }]}>{option.text}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // Fill in the Blank
  const renderFillBlank = (question: Question, answer: any, result?: QuizResult) => (
    <View style={styles.inputContainer}>
      <TextInput
        style={[
          styles.textInput,
          { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.border },
          showResults && result?.isCorrect && { borderColor: colors.success },
          showResults && !result?.isCorrect && { borderColor: colors.error },
        ]}
        placeholder="Type your answer..."
        placeholderTextColor={colors.placeholder}
        value={answer || ''}
        onChangeText={(text) => handleAnswerChange(question.id, text)}
        editable={!showResults}
      />
      {showResults && result?.correctAnswer && (
        <Text style={[styles.correctAnswerText, { color: colors.success }]}>
          Correct answer: {Array.isArray(result.correctAnswer) ? result.correctAnswer.join(' or ') : result.correctAnswer}
        </Text>
      )}
    </View>
  );

  // Short Answer
  const renderShortAnswer = (question: Question, answer: any, result?: QuizResult) => (
    <View style={styles.inputContainer}>
      <TextInput
        style={[
          styles.textInput,
          styles.multilineInput,
          { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.border },
        ]}
        placeholder="Type your answer..."
        placeholderTextColor={colors.placeholder}
        value={answer || ''}
        onChangeText={(text) => handleAnswerChange(question.id, text)}
        multiline
        numberOfLines={4}
        editable={!showResults}
      />
    </View>
  );

  // Matching
  const renderMatching = (question: Question, answer: any, result?: QuizResult) => {
    const options = question.options as MatchingPair;
    const matchings = answer || {};

    return (
      <View style={styles.matchingContainer}>
        {options?.left?.map((leftItem, index) => (
          <View key={index} style={styles.matchingRow}>
            <View style={[styles.matchingLeft, { backgroundColor: colors.card }]}>
              <Text style={[styles.matchingText, { color: colors.text }]}>{leftItem}</Text>
            </View>
            <Text style={[styles.matchingArrow, { color: colors.textMuted }]}>-></Text>
            <View style={[styles.matchingRight, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
              <TouchableOpacity
                style={styles.matchingDropdown}
                onPress={() => {
                  if (showResults) return;
                  // Simple cycling through options for demo
                  const rightOptions = options.right || [];
                  const currentValue = matchings[leftItem];
                  const currentIdx = rightOptions.indexOf(currentValue);
                  const nextIdx = (currentIdx + 1) % (rightOptions.length + 1);
                  const nextValue = nextIdx < rightOptions.length ? rightOptions[nextIdx] : '';
                  handleAnswerChange(question.id, { ...matchings, [leftItem]: nextValue });
                }}
                disabled={showResults}
              >
                <Text style={[styles.matchingDropdownText, { color: matchings[leftItem] ? colors.text : colors.placeholder }]}>
                  {matchings[leftItem] || 'Tap to select'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
    );
  };

  // Ordering
  const renderOrdering = (question: Question, answer: any, result?: QuizResult) => {
    const items = answer || (question.options as string[]) || [];

    const moveItem = (fromIndex: number, direction: 'up' | 'down') => {
      if (showResults) return;
      const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
      if (toIndex < 0 || toIndex >= items.length) return;

      const newItems = [...items];
      const [removed] = newItems.splice(fromIndex, 1);
      newItems.splice(toIndex, 0, removed);
      handleAnswerChange(question.id, newItems);
    };

    return (
      <View style={styles.orderingContainer}>
        <Text style={[styles.helperText, { color: colors.textMuted }]}>
          Arrange items in the correct order
        </Text>
        {items.map((item: string, index: number) => (
          <View
            key={index}
            style={[styles.orderingItem, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Text style={[styles.orderingNumber, { color: colors.primary }]}>{index + 1}.</Text>
            <Text style={[styles.orderingText, { color: colors.text }]}>{item}</Text>
            {!showResults && (
              <View style={styles.orderingButtons}>
                <TouchableOpacity
                  style={[styles.orderButton, { opacity: index === 0 ? 0.3 : 1 }]}
                  onPress={() => moveItem(index, 'up')}
                  disabled={index === 0}
                >
                  <Text style={[styles.orderButtonText, { color: colors.primary }]}>^</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.orderButton, { opacity: index === items.length - 1 ? 0.3 : 1 }]}
                  onPress={() => moveItem(index, 'down')}
                  disabled={index === items.length - 1}
                >
                  <Text style={[styles.orderButtonText, { color: colors.primary }]}>v</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}
      </View>
    );
  };

  // Essay
  const renderEssay = (question: Question, answer: any, result?: QuizResult) => {
    const wordCount = (answer || '').split(/\s+/).filter(Boolean).length;

    return (
      <View style={styles.inputContainer}>
        <TextInput
          style={[
            styles.textInput,
            styles.essayInput,
            { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.border },
          ]}
          placeholder="Write your essay here..."
          placeholderTextColor={colors.placeholder}
          value={answer || ''}
          onChangeText={(text) => handleAnswerChange(question.id, text)}
          multiline
          editable={!showResults}
          textAlignVertical="top"
        />
        <Text style={[styles.wordCount, { color: colors.textMuted }]}>Word count: {wordCount}</Text>
        {showResults && result?.earnedPoints !== undefined && (
          <Text style={[styles.essayScoreText, { color: colors.primary }]}>
            Score: {result.earnedPoints} / {question.points} points
          </Text>
        )}
      </View>
    );
  };

  // Hotspot (simplified)
  const renderHotspot = (question: Question, answer: any, result?: QuizResult) => (
    <View style={styles.hotspotContainer}>
      <View style={[styles.hotspotPlaceholder, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.hotspotText, { color: colors.textMuted }]}>
          [Hotspot Question - Image with clickable areas]
        </Text>
        <Text style={[styles.hotspotHint, { color: colors.textMuted }]}>
          Tap on the correct area in the image above
        </Text>
      </View>
      {answer && (
        <Text style={[styles.hotspotAnswer, { color: colors.text }]}>
          Selected position: X={answer.x?.toFixed(0) || 0}, Y={answer.y?.toFixed(0) || 0}
        </Text>
      )}
    </View>
  );

  // Calculation
  const renderCalculation = (question: Question, answer: any, result?: QuizResult) => (
    <View style={styles.inputContainer}>
      <Text style={[styles.helperText, { color: colors.textMuted }]}>
        Enter your calculated answer (numbers only)
      </Text>
      <TextInput
        style={[
          styles.textInput,
          { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.border },
          showResults && result?.isCorrect && { borderColor: colors.success },
          showResults && !result?.isCorrect && { borderColor: colors.error },
        ]}
        placeholder="Enter your answer..."
        placeholderTextColor={colors.placeholder}
        value={answer?.toString() || ''}
        onChangeText={(text) => handleAnswerChange(question.id, text)}
        keyboardType="numeric"
        editable={!showResults}
      />
      {showResults && result?.correctAnswer !== undefined && (
        <Text style={[styles.correctAnswerText, { color: colors.success }]}>
          Correct answer: {result.correctAnswer}
        </Text>
      )}
    </View>
  );

  // Code Runner (simplified)
  const renderCodeRunner = (question: Question, answer: any, result?: QuizResult) => (
    <View style={styles.inputContainer}>
      <Text style={[styles.helperText, { color: colors.textMuted }]}>
        Write your code below
      </Text>
      <TextInput
        style={[
          styles.textInput,
          styles.codeInput,
          { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.border },
        ]}
        placeholder="// Write your code here..."
        placeholderTextColor={colors.placeholder}
        value={answer || ''}
        onChangeText={(text) => handleAnswerChange(question.id, text)}
        multiline
        editable={!showResults}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {showResults && result && (
        <View style={[styles.codeResult, { backgroundColor: result.isCorrect ? colors.success + '20' : colors.error + '20' }]}>
          <Text style={[styles.codeResultText, { color: result.isCorrect ? colors.success : colors.error }]}>
            {result.isCorrect ? 'All tests passed!' : 'Some tests failed'}
          </Text>
        </View>
      )}
    </View>
  );

  // File Upload (simplified)
  const renderFileUpload = (question: Question, answer: any, result?: QuizResult) => (
    <View style={styles.fileUploadContainer}>
      <TouchableOpacity
        style={[styles.uploadButton, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => {
          if (!showResults) {
            Alert.alert('File Upload', 'File upload functionality would open here');
            handleAnswerChange(question.id, { fileName: 'sample_file.pdf', uploaded: true });
          }
        }}
        disabled={showResults}
      >
        <Text style={[styles.uploadIcon, { color: colors.primary }]}>[+]</Text>
        <Text style={[styles.uploadText, { color: colors.textSecondary }]}>
          {answer?.fileName || 'Tap to upload a file'}
        </Text>
      </TouchableOpacity>
      {answer?.fileName && (
        <View style={[styles.uploadedFile, { backgroundColor: colors.success + '20' }]}>
          <Text style={[styles.uploadedFileName, { color: colors.success }]}>
            Uploaded: {answer.fileName}
          </Text>
        </View>
      )}
    </View>
  );

  // Loading state
  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Starting quiz...</Text>
      </View>
    );
  }

  // Error state
  if (error || !quiz) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorTitle, { color: colors.error }]}>{error || 'Quiz not found'}</Text>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: colors.primary }]}
          onPress={startQuiz}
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.questionProgress, { color: colors.textSecondary }]}>
            Question {currentIndex + 1} of {quiz.questions.length}
          </Text>
          {showResults && (
            <Text style={[styles.scoreText, { color: colors.primary }]}>
              Score: {totalScore.toFixed(1)}%
            </Text>
          )}
        </View>
        {timeRemaining > 0 && !showResults && (
          <View
            style={[
              styles.timerContainer,
              {
                backgroundColor:
                  timeRemaining < 60
                    ? colors.error + '20'
                    : timeRemaining < 300
                      ? colors.warning + '20'
                      : colors.primary + '20',
              },
            ]}
          >
            <Text
              style={[
                styles.timerText,
                {
                  color:
                    timeRemaining < 60
                      ? colors.error
                      : timeRemaining < 300
                        ? colors.warning
                        : colors.primary,
                },
              ]}
            >
              {formatTime(timeRemaining)}
            </Text>
          </View>
        )}
      </View>

      {/* Progress Bar */}
      <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: colors.primary,
              width: `${((currentIndex + 1) / quiz.questions.length) * 100}%`,
            },
          ]}
        />
      </View>

      {/* Question Content */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Question Header */}
        <View style={styles.questionHeader}>
          <View style={[styles.questionTypeBadge, { backgroundColor: colors.primary + '20' }]}>
            <Text style={[styles.questionTypeText, { color: colors.primary }]}>
              {currentQuestion?.type.replace(/_/g, ' ')}
            </Text>
          </View>
          <Text style={[styles.pointsText, { color: colors.textMuted }]}>
            {currentQuestion?.points} {currentQuestion?.points === 1 ? 'point' : 'points'}
          </Text>
          <TouchableOpacity
            style={[
              styles.flagButton,
              flagged.has(currentQuestion?.id || '') && { backgroundColor: colors.warning + '20' },
            ]}
            onPress={() => currentQuestion && toggleFlag(currentQuestion.id)}
          >
            <Text
              style={[
                styles.flagIcon,
                { color: flagged.has(currentQuestion?.id || '') ? colors.warning : colors.textMuted },
              ]}
            >
              [F]
            </Text>
          </TouchableOpacity>
        </View>

        {/* Question Text */}
        <Text style={[styles.questionText, { color: colors.text }]}>
          {currentQuestion?.questionText}
        </Text>

        {/* Question Renderer */}
        {renderQuestion()}

        {/* Result feedback */}
        {showResults && currentQuestion && (
          <View style={styles.resultFeedback}>
            {getResultForQuestion(currentQuestion.id)?.isCorrect ? (
              <View style={[styles.feedbackBox, { backgroundColor: colors.success + '20' }]}>
                <Text style={[styles.feedbackText, { color: colors.success }]}>
                  Correct! +{getResultForQuestion(currentQuestion.id)?.earnedPoints} points
                </Text>
              </View>
            ) : (
              <View style={[styles.feedbackBox, { backgroundColor: colors.error + '20' }]}>
                <Text style={[styles.feedbackText, { color: colors.error }]}>
                  Incorrect
                </Text>
              </View>
            )}
            {getResultForQuestion(currentQuestion.id)?.explanation && (
              <View style={[styles.explanationBox, { backgroundColor: colors.info + '10' }]}>
                <Text style={[styles.explanationTitle, { color: colors.info }]}>Explanation</Text>
                <Text style={[styles.explanationText, { color: colors.textSecondary }]}>
                  {getResultForQuestion(currentQuestion.id)?.explanation}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Question Navigator */}
        <View style={styles.navigatorSection}>
          <Text style={[styles.navigatorTitle, { color: colors.text }]}>Questions</Text>
          <View style={styles.navigatorGrid}>
            {quiz.questions.map((q, idx) => {
              const isAnswered = answers[q.id] !== undefined;
              const isFlagged = flagged.has(q.id);
              const isCurrent = idx === currentIndex;
              const result = showResults ? getResultForQuestion(q.id) : undefined;

              return (
                <TouchableOpacity
                  key={q.id}
                  style={[
                    styles.navigatorItem,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    isCurrent && { borderColor: colors.primary, borderWidth: 2 },
                    isAnswered && !showResults && { backgroundColor: colors.success + '20' },
                    isFlagged && { backgroundColor: colors.warning + '20' },
                    showResults && result?.isCorrect && { backgroundColor: colors.success + '30' },
                    showResults && result && !result.isCorrect && { backgroundColor: colors.error + '30' },
                  ]}
                  onPress={() => goToQuestion(idx)}
                >
                  <Text
                    style={[
                      styles.navigatorItemText,
                      { color: isCurrent ? colors.primary : colors.text },
                    ]}
                  >
                    {idx + 1}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.legendContainer}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>Answered</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>Flagged</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={[styles.bottomNav, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.navButton, { opacity: currentIndex === 0 ? 0.5 : 1 }]}
          onPress={() => goToQuestion(currentIndex - 1)}
          disabled={currentIndex === 0}
        >
          <Text style={[styles.navButtonText, { color: colors.primary }]}>{'< Previous'}</Text>
        </TouchableOpacity>

        {showResults ? (
          <TouchableOpacity
            style={[styles.submitButton, { backgroundColor: colors.primary }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.submitButtonText}>Finish Review</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.submitButton, { backgroundColor: colors.primary }]}
            onPress={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Submit Quiz</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.navButton, { opacity: currentIndex === quiz.questions.length - 1 ? 0.5 : 1 }]}
          onPress={() => goToQuestion(currentIndex + 1)}
          disabled={currentIndex === quiz.questions.length - 1}
        >
          <Text style={[styles.navButtonText, { color: colors.primary }]}>{'Next >'}</Text>
        </TouchableOpacity>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  questionProgress: {
    fontSize: 14,
  },
  scoreText: {
    fontSize: 14,
    fontWeight: '600',
  },
  timerContainer: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  progressBar: {
    height: 4,
  },
  progressFill: {
    height: '100%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  questionTypeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  questionTypeText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  pointsText: {
    fontSize: 12,
  },
  flagButton: {
    marginLeft: 'auto',
    padding: 8,
    borderRadius: 8,
  },
  flagIcon: {
    fontSize: 16,
    fontWeight: '600',
  },
  questionText: {
    fontSize: 18,
    fontWeight: '500',
    lineHeight: 26,
    marginBottom: 24,
  },
  optionsContainer: {
    gap: 12,
  },
  helperText: {
    fontSize: 13,
    marginBottom: 8,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  checkboxOuter: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  optionText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  resultIcon: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  trueFalseOption: {
    justifyContent: 'center',
    paddingVertical: 20,
  },
  trueFalseText: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  inputContainer: {
    gap: 8,
  },
  textInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
  },
  multilineInput: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  essayInput: {
    minHeight: 200,
  },
  codeInput: {
    minHeight: 150,
    fontFamily: 'monospace',
    fontSize: 14,
  },
  wordCount: {
    fontSize: 12,
    textAlign: 'right',
  },
  correctAnswerText: {
    fontSize: 14,
  },
  essayScoreText: {
    fontSize: 14,
    fontWeight: '600',
  },
  matchingContainer: {
    gap: 12,
  },
  matchingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  matchingLeft: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
  },
  matchingText: {
    fontSize: 14,
  },
  matchingArrow: {
    fontSize: 16,
  },
  matchingRight: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  matchingDropdown: {
    padding: 12,
  },
  matchingDropdownText: {
    fontSize: 14,
  },
  orderingContainer: {
    gap: 8,
  },
  orderingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  orderingNumber: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 12,
    width: 24,
  },
  orderingText: {
    flex: 1,
    fontSize: 14,
  },
  orderingButtons: {
    flexDirection: 'row',
    gap: 4,
  },
  orderButton: {
    padding: 8,
  },
  orderButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  hotspotContainer: {
    gap: 12,
  },
  hotspotPlaceholder: {
    height: 200,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  hotspotText: {
    fontSize: 14,
    textAlign: 'center',
  },
  hotspotHint: {
    fontSize: 12,
    marginTop: 8,
  },
  hotspotAnswer: {
    fontSize: 14,
  },
  codeResult: {
    padding: 12,
    borderRadius: 8,
  },
  codeResultText: {
    fontSize: 14,
    fontWeight: '600',
  },
  fileUploadContainer: {
    gap: 12,
  },
  uploadButton: {
    padding: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  uploadIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  uploadText: {
    fontSize: 14,
  },
  uploadedFile: {
    padding: 12,
    borderRadius: 8,
  },
  uploadedFileName: {
    fontSize: 14,
  },
  resultFeedback: {
    marginTop: 24,
    gap: 12,
  },
  feedbackBox: {
    padding: 12,
    borderRadius: 8,
  },
  feedbackText: {
    fontSize: 14,
    fontWeight: '600',
  },
  explanationBox: {
    padding: 12,
    borderRadius: 8,
  },
  explanationTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  explanationText: {
    fontSize: 14,
    lineHeight: 20,
  },
  navigatorSection: {
    marginTop: 32,
  },
  navigatorTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  navigatorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  navigatorItem: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navigatorItemText: {
    fontSize: 14,
    fontWeight: '600',
  },
  legendContainer: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderTopWidth: 1,
  },
  navButton: {
    padding: 12,
  },
  navButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  submitButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 120,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
