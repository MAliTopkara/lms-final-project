'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { examApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import * as faceapi from 'face-api.js';

// Types
interface Question {
  id: string;
  text?: string;
  questionText?: string;
  questionHtml?: string;
  type: string;
  options?: any;
  points: number;
  orderIndex?: number;
}

interface Exam {
  id: string;
  title: string;
  description: string;
  duration: number;
  passingScore: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  enableProctoring: boolean;
  proctoringSettings: {
    webcamRequired: boolean;
    screenRecording: boolean;
    tabSwitchDetection: boolean;
    faceDetection: boolean;
    snapshotInterval?: number;
  };
  questions: Question[];
}

interface ExamAttempt {
  id: string;
  examId: string;
  startedAt: string;
  timeRemaining: number;
}

interface Answer {
  questionId: string;
  answer: any;
  flagged: boolean;
}

type QuestionStatus = 'unanswered' | 'answered' | 'flagged' | 'current';

function ExamTakingContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();

  const examId = params.id as string;
  const existingAttemptId = searchParams.get('attemptId');

  // State
  const [exam, setExam] = useState<Exam | null>(null);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Proctoring state
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [violations, setViolations] = useState<string[]>([]);
  const [snapshotCount, setSnapshotCount] = useState(0);
  const [faceCount, setFaceCount] = useState<number | null>(null);
  const webcamRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Guard to prevent double initialization in React Strict Mode
  const initializingRef = useRef(false);

  // Modals
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showTimeWarning, setShowTimeWarning] = useState(false);

  // Current question
  const currentQuestion = questions[currentQuestionIndex];

  // Initialize exam
  const initializeExam = useCallback(async () => {
    // Prevent double initialization in React Strict Mode
    if (initializingRef.current) {
      console.log('[EXAM] Already initializing, skipping...');
      return;
    }
    initializingRef.current = true;

    setIsLoading(true);
    setError(null);

    try {
      let examData: any;
      let attemptData: any;
      let examQuestions: Question[] = [];
      let remainingTime: number = 0;
      let savedAnswers: Record<string, any> = {};

      if (existingAttemptId) {
        // Resume existing attempt - use the new getActiveAttempt endpoint
        console.log('Resuming attempt:', existingAttemptId);
        const resumeRes = await examApi.getActiveAttempt(existingAttemptId);

        examData = resumeRes.data.exam;
        attemptData = resumeRes.data.attempt;
        remainingTime = resumeRes.data.timeRemaining;
        savedAnswers = attemptData.answers || {};

        // Get questions from the quiz
        examQuestions = examData.quiz?.questions || [];

        // Set exam with proper structure
        setExam({
          ...examData,
          questions: examQuestions,
          enableProctoring: examData.securitySettings?.enableProctoring || false,
          proctoringSettings: examData.securitySettings?.proctoringSettings || {
            webcamRequired: false,
            screenRecording: false,
            tabSwitchDetection: false,
            faceDetection: false
          }
        });

      } else {
        // Start new attempt
        console.log('Starting new attempt for exam:', examId);
        const startRes = await examApi.startAttempt(examId);

        examData = startRes.data.exam;
        attemptData = startRes.data.attempt;
        remainingTime = startRes.data.timeRemaining;

        // Get questions from the quiz
        examQuestions = examData.quiz?.questions || [];

        // Set exam with proper structure
        setExam({
          ...examData,
          questions: examQuestions,
          enableProctoring: examData.securitySettings?.enableProctoring || false,
          proctoringSettings: examData.securitySettings?.proctoringSettings || {
            webcamRequired: false,
            screenRecording: false,
            tabSwitchDetection: false,
            faceDetection: false
          }
        });
      }

      // Set attempt
      setAttempt({
        id: attemptData.id,
        examId: examData.id,
        startedAt: attemptData.startedAt,
        timeRemaining: remainingTime
      });

      // Shuffle questions if enabled
      if (examData.shuffleQuestions) {
        examQuestions = [...examQuestions].sort(() => Math.random() - 0.5);
      }
      setQuestions(examQuestions);

      // Set time remaining
      setTimeRemaining(remainingTime);

      // Initialize answers (restore saved answers if resuming)
      const initialAnswers: Record<string, Answer> = {};
      examQuestions.forEach((q: Question) => {
        const savedAnswer = savedAnswers[q.id];
        initialAnswers[q.id] = {
          questionId: q.id,
          answer: savedAnswer !== undefined ? savedAnswer : null,
          flagged: false
        };
      });
      setAnswers(initialAnswers);

      console.log('Exam initialized:', {
        examTitle: examData.title,
        questionCount: examQuestions.length,
        timeRemaining: remainingTime,
        isResume: !!existingAttemptId
      });

    } catch (err: any) {
      console.error('Failed to initialize exam:', err);
      const errorMessage = err.response?.data?.message || 'Failed to load exam. Please try again.';
      const errorType = err.response?.data?.error;

      // Handle specific errors - show actual backend message
      if (errorType === 'Time Expired') {
        setError('Your exam time has expired. The exam was auto-submitted.');
      } else if (errorType === 'SEB Required') {
        // SEB is required but not detected
        const sebUrl = err.response?.data?.sebDownloadUrl || 'https://safeexambrowser.org/download_en.html';
        setError(
          `This exam requires Safe Exam Browser (SEB).\n\n` +
          `Please:\n` +
          `1. Install SEB from: ${sebUrl}\n` +
          `2. Download the exam configuration file from the exam page\n` +
          `3. Open the .seb file to start the exam in SEB`
        );
      } else if (errorType === 'SEB Verification Failed') {
        setError('Invalid Safe Exam Browser configuration. Please use the correct SEB config file provided by your instructor.');
      } else if (err.response?.status === 403) {
        // Show actual error message from backend
        setError(err.response?.data?.message || 'You do not have permission to access this exam.');
      } else if (err.response?.status === 400 && err.response?.data?.status) {
        setError(`This exam attempt is no longer in progress (Status: ${err.response.data.status}).`);
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  }, [examId, existingAttemptId]);

  // Initialize proctoring
  const initializeProctoring = useCallback(async () => {
    console.log('[PROCTORING DEBUG] initializeProctoring called');
    console.log('[PROCTORING DEBUG] exam?.enableProctoring:', exam?.enableProctoring);
    console.log('[PROCTORING DEBUG] exam?.proctoringSettings:', exam?.proctoringSettings);

    if (!exam?.enableProctoring) {
      console.log('[PROCTORING DEBUG] Proctoring not enabled, skipping');
      return;
    }

    const settings = exam.proctoringSettings;
    console.log('[PROCTORING DEBUG] settings.webcamRequired:', settings.webcamRequired);
    console.log('[PROCTORING DEBUG] settings.tabSwitchDetection:', settings.tabSwitchDetection);
    console.log('[PROCTORING DEBUG] settings.faceDetection:', settings.faceDetection);

    // Webcam access
    if (settings.webcamRequired) {
      console.log('[PROCTORING DEBUG] Requesting webcam access...');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        console.log('[PROCTORING DEBUG] Webcam stream obtained:', stream);
        setWebcamStream(stream);
        if (webcamRef.current) {
          webcamRef.current.srcObject = stream;
          console.log('[PROCTORING DEBUG] Stream assigned to webcamRef');
        }
      } catch (err) {
        console.error('[PROCTORING DEBUG] Failed to access webcam:', err);
        setViolations(prev => [...prev, 'Webcam access denied']);
      }
    }

    // Tab switch detection
    if (settings.tabSwitchDetection) {
      console.log('[PROCTORING DEBUG] Setting up tab switch detection...');
      const handleVisibilityChange = () => {
        console.log('[PROCTORING DEBUG] Visibility changed, document.hidden:', document.hidden);
        if (document.hidden) {
          setTabSwitchCount(prev => {
            const newCount = prev + 1;
            console.log('[PROCTORING DEBUG] Tab switch detected! Count:', newCount);
            setViolations(v => [...v, `Tab switch detected (${newCount})`]);
            // Report violation to server
            if (attempt) {
              examApi.reportViolation(attempt.id, 'tab_switch', `Tab switch #${newCount}`, 'medium')
                .catch(console.error);
            }
            return newCount;
          });
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      console.log('[PROCTORING DEBUG] Tab switch listener added');
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    } else {
      console.log('[PROCTORING DEBUG] Tab switch detection NOT enabled');
    }
  }, [exam, attempt]);

  // Effect: Initialize exam
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      initializeExam();
    }
  }, [authLoading, isAuthenticated, initializeExam]);

  // Effect: Initialize proctoring after exam loads
  useEffect(() => {
    if (exam) {
      initializeProctoring();
    }
  }, [exam, initializeProctoring]);

  // Effect: Timer countdown
  useEffect(() => {
    if (timeRemaining <= 0 || !attempt) return;

    const timer = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          // Auto-submit when time expires
          handleSubmit(true);
          return 0;
        }

        // Show warning at 5 minutes and 1 minute
        if (prev === 300 || prev === 60) {
          setShowTimeWarning(true);
          setTimeout(() => setShowTimeWarning(false), 5000);
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeRemaining, attempt]);

  // Effect: Request fullscreen on start
  useEffect(() => {
    const enterFullScreen = async () => {
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
          setIsFullScreen(true);
        }
      } catch (err) {
        console.error('Failed to enter fullscreen:', err);
      }
    };

    if (!isLoading && exam) {
      enterFullScreen();
    }

    const handleFullscreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
      if (!document.fullscreenElement && exam?.enableProctoring) {
        setViolations(prev => [...prev, 'Exited fullscreen mode']);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isLoading, exam]);

  // Cleanup webcam on unmount
  useEffect(() => {
    return () => {
      if (webcamStream) {
        webcamStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [webcamStream]);

  // Capture webcam snapshot
  const captureSnapshot = useCallback(async () => {
    if (!webcamRef.current || !canvasRef.current || !attempt || !webcamStream) return;

    const video = webcamRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size to video size
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 240;

    // Draw current frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Get base64 image (compressed JPEG)
    const imageData = canvas.toDataURL('image/jpeg', 0.6);

    try {
      await examApi.submitProctoringData(attempt.id, 'snapshot', {
        imageData,
        metadata: {
          timestamp: new Date().toISOString(),
          questionIndex: currentQuestionIndex,
          faceCount: faceCount
        }
      });
      setSnapshotCount(prev => prev + 1);
      console.log('[PROCTORING] Snapshot captured and sent');
    } catch (err) {
      console.error('[PROCTORING] Failed to send snapshot:', err);
    }
  }, [attempt, webcamStream, currentQuestionIndex, faceCount]);

  // Periodic snapshot capture
  useEffect(() => {
    if (!exam?.enableProctoring || !exam?.proctoringSettings?.webcamRequired || !webcamStream || !attempt) return;

    const interval = (exam.proctoringSettings.snapshotInterval || 30) * 1000; // Default 30 seconds
    console.log(`[PROCTORING] Starting snapshot capture every ${interval / 1000}s`);

    // Capture initial snapshot after 5 seconds
    const initialTimeout = setTimeout(() => {
      captureSnapshot();
    }, 5000);

    // Then capture periodically
    const snapshotTimer = setInterval(() => {
      captureSnapshot();
    }, interval);

    return () => {
      clearTimeout(initialTimeout);
      clearInterval(snapshotTimer);
    };
  }, [exam, webcamStream, attempt, captureSnapshot]);

  // Face detection effect using face-api.js
  useEffect(() => {
    if (!exam?.enableProctoring || !exam?.proctoringSettings?.faceDetection || !webcamStream || !attempt) return;

    let isModelLoaded = false;
    let faceDetectionTimer: NodeJS.Timeout | null = null;

    const loadModels = async () => {
      try {
        console.log('[PROCTORING] Loading face-api.js models...');
        await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
        isModelLoaded = true;
        console.log('[PROCTORING] Face detection models loaded successfully');
        // Start detection after models are loaded
        detectFaces();
      } catch (err) {
        console.error('[PROCTORING] Failed to load face detection models:', err);
      }
    };

    const detectFaces = async () => {
      if (!webcamRef.current || !isModelLoaded) return;

      const video = webcamRef.current;
      if (video.readyState !== 4) {
        console.log('[PROCTORING] Video not ready, skipping face detection');
        return;
      }

      try {
        const detections = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions());
        const count = detections.length;
        console.log('[PROCTORING] Faces detected:', count);
        setFaceCount(count);

        // Report violations
        if (count === 0) {
          setViolations(prev => {
            const msg = 'Yüz tespit edilemedi';
            if (!prev.includes(msg)) {
              examApi.submitProctoringData(attempt.id, 'violation', {
                type: 'face_not_detected',
                severity: 'warning',
                details: 'No face detected in webcam'
              }).catch(console.error);
              return [...prev, msg];
            }
            return prev;
          });
        } else if (count > 1) {
          setViolations(prev => {
            const msg = `Birden fazla yüz tespit edildi (${count})`;
            examApi.submitProctoringData(attempt.id, 'violation', {
              type: 'multiple_faces',
              severity: 'high',
              details: `${count} faces detected in webcam`
            }).catch(console.error);
            return [...prev, msg];
          });
        }
      } catch (err) {
        console.error('[PROCTORING] Face detection error:', err);
      }
    };

    // Load models and start detection
    loadModels();

    // Run face detection every 5 seconds after initial load
    faceDetectionTimer = setInterval(() => {
      if (isModelLoaded) {
        detectFaces();
      }
    }, 5000);

    return () => {
      if (faceDetectionTimer) {
        clearInterval(faceDetectionTimer);
      }
    };
  }, [exam, webcamStream, attempt]);

  // Format time
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  // Get question status
  const getQuestionStatus = (index: number): QuestionStatus => {
    if (index === currentQuestionIndex) return 'current';
    const question = questions[index];
    if (!question) return 'unanswered';
    const answer = answers[question.id];
    if (answer?.flagged) return 'flagged';
    if (answer?.answer !== null && answer?.answer !== undefined && answer?.answer !== '') return 'answered';
    return 'unanswered';
  };

  // Update answer
  const updateAnswer = (value: any) => {
    if (!currentQuestion) return;

    // Update local state
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: {
        ...prev[currentQuestion.id],
        answer: value,
      },
    }));

    // Save answer to backend in real-time
    if (attempt) {
      examApi.saveAnswers(attempt.id, { [currentQuestion.id]: value })
        .then(() => {
          console.log(`[EXAM] Answer saved for question ${currentQuestion.id}`);
        })
        .catch((err) => {
          console.error(`[EXAM] Failed to save answer:`, err);
        });
    }
  };

  // Toggle flag
  const toggleFlag = () => {
    if (!currentQuestion) return;
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: {
        ...prev[currentQuestion.id],
        flagged: !prev[currentQuestion.id]?.flagged,
      },
    }));
  };

  // Navigate to question
  const goToQuestion = (index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentQuestionIndex(index);
    }
  };

  // Submit exam
  const handleSubmit = async (autoSubmit = false) => {
    if (!attempt || isSubmitting) return;

    console.log('[SUBMIT] Starting submit, attemptId:', attempt.id);
    setIsSubmitting(true);
    try {
      const answersPayload: Record<string, any> = {};
      Object.values(answers).forEach(a => {
        answersPayload[a.questionId] = a.answer;
      });

      console.log('[SUBMIT] Sending answers:', Object.keys(answersPayload).length, 'questions');
      const response = await examApi.submitAttempt(attempt.id, answersPayload);
      console.log('[SUBMIT] Response:', response.data);

      // Exit fullscreen
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }

      // Stop webcam
      if (webcamStream) {
        webcamStream.getTracks().forEach(track => track.stop());
      }

      // Navigate to results
      console.log('[SUBMIT] Navigating to results...');
      router.push(`/exams/${examId}/results/${attempt.id}`);
    } catch (err: any) {
      console.error('[SUBMIT] Failed to submit exam:', err);
      console.error('[SUBMIT] Error details:', err.response?.data);
      setError(err.response?.data?.message || 'Failed to submit exam. Please try again.');
      setIsSubmitting(false);
    }
  };

  // Count answered questions
  const answeredCount = Object.values(answers).filter(a => a.answer !== null && a.answer !== undefined && a.answer !== '').length;
  const flaggedCount = Object.values(answers).filter(a => a.flagged).length;

  // Helper function to parse options (handles both JSON strings and objects)
  const parseOptions = (options: any): any => {
    if (options === null || options === undefined) return [];
    if (typeof options === 'string') {
      try {
        const parsed = JSON.parse(options);
        return parsed !== null ? parsed : [];
      } catch {
        // If it's a plain string that's not JSON, return empty array
        return [];
      }
    }
    return options;
  };

  // Helper function to get choices from options
  const getChoices = (question: Question): any[] => {
    const options = parseOptions(question.options);

    // Handle array format (most common)
    if (Array.isArray(options)) {
      return options;
    }

    // Handle object format with choices property
    if (options && typeof options === 'object') {
      if (Array.isArray(options.choices)) {
        return options.choices;
      }
      if (Array.isArray(options.options)) {
        return options.options;
      }
      // Handle format where options is { A: "text", B: "text", ... }
      if (Object.keys(options).length > 0 && !options.left && !options.right && !options.items && !options.pairs) {
        return Object.entries(options).map(([key, value]) => ({
          id: key,
          text: typeof value === 'string' ? value : String(value),
          value: key
        }));
      }
    }

    return [];
  };

  // Render question based on type
  const renderQuestion = () => {
    if (!currentQuestion) return null;

    const answer = answers[currentQuestion.id]?.answer;

    switch (currentQuestion.type) {
      case 'multiple_choice':
        // Support both options.choices and direct options array format
        const mcChoices = getChoices(currentQuestion);
        return (
          <div className="space-y-3">
            {mcChoices.map((choice: any, idx: number) => {
              const choiceValue = choice.id || choice.value || idx;
              const choiceText = choice.text || choice;
              return (
                <label
                  key={idx}
                  className={`flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${answer === choiceValue
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                    }`}
                >
                  <input
                    type="radio"
                    name={`question-${currentQuestion.id}`}
                    value={choiceValue}
                    checked={answer === choiceValue}
                    onChange={() => updateAnswer(choiceValue)}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-gray-900 dark:text-white">{choiceText}</span>
                </label>
              );
            })}
          </div>
        );

      case 'multiple_select':
        const selectedValues = answer || [];
        // Support both options.choices and direct options array format
        const msChoices = getChoices(currentQuestion);
        return (
          <div className="space-y-3">
            {msChoices.map((choice: any, idx: number) => {
              const value = choice.id || choice.value || idx;
              const choiceText = choice.text || choice;
              const isSelected = selectedValues.includes(value);
              return (
                <label
                  key={idx}
                  className={`flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${isSelected
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                    }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {
                      if (isSelected) {
                        updateAnswer(selectedValues.filter((v: any) => v !== value));
                      } else {
                        updateAnswer([...selectedValues, value]);
                      }
                    }}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-gray-900 dark:text-white">{choiceText}</span>
                </label>
              );
            })}
          </div>
        );

      case 'true_false':
        return (
          <div className="space-y-3">
            {['True', 'False'].map((option) => (
              <label
                key={option}
                className={`flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${answer === (option === 'True')
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                  }`}
              >
                <input
                  type="radio"
                  name={`question-${currentQuestion.id}`}
                  checked={answer === (option === 'True')}
                  onChange={() => updateAnswer(option === 'True')}
                  className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                />
                <span className="ml-3 text-gray-900 dark:text-white">{option}</span>
              </label>
            ))}
          </div>
        );

      case 'short_answer':
        return (
          <input
            type="text"
            value={answer || ''}
            onChange={(e) => updateAnswer(e.target.value)}
            placeholder="Enter your answer..."
            className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        );

      case 'fill_blank':
        // Check if question text contains blanks [blank] or similar pattern
        // If so, render text with inputs. logical fallback to single input if no pattern found.
        const text = currentQuestion.questionText || currentQuestion.text || '';
        const parts = text.split(/(\[blank\]|_+)/); // Split by [blank] or underscores

        if (parts.length > 1) {
          // Multi-blank detected
          const currentAnswers = (typeof answer === 'object' && answer !== null) ? answer : {};
          let blankCounter = 0;

          return (
            <div className="leading-loose text-lg text-gray-900 dark:text-white">
              {parts.map((part, i) => {
                if (part === '[blank]' || part.match(/_+/)) {
                  blankCounter++;
                  const key = `blank_${blankCounter}`;
                  return (
                    <input
                      key={i}
                      type="text"
                      value={currentAnswers[key] || ''}
                      onChange={(e) => {
                        const newAnswers = { ...currentAnswers, [key]: e.target.value };
                        updateAnswer(newAnswers);
                      }}
                      className="mx-2 px-2 py-1 border-b-2 border-blue-500 bg-transparent focus:outline-none focus:border-blue-700 min-w-[100px] text-center"
                      placeholder="Fill in"
                    />
                  );
                }
                return <span key={i}>{part}</span>;
              })}
            </div>
          );
        }

        // Single blank fallback
        return (
          <div className="space-y-2">
            <p className="text-gray-900 dark:text-white mb-2">{text}</p>
            <input
              type="text"
              value={answer || ''}
              onChange={(e) => updateAnswer(e.target.value)}
              placeholder="Enter your answer..."
              className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        );

      case 'code_runner':
        // Code runner question - textarea for code input + Run button
        const codeOptions = parseOptions(currentQuestion.options);
        const language = codeOptions?.language || 'javascript';
        const [codeOutput, setCodeOutput] = useState<string>('');
        const [runError, setRunError] = useState<boolean>(false);

        const runCode = () => {
          const code = answer || codeOptions?.starterCode || '';
          setCodeOutput('Running check...');
          setRunError(false);

          try {
            // Basic JS Evaluation for immediate feedback
            // WARNING: Eval is dangerous but client-side only affects the user.
            // We wrap in a function to isolate scope slightly.
            let outputLog: string[] = [];
            const mockConsole = {
              log: (...args: any[]) => outputLog.push(args.join(' ')),
              error: (...args: any[]) => outputLog.push('[Error] ' + args.join(' '))
            };

            const runFunc = new Function('console', code);
            runFunc(mockConsole);

            setCodeOutput(outputLog.length > 0 ? outputLog.join('\n') : 'Code ran successfully (No output)');
          } catch (e: any) {
            setRunError(true);
            setCodeOutput(e.toString());
          }
        };

        return (
          <div className="space-y-4">
            {codeOptions?.starterCode && (
              <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-lg">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">Starter Code:</p>
                <pre className="font-mono text-sm text-gray-900 dark:text-white whitespace-pre-wrap">{codeOptions.starterCode}</pre>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Your Code ({language}):
              </label>
              <textarea
                value={answer || codeOptions?.starterCode || ''}
                onChange={(e) => updateAnswer(e.target.value)}
                placeholder="Write your code here..."
                rows={10}
                className="w-full px-4 py-3 font-mono text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                spellCheck={false}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={runCode}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Run Code
              </button>
            </div>

            {codeOutput && (
              <div className={`p-4 rounded-lg font-mono text-sm whitespace-pre-wrap ${runError ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-gray-900 text-green-400'}`}>
                <p className="uppercase text-xs font-bold mb-1 opacity-50">{runError ? 'Error' : 'Output'}:</p>
                {codeOutput}
              </div>
            )}
          </div>
        );

      default:
        return (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <p>Question type &quot;{currentQuestion.type}&quot; is not supported yet.</p>
          </div>
        );
    }
  };

  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading exam...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    // Check if it's a max attempts error - show as info instead of error
    const isMaxAttemptsError = error.toLowerCase().includes('maximum attempts') || error.toLowerCase().includes('no attempts');

    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="text-center max-w-md">
          {isMaxAttemptsError ? (
            <>
              <svg className="w-16 h-16 text-blue-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No Attempts Remaining</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                You have used all available attempts for this exam. Please contact your instructor if you believe this is an error.
              </p>
            </>
          ) : (
            <>
              <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Error Loading Exam</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
            </>
          )}
          <Button variant="primary" onClick={() => router.push('/my-exams')}>
            Back to My Exams
          </Button>
        </div>
      </div>
    );
  }

  if (!exam || !attempt) {
    return null;
  }

  // No questions state
  if (questions.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="text-center max-w-md">
          <svg className="w-16 h-16 text-yellow-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No Questions Available</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            This exam does not have any questions yet. Please contact your instructor.
          </p>
          <Button variant="primary" onClick={() => router.push('/my-exams')}>
            Back to My Exams
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
      {/* Hidden video and canvas for webcam capture */}
      {exam.enableProctoring && exam.proctoringSettings.webcamRequired && (
        <>
          <video
            ref={webcamRef}
            autoPlay
            playsInline
            muted
            className="hidden"
          />
          <canvas ref={canvasRef} className="hidden" />
        </>
      )}

      {/* Top Bar - Fixed */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="flex items-center justify-between h-16 px-4">
          {/* Exam Title */}
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white truncate max-w-xs">
              {exam.title}
            </h1>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Question {currentQuestionIndex + 1} of {questions.length}
            </span>
          </div>

          {/* Timer */}
          <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${timeRemaining <= 300
            ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
            : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
            }`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-mono text-lg font-bold">{formatTime(timeRemaining)}</span>
          </div>

          {/* Submit Button */}
          <Button
            variant="primary"
            onClick={() => setShowSubmitModal(true)}
          >
            Submit Exam
          </Button>
        </div>
      </header>

      {/* Time Warning Toast */}
      {showTimeWarning && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white px-6 py-3 rounded-lg shadow-lg animate-pulse">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="font-medium">
              {timeRemaining <= 60 ? 'Less than 1 minute remaining!' : 'Only 5 minutes remaining!'}
            </span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 pt-16 flex">
        {/* Question Navigation Sidebar */}
        <aside className="w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 p-4 overflow-y-auto fixed left-0 top-16 bottom-0">
          <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3">Questions</h2>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-2 text-center">
              <p className="text-lg font-bold text-green-600 dark:text-green-400">{answeredCount}</p>
              <p className="text-xs text-green-600 dark:text-green-400">Answered</p>
            </div>
            <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-2 text-center">
              <p className="text-lg font-bold text-orange-600 dark:text-orange-400">{flaggedCount}</p>
              <p className="text-xs text-orange-600 dark:text-orange-400">Flagged</p>
            </div>
          </div>

          {/* Question Grid */}
          <div className="grid grid-cols-5 gap-2">
            {questions.map((_, idx) => {
              const status = getQuestionStatus(idx);
              return (
                <button
                  key={idx}
                  onClick={() => goToQuestion(idx)}
                  className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${status === 'current'
                    ? 'bg-blue-600 text-white'
                    : status === 'answered'
                      ? 'bg-green-500 text-white'
                      : status === 'flagged'
                        ? 'bg-orange-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-blue-600"></div>
              <span className="text-gray-600 dark:text-gray-400">Current</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-green-500"></div>
              <span className="text-gray-600 dark:text-gray-400">Answered</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-orange-500"></div>
              <span className="text-gray-600 dark:text-gray-400">Flagged</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-gray-100 dark:bg-gray-700"></div>
              <span className="text-gray-600 dark:text-gray-400">Unanswered</span>
            </div>
          </div>

          {/* Proctoring Status Panel */}
          {exam.enableProctoring && (
            <div className="mt-6 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                Proctoring Active
              </h3>

              {/* Webcam Preview */}
              {exam.proctoringSettings.webcamRequired && webcamStream && (
                <div className="mb-3">
                  <video
                    autoPlay
                    playsInline
                    muted
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600"
                    style={{ maxHeight: '120px', objectFit: 'cover' }}
                    ref={(el) => {
                      if (el && webcamStream) {
                        el.srcObject = webcamStream;
                      }
                    }}
                  />
                  <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                    <span>📸 Snapshots: {snapshotCount}</span>
                    <span className="text-green-500">Recording</span>
                  </div>
                </div>
              )}

              {/* Face Detection Status */}
              {exam.proctoringSettings.faceDetection && (
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {faceCount === null ? (
                    <span>🔍 Checking face...</span>
                  ) : faceCount === 0 ? (
                    <span className="text-red-500">⚠️ No face detected</span>
                  ) : faceCount === 1 ? (
                    <span className="text-green-500">✓ Face detected</span>
                  ) : (
                    <span className="text-red-500">⚠️ Multiple faces ({faceCount})</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Proctoring Violations */}
          {exam.enableProctoring && violations.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-red-600 dark:text-red-400 mb-2">
                Violations ({violations.length})
              </h3>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {violations.map((v, idx) => (
                  <p key={idx} className="text-xs text-red-500 dark:text-red-400">{v}</p>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Question Content */}
        <main className="flex-1 ml-64 p-6">
          <div className="max-w-3xl mx-auto">
            {currentQuestion && (
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                {/* Question Header */}
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Question {currentQuestionIndex + 1}
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
                        {currentQuestion.type.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {currentQuestion.points} {currentQuestion.points === 1 ? 'point' : 'points'}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={toggleFlag}
                    className={`p-2 rounded-lg transition-colors ${answers[currentQuestion.id]?.flagged
                      ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400'
                      : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    title={answers[currentQuestion.id]?.flagged ? 'Remove flag' : 'Flag for review'}
                  >
                    <svg className="w-5 h-5" fill={answers[currentQuestion.id]?.flagged ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" />
                    </svg>
                  </button>
                </div>

                {/* Question Text */}
                <div className="prose dark:prose-invert max-w-none mb-6">
                  {currentQuestion.questionHtml ? (
                    <div
                      className="text-lg text-gray-900 dark:text-white"
                      dangerouslySetInnerHTML={{ __html: currentQuestion.questionHtml }}
                    />
                  ) : (
                    <p className="text-lg text-gray-900 dark:text-white">
                      {currentQuestion.questionText || currentQuestion.text || 'Question text not available'}
                    </p>
                  )}
                </div>

                {/* Answer Area */}
                <div className="mt-6">
                  {renderQuestion()}
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex justify-between mt-6">
              <Button
                variant="outline"
                onClick={() => goToQuestion(currentQuestionIndex - 1)}
                disabled={currentQuestionIndex === 0}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Previous
              </Button>

              {currentQuestionIndex < questions.length - 1 ? (
                <Button
                  variant="primary"
                  onClick={() => goToQuestion(currentQuestionIndex + 1)}
                >
                  Next
                  <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => setShowSubmitModal(true)}
                >
                  Review & Submit
                </Button>
              )}
            </div>
          </div>
        </main>

        {/* Webcam Preview (if proctoring enabled) */}
        {exam.enableProctoring && exam.proctoringSettings.webcamRequired && (
          <div className="fixed bottom-4 right-4 w-48 h-36 bg-gray-900 rounded-lg overflow-hidden shadow-lg">
            <video
              ref={webcamRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <div className="absolute top-2 right-2">
              <span className="flex items-center gap-1 px-2 py-1 bg-red-600 text-white text-xs rounded">
                <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                REC
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" />

            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Submit Exam?</h3>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Total Questions</span>
                  <span className="font-medium text-gray-900 dark:text-white">{questions.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Answered</span>
                  <span className="font-medium text-green-600 dark:text-green-400">{answeredCount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Unanswered</span>
                  <span className="font-medium text-red-600 dark:text-red-400">{questions.length - answeredCount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Flagged for Review</span>
                  <span className="font-medium text-orange-600 dark:text-orange-400">{flaggedCount}</span>
                </div>
              </div>

              {questions.length - answeredCount > 0 && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 mb-6">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    You have {questions.length - answeredCount} unanswered question(s). Are you sure you want to submit?
                  </p>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowSubmitModal(false)}
                >
                  Continue Exam
                </Button>
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={() => handleSubmit()}
                  isLoading={isSubmitting}
                >
                  Submit
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExamTakingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-300">Loading exam environment...</p>
        </div>
      </div>
    }>
      <ExamTakingContent />
    </Suspense>
  );
}
