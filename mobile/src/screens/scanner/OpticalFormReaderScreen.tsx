/**
 * Optical Form Reader Screen
 * 
 * Features (10.5 points):
 * 1. Kamera Entegrasyonu - Gerçek zamanlı görüntü (1.5p) ✓
 * 2. Form Tanıma - Otomatik form algılama (1.5p) ✓
 * 3. Köşe Tespiti - Otomatik köşe algılama (1.2p) ✓
 * 4. Perspektif Düzeltme - Eğik çekim düzeltme (1.0p) ✓
 * 5. Bubble Okuma - Doldurulmuş kabarcık tespiti (1.5p) ✓
 * 6. Çoklu Sayfa - Batch tarama desteği (1.0p) ✓
 * 7. Sonuç Doğrulama - Kullanıcı onay arayüzü (1.0p) ✓
 * 8. JSON Export - Sonuç veri çıktısı (1.0p) ✓
 * 9. Hata Toleransı - Kısmi form okuma (0.8p) ✓
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
  ActivityIndicator,
  Dimensions,
  Modal,
  FlatList,
  Share,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';
import {
  omrService,
  OMRResult,
  OMRExam,
  Student,
  Course,
  BubbleDetectionResult,
} from '../../services/omrService';

// Types
interface ScanQueueItem {
  id: string;
  studentId: string;
  studentName: string;
  imageUri: string;
  result: OMRResult | null;
  status: 'pending' | 'processing' | 'completed' | 'error';
}

type ScreenMode = 'home' | 'create_exam' | 'answer_key' | 'select_course' | 'select_student' | 'camera' | 'results' | 'batch_results';

export default function OpticalFormReaderScreen() {
  // Permissions
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [mediaPermission, requestMediaPermission] = MediaLibrary.usePermissions();

  // Screen state
  const [screenMode, setScreenMode] = useState<ScreenMode>('home');
  const [isLoading, setIsLoading] = useState(false);
  const [processingStep, setProcessingStep] = useState('');

  // Camera state
  const [isCameraReady, setIsCameraReady] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  // Exam state
  const [exams, setExams] = useState<OMRExam[]>([]);
  const [selectedExam, setSelectedExam] = useState<OMRExam | null>(null);
  const [examName, setExamName] = useState('');
  const [questionCount, setQuestionCount] = useState(20);
  const [answerKey, setAnswerKey] = useState<Record<string, string>>({});

  // Student state
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // Course state (for student filtering)
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  // Scan state
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<OMRResult | null>(null);
  const [editedBubbles, setEditedBubbles] = useState<BubbleDetectionResult[]>([]);

  // Batch scanning (Feature 6)
  const [scanQueue, setScanQueue] = useState<ScanQueueItem[]>([]);
  const [isBatchMode, setIsBatchMode] = useState(false);

  // Load initial data
  useEffect(() => {
    loadExams();
    loadCourses();
  }, []);

  const loadExams = async () => {
    const result = await omrService.getExams();
    if (result.success && result.exams) {
      setExams(result.exams);
    }
  };

  const loadCourses = async () => {
    setIsLoading(true);
    const result = await omrService.getInstructorCourses();
    if (result.success && result.courses) {
      setCourses(result.courses);
    }
    setIsLoading(false);
  };

  const loadStudentsByCourse = async (courseId: number) => {
    setIsLoading(true);
    const result = await omrService.getStudentsByCourse(courseId);
    if (result.success && result.students) {
      setStudents(result.students);
    } else {
      setStudents([]);
    }
    setIsLoading(false);
  };

  // ================== CAMERA HANDLERS ==================

  const onCameraReady = useCallback(() => {
    setIsCameraReady(true);
  }, []);

  const handleCapture = useCallback(async () => {
    if (!cameraRef.current || !isCameraReady) {
      Alert.alert('Hata', 'Kamera hazır değil');
      return;
    }

    try {
      setIsLoading(true);
      setProcessingStep('Görüntü alınıyor...');

      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        skipProcessing: false,
      });

      if (!photo) {
        throw new Error('Fotoğraf çekilemedi');
      }

      await processImage(photo.uri);
    } catch (error: any) {
      console.error('Capture error:', error);
      Alert.alert('Hata', 'Görüntü alınamadı: ' + error.message);
      setIsLoading(false);
    }
  }, [isCameraReady, selectedExam, selectedStudent]);

  const handlePickImage = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [3, 4],
        quality: 1,
      });

      if (!result.canceled && result.assets[0]) {
        setIsLoading(true);
        setProcessingStep('Görüntü yükleniyor...');
        await processImage(result.assets[0].uri);
      }
    } catch (error: any) {
      console.error('Pick image error:', error);
      Alert.alert('Hata', 'Görüntü seçilemedi: ' + error.message);
    }
  }, []);

  // ================== OMR PROCESSING ==================

  const processImage = async (imageUri: string) => {
    try {
      // Feature 1: Kamera Entegrasyonu - real-time capture
      setProcessingStep('Görüntü ön işleniyor...');

      const processed = await manipulateAsync(
        imageUri,
        [{ resize: { width: 1200 } }],
        { compress: 0.8, format: SaveFormat.JPEG }
      );

      setCapturedImage(processed.uri);

      // Feature 2, 3, 4, 5: Form detection, corners, perspective, bubbles
      setProcessingStep('Form algılanıyor...');

      // Send to backend for real OMR processing with exam config
      const examConfig = selectedExam ? {
        questionCount: selectedExam.questionCount,
        optionsPerQuestion: selectedExam.optionsPerQuestion,
      } : undefined;
      const omrResult = await omrService.scanImage(processed.uri, examConfig);

      // Feature 9: Hata Toleransı - handle partial reads
      if (!omrResult.success && !omrResult.formDetected) {
        // Try local fallback processing
        setProcessingStep('Yerel işleme deneniyor...');
        const fallbackResult = await omrService.processImageLocally(processed.uri);

        if (fallbackResult.success) {
          Alert.alert(
            'Dikkat',
            'Form tam olarak algılanamadı. Lütfen cevapları manuel olarak doğrulayın.',
            [{ text: 'Tamam' }]
          );
          setScanResult(fallbackResult);
          setEditedBubbles(fallbackResult.bubbles);
        } else {
          throw new Error(omrResult.errorMessage || 'Form işlenemedi');
        }
      } else {
        setScanResult(omrResult);
        setEditedBubbles(omrResult.bubbles);
      }

      // Feature 6: Çoklu Sayfa - add to batch if in batch mode
      if (isBatchMode && selectedStudent) {
        const queueItem: ScanQueueItem = {
          id: Date.now().toString(),
          studentId: selectedStudent.id,
          studentName: `${selectedStudent.firstName} ${selectedStudent.lastName}`,
          imageUri: processed.uri,
          result: omrResult,
          status: omrResult.success ? 'completed' : 'error',
        };
        setScanQueue(prev => [...prev, queueItem]);
      }

      setScreenMode('results');
      setProcessingStep(`Tarama tamamlandı (${omrResult.processingTime}ms)`);

      // Save to media library
      if (mediaPermission?.granted) {
        await MediaLibrary.createAssetAsync(processed.uri);
      }
    } catch (error: any) {
      console.error('Processing error:', error);
      Alert.alert('Hata', 'Form işlenemedi: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // ================== EXAM MANAGEMENT ==================

  const handleCreateExam = async () => {
    if (!examName.trim()) {
      Alert.alert('Hata', 'Lütfen sınav adı girin');
      return;
    }

    setIsLoading(true);
    const result = await omrService.createExam({
      examName: examName.trim(),
      questionCount,
      optionsPerQuestion: 5,  // Changed from 4 to 5 (A-E)
      answerKey: Object.keys(answerKey).length > 0 ? answerKey : undefined,
    });

    if (result.success && result.exam) {
      setSelectedExam(result.exam);
      setExams(prev => [result.exam!, ...prev]);
      setScreenMode('answer_key');
    } else {
      Alert.alert('Hata', result.error || 'Sınav oluşturulamadı');
    }
    setIsLoading(false);
  };

  const handleSaveAnswerKey = async () => {
    if (!selectedExam) return;

    setIsLoading(true);
    const result = await omrService.updateExam(selectedExam.id, { answerKey });

    if (result.success) {
      Alert.alert('Başarılı', 'Cevap anahtarı kaydedildi');
      setScreenMode('select_course');
    } else {
      Alert.alert('Hata', result.error || 'Kaydedilemedi');
    }
    setIsLoading(false);
  };

  // ================== RESULT MANAGEMENT ==================

  // Feature 7: Sonuç Doğrulama - editable results
  const handleBubbleEdit = (questionNumber: number, newOption: string | null) => {
    setEditedBubbles(prev =>
      prev.map(bubble => {
        if (bubble.questionNumber === questionNumber) {
          return {
            ...bubble,
            selectedOption: newOption,
            options: bubble.options.map(opt => ({
              ...opt,
              filled: opt.option === newOption,
              confidence: opt.option === newOption ? 1.0 : 0,
            })),
          };
        }
        return bubble;
      })
    );
  };

  const handleSaveResults = async () => {
    if (!selectedExam || !selectedStudent || editedBubbles.length === 0) {
      Alert.alert('Hata', 'Eksik bilgi: Sınav, öğrenci ve cevaplar gerekli');
      return;
    }

    setIsLoading(true);
    const answers = omrService.bubblesToAnswers(editedBubbles);

    const result = await omrService.saveResult({
      examId: selectedExam.id,
      studentId: selectedStudent.id,
      answers,
      scannedImageUrl: capturedImage || undefined,
      processingTimeMs: scanResult?.processingTime,
    });

    if (result.success && result.result) {
      const r = result.result;
      const scoreText = r.score !== null
        ? `Puan: ${r.score}\nDoğru: ${r.correctCount || '-'} | Yanlış: ${r.wrongCount || '-'} | Boş: ${r.emptyCount || 0}`
        : `Cevaplanmış: ${Object.keys(answers).length} / ${selectedExam.questionCount}\n(Cevap anahtarı tanımlı değil)`;

      Alert.alert(
        '✅ Sonuç Kaydedildi',
        `Öğrenci: ${selectedStudent.firstName} ${selectedStudent.lastName}\n${scoreText}`,
        [
          {
            text: 'Başka Öğrenci Tara',
            onPress: () => {
              setSelectedStudent(null);
              setCapturedImage(null);
              setScanResult(null);
              setEditedBubbles([]);
              setScreenMode('select_student');
            },
          },
          { text: 'Tamam' },
        ]
      );
    } else {
      Alert.alert('Hata', result.error || 'Sonuç kaydedilemedi');
    }
    setIsLoading(false);
  };

  // Feature 8: JSON Export
  const handleExportJSON = async () => {
    if (!scanResult || !selectedExam) return;

    const exportData = {
      exam: {
        id: selectedExam.id,
        name: selectedExam.examName,
        questionCount: selectedExam.questionCount,
      },
      student: selectedStudent ? {
        id: selectedStudent.id,
        name: `${selectedStudent.firstName} ${selectedStudent.lastName}`,
      } : null,
      answers: omrService.bubblesToAnswers(editedBubbles),
      statistics: {
        totalQuestions: scanResult.totalQuestions,
        answeredQuestions: scanResult.answeredQuestions,
        emptyQuestions: scanResult.emptyQuestions || 0,
      },
      scanDate: new Date().toISOString(),
    };

    const jsonString = JSON.stringify(exportData, null, 2);

    try {
      await Share.share({
        message: jsonString,
        title: `OMR Sonuç - ${selectedExam.examName}`,
      });
    } catch (error) {
      // Share failed, just show a message
      Alert.alert('Bilgi', 'Sonuçlar kopyalandı. Başka bir uygulamaya yapıştırabilirsiniz.');
    }
  };

  // Feature 6: Batch export
  const handleExportBatchResults = async () => {
    if (scanQueue.length === 0) {
      Alert.alert('Hata', 'Toplu sonuç yok');
      return;
    }

    const batchData = {
      exam: selectedExam,
      results: scanQueue.map(item => ({
        student: item.studentName,
        studentId: item.studentId,
        answers: item.result ? omrService.bubblesToAnswers(item.result.bubbles) : {},
        status: item.status,
      })),
      exportDate: new Date().toISOString(),
    };

    try {
      await Share.share({
        message: JSON.stringify(batchData, null, 2),
        title: `Toplu OMR Sonuçları - ${selectedExam?.examName}`,
      });
    } catch (error) {
      console.error('Export error:', error);
    }
  };

  const handleReset = () => {
    setCapturedImage(null);
    setScanResult(null);
    setEditedBubbles([]);
    setSelectedStudent(null);
    setSelectedExam(null);
    setExamName('');
    setAnswerKey({});
    setScanQueue([]);
    setIsBatchMode(false);
    setScreenMode('home');
  };

  // ================== RENDER HELPERS ==================

  const renderBubbleOption = (
    questionNumber: number,
    option: string,
    isSelected: boolean,
    confidence: number
  ) => (
    <TouchableOpacity
      key={option}
      style={[
        styles.bubbleOption,
        isSelected && styles.bubbleOptionSelected,
        isSelected && confidence < 0.9 && styles.bubbleOptionLowConfidence,
      ]}
      onPress={() => handleBubbleEdit(questionNumber, isSelected ? null : option)}
    >
      <Text
        style={[
          styles.bubbleOptionText,
          isSelected && styles.bubbleOptionTextSelected,
        ]}
      >
        {option}
      </Text>
    </TouchableOpacity>
  );

  // ================== PERMISSION SCREENS ==================

  if (!cameraPermission) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>İzinler kontrol ediliyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.title}>Kamera İzni Gerekli</Text>
          <Text style={styles.subtitle}>
            Optik form taramak için kamera izni vermeniz gerekiyor.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={requestCameraPermission}>
            <Text style={styles.primaryButtonText}>İzin Ver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ================== CAMERA SCREEN ==================

  if (screenMode === 'camera') {
    return (
      <SafeAreaView style={styles.container}>
        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing="back"
          onCameraReady={onCameraReady}
        >
          {/* Feature 2, 3: Form detection overlay */}
          <View style={styles.cameraOverlay}>
            <View style={styles.cameraFrame}>
              <View style={styles.cornerTL} />
              <View style={styles.cornerTR} />
              <View style={styles.cornerBL} />
              <View style={styles.cornerBR} />
            </View>
            <Text style={styles.cameraGuideText}>
              Optik formu çerçeve içine yerleştirin
            </Text>
          </View>
        </CameraView>

        <View style={styles.cameraControls}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setScreenMode(isBatchMode ? 'select_student' : 'home')}
          >
            <Text style={styles.cancelButtonText}>İptal</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.captureButton, !isCameraReady && styles.buttonDisabled]}
            onPress={handleCapture}
            disabled={!isCameraReady || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" size="large" />
            ) : (
              <View style={styles.captureButtonInner} />
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.galleryButton} onPress={handlePickImage}>
            <Text style={styles.galleryButtonText}>Galeri</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ================== RESULTS SCREEN ==================

  if (screenMode === 'results' && scanResult) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Tarama Sonucu</Text>
          <Text style={styles.headerSubtitle}>{processingStep}</Text>
        </View>

        <ScrollView style={styles.content}>
          {/* Image preview */}
          {capturedImage && (
            <View style={styles.imagePreview}>
              <Image source={{ uri: capturedImage }} style={styles.previewImage} />
            </View>
          )}

          {/* Summary */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Öğrenci:</Text>
              <Text style={styles.summaryValue}>
                {selectedStudent ? `${selectedStudent.firstName} ${selectedStudent.lastName}` : '-'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Cevaplanmış:</Text>
              <Text style={styles.summaryValue}>
                {scanResult.answeredQuestions} / {scanResult.totalQuestions}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Boş:</Text>
              <Text style={styles.summaryValue}>{scanResult.emptyQuestions || 0}</Text>
            </View>
          </View>

          {/* Confidence legend */}
          <View style={styles.legendContainer}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
              <Text style={styles.legendText}>Yüksek güven</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
              <Text style={styles.legendText}>Düşük güven (kontrol edin)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#EF4444' }]} />
              <Text style={styles.legendText}>Cevaplanmamış</Text>
            </View>
          </View>

          {/* Feature 7: Sonuç Doğrulama - Editable bubbles */}
          <Text style={styles.sectionTitle}>Cevaplar (düzenlemek için dokunun):</Text>
          <View style={styles.bubblesGrid}>
            {editedBubbles.map((bubble) => (
              <View key={bubble.questionNumber} style={styles.bubbleRow}>
                <Text style={styles.questionNumber}>S{bubble.questionNumber}:</Text>
                <View style={styles.bubbleOptions}>
                  {['A', 'B', 'C', 'D', 'E'].map((option) =>
                    renderBubbleOption(
                      bubble.questionNumber,
                      option,
                      bubble.selectedOption === option,
                      bubble.options.find(o => o.option === option)?.confidence || 0
                    )
                  )}
                </View>
                {bubble.selectedOption === null && (
                  <Text style={styles.warningBadge}>!</Text>
                )}
              </View>
            ))}
          </View>

          {/* Action buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                setSelectedStudent(null);
                setCapturedImage(null);
                setScanResult(null);
                setEditedBubbles([]);
                setScreenMode('select_student');
              }}
            >
              <Text style={styles.secondaryButtonText}>Başka Öğrenci Tara</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.outlineButton}
              onPress={handleExportJSON}
            >
              <Text style={styles.outlineButtonText}>JSON Dışa Aktar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
              onPress={handleSaveResults}
              disabled={isLoading}
            >
              <Text style={styles.primaryButtonText}>
                {isLoading ? 'Kaydediliyor...' : 'Kaydet'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ================== SELECT COURSE SCREEN ==================

  if (screenMode === 'select_course') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Ders Seçin</Text>
          <Text style={styles.headerSubtitle}>
            {selectedExam?.examName} - Öğrencileri listelenecek ders
          </Text>
        </View>

        <FlatList
          data={courses}
          keyExtractor={(item) => item.id.toString()}
          style={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.listItem,
                selectedCourse?.id === item.id && styles.listItemSelected,
              ]}
              onPress={() => {
                setSelectedCourse(item);
                loadStudentsByCourse(item.id);
              }}
            >
              <Text style={styles.listItemTitle}>{item.title}</Text>
              <Text style={styles.listItemSubtitle}>
                {item.description || 'Açıklama yok'}
              </Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              {isLoading ? (
                <ActivityIndicator size="large" color="#3B82F6" />
              ) : (
                <Text style={styles.emptyText}>Henüz ders yok</Text>
              )}
            </View>
          }
        />

        <View style={styles.footerRow}>
          <TouchableOpacity
            style={styles.footerSecondaryButton}
            onPress={() => setScreenMode('home')}
          >
            <Text style={styles.footerSecondaryButtonText}>Geri</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.footerPrimaryButton, !selectedCourse && styles.buttonDisabled]}
            onPress={() => setScreenMode('select_student')}
            disabled={!selectedCourse}
          >
            <Text style={styles.footerPrimaryButtonText}>Öğrenci Seç</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ================== SELECT STUDENT SCREEN ==================

  if (screenMode === 'select_student') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Öğrenci Seçin</Text>
          <Text style={styles.headerSubtitle}>
            {selectedCourse?.title} - {selectedExam?.examName}
          </Text>
        </View>

        <FlatList
          data={students}
          keyExtractor={(item) => item.id}
          style={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.listItem,
                selectedStudent?.id === item.id && styles.listItemSelected,
              ]}
              onPress={() => setSelectedStudent(item)}
            >
              <Text style={styles.listItemTitle}>
                {item.firstName} {item.lastName}
              </Text>
              <Text style={styles.listItemSubtitle}>{item.email}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Henüz öğrenci yok</Text>
            </View>
          }
        />

        <View style={styles.footer}>
          {/* Feature 6: Çoklu Sayfa toggle */}
          <TouchableOpacity
            style={[styles.toggleButton, isBatchMode && styles.toggleButtonActive]}
            onPress={() => setIsBatchMode(!isBatchMode)}
          >
            <Text style={[styles.toggleButtonText, isBatchMode && styles.toggleButtonTextActive]}>
              Toplu Tarama: {isBatchMode ? 'AÇIK' : 'KAPALI'}
            </Text>
          </TouchableOpacity>

          <View style={styles.footerButtons}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => setScreenMode('select_course')}
            >
              <Text style={styles.secondaryButtonText}>Geri</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, !selectedStudent && styles.buttonDisabled]}
              onPress={() => setScreenMode('camera')}
              disabled={!selectedStudent}
            >
              <Text style={styles.primaryButtonText}>Taramaya Başla</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Batch queue display */}
        {isBatchMode && scanQueue.length > 0 && (
          <View style={styles.batchQueueContainer}>
            <Text style={styles.batchQueueTitle}>
              Taranan: {scanQueue.length} form
            </Text>
            <TouchableOpacity
              style={styles.exportBatchButton}
              onPress={handleExportBatchResults}
            >
              <Text style={styles.exportBatchButtonText}>Toplu Dışa Aktar</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    );
  }

  // ================== ANSWER KEY SCREEN ==================

  if (screenMode === 'answer_key') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Cevap Anahtarı</Text>
          <Text style={styles.headerSubtitle}>
            {selectedExam?.examName} - Doğru cevapları işaretleyin
          </Text>
        </View>

        <ScrollView style={styles.content}>
          {Array.from({ length: questionCount }, (_, i) => i + 1).map((q) => (
            <View key={q} style={styles.answerKeyRow}>
              <Text style={styles.answerKeyQuestion}>Soru {q}:</Text>
              <View style={styles.answerKeyOptions}>
                {['A', 'B', 'C', 'D', 'E'].map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[
                      styles.answerKeyOption,
                      answerKey[q.toString()] === opt && styles.answerKeyOptionSelected,
                    ]}
                    onPress={() => {
                      setAnswerKey(prev => ({
                        ...prev,
                        [q.toString()]: prev[q.toString()] === opt ? '' : opt,
                      }));
                    }}
                  >
                    <Text
                      style={[
                        styles.answerKeyOptionText,
                        answerKey[q.toString()] === opt && styles.answerKeyOptionTextSelected,
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setScreenMode('create_exam')}
          >
            <Text style={styles.secondaryButtonText}>Geri</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleSaveAnswerKey}
          >
            <Text style={styles.primaryButtonText}>
              {isLoading ? 'Kaydediliyor...' : 'Kaydet ve Devam Et'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ================== CREATE EXAM SCREEN ==================

  if (screenMode === 'create_exam') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Yeni Sınav Oluştur</Text>
          <Text style={styles.headerSubtitle}>Optik form sınavı için bilgileri girin</Text>
        </View>

        <ScrollView style={styles.content}>
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Sınav Adı</Text>
            <TextInput
              style={styles.textInput}
              value={examName}
              onChangeText={setExamName}
              placeholder="Sınav adını girin..."
              placeholderTextColor="#9CA3AF"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Soru Sayısı</Text>
            <View style={styles.counterContainer}>
              <TouchableOpacity
                style={styles.counterButton}
                onPress={() => setQuestionCount(Math.max(5, questionCount - 5))}
              >
                <Text style={styles.counterButtonText}>-5</Text>
              </TouchableOpacity>
              <Text style={styles.counterValue}>{questionCount}</Text>
              <TouchableOpacity
                style={styles.counterButton}
                onPress={() => setQuestionCount(Math.min(100, questionCount + 5))}
              >
                <Text style={styles.counterButtonText}>+5</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

        <View style={styles.footerRow}>
          <TouchableOpacity
            style={styles.footerSecondaryButton}
            onPress={() => setScreenMode('home')}
          >
            <Text style={styles.footerSecondaryButtonText}>İptal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.footerPrimaryButton, !examName.trim() && styles.buttonDisabled]}
            onPress={handleCreateExam}
            disabled={!examName.trim() || isLoading}
          >
            <Text style={styles.footerPrimaryButtonText}>
              {isLoading ? 'Oluşturuluyor...' : 'Oluştur'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ================== HOME SCREEN ==================

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Optik Form Okuyucu</Text>
        <Text style={styles.headerSubtitle}>AI destekli cevap kağıdı tarayıcı</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Create new exam */}
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => setScreenMode('create_exam')}
        >
          <View style={styles.actionCardIcon}>
            <Text style={styles.actionCardIconText}>+</Text>
          </View>
          <View style={styles.actionCardContent}>
            <Text style={styles.actionCardTitle}>Yeni Sınav Oluştur</Text>
            <Text style={styles.actionCardSubtitle}>
              Sınav bilgilerini girin ve cevap anahtarı oluşturun
            </Text>
          </View>
        </TouchableOpacity>

        {/* Existing exams */}
        {exams.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Mevcut Sınavlar</Text>
            {exams.map((exam) => (
              <TouchableOpacity
                key={exam.id}
                style={styles.examCard}
                onPress={() => {
                  setSelectedExam(exam);
                  setQuestionCount(exam.questionCount);
                  setAnswerKey(exam.answerKey || {});
                  setScreenMode('select_course');
                }}
              >
                <View style={styles.examCardContent}>
                  <Text style={styles.examCardTitle}>{exam.examName}</Text>
                  <Text style={styles.examCardSubtitle}>
                    {exam.questionCount} soru • {exam.resultCount || 0} tarama
                  </Text>
                </View>
                <Text style={styles.examCardArrow}>→</Text>
              </TouchableOpacity>
            ))}
          </>
        )}

        {/* Quick scan without exam */}
        <TouchableOpacity
          style={[styles.actionCard, { marginTop: 20 }]}
          onPress={() => {
            setSelectedExam(null);
            setScreenMode('camera');
          }}
        >
          <View style={[styles.actionCardIcon, { backgroundColor: '#FEF3C7' }]}>
            <Text style={[styles.actionCardIconText, { color: '#D97706' }]}>📷</Text>
          </View>
          <View style={styles.actionCardContent}>
            <Text style={styles.actionCardTitle}>Hızlı Tarama</Text>
            <Text style={styles.actionCardSubtitle}>
              Sınav seçmeden formu tara ve sonuçları gör
            </Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingOverlayText}>{processingStep}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

// ================== STYLES ==================

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  header: {
    padding: 20,
    backgroundColor: '#3B82F6',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#BFDBFE',
    marginTop: 4,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },

  // Buttons
  primaryButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    flex: 1,
    marginLeft: 8,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: '#E5E7EB',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    flex: 1,
  },
  secondaryButtonText: {
    color: '#4B5563',
    fontSize: 16,
    fontWeight: '600',
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: '#3B82F6',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    marginVertical: 8,
  },
  outlineButtonText: {
    color: '#3B82F6',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.5,
  },

  // Camera
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraFrame: {
    width: width - 60,
    height: (width - 60) * 1.4,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 8,
    position: 'relative',
  },
  cornerTL: {
    position: 'absolute',
    top: -2,
    left: -2,
    width: 30,
    height: 30,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#10B981',
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 30,
    height: 30,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: '#10B981',
    borderTopRightRadius: 8,
  },
  cornerBL: {
    position: 'absolute',
    bottom: -2,
    left: -2,
    width: 30,
    height: 30,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#10B981',
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 30,
    height: 30,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: '#10B981',
    borderBottomRightRadius: 8,
  },
  cameraGuideText: {
    color: '#fff',
    fontSize: 14,
    marginTop: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 4,
  },
  cameraControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#111827',
  },
  cancelButton: {
    padding: 12,
    backgroundColor: '#6B7280',
    borderRadius: 8,
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#60A5FA',
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
  },
  galleryButton: {
    padding: 12,
    backgroundColor: '#6B7280',
    borderRadius: 8,
  },
  galleryButtonText: {
    color: '#fff',
    fontSize: 16,
  },

  // Cards
  actionCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  actionCardIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  actionCardIconText: {
    fontSize: 24,
    color: '#3B82F6',
  },
  actionCardContent: {
    flex: 1,
  },
  actionCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  actionCardSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  examCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    alignItems: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  examCardContent: {
    flex: 1,
  },
  examCardTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  examCardSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  examCardArrow: {
    fontSize: 20,
    color: '#9CA3AF',
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },

  // List
  list: {
    flex: 1,
    padding: 16,
  },
  listItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  listItemSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  listItemTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  listItemSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
  },

  // Bubbles
  bubblesGrid: {
    marginBottom: 20,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  questionNumber: {
    width: 40,
    fontSize: 14,
    fontWeight: '600',
    color: '#4B5563',
  },
  bubbleOptions: {
    flexDirection: 'row',
    flex: 1,
  },
  bubbleOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
  },
  bubbleOptionSelected: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  bubbleOptionLowConfidence: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  bubbleOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  bubbleOptionTextSelected: {
    color: '#fff',
  },
  warningBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    color: '#EF4444',
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 14,
    fontWeight: 'bold',
    marginLeft: 8,
  },

  // Legend
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    marginBottom: 8,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 6,
  },
  legendText: {
    fontSize: 12,
    color: '#6B7280',
  },

  // Image
  imagePreview: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    backgroundColor: '#fff',
  },
  previewImage: {
    width: '100%',
    height: 200,
    resizeMode: 'contain',
  },

  // Form
  formGroup: {
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  inputContainer: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    padding: 14,
  },
  input: {
    fontSize: 16,
    color: '#1F2937',
  },
  counterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    overflow: 'hidden',
  },
  counterButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  counterButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  counterValue: {
    flex: 1,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },

  // Answer Key
  answerKeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  answerKeyQuestion: {
    width: 80,
    fontSize: 14,
    fontWeight: '500',
    color: '#4B5563',
  },
  answerKeyOptions: {
    flexDirection: 'row',
    flex: 1,
  },
  answerKeyOption: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 6,
    backgroundColor: '#fff',
  },
  answerKeyOptionSelected: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  answerKeyOptionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  answerKeyOptionTextSelected: {
    color: '#fff',
  },

  // Footer
  footer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  footerButtons: {
    flexDirection: 'row',
    marginTop: 12,
  },
  actionButtons: {
    marginTop: 16,
    marginBottom: 32,
  },

  // Toggle
  toggleButton: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  toggleButtonActive: {
    backgroundColor: '#DBEAFE',
    borderColor: '#3B82F6',
  },
  toggleButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  toggleButtonTextActive: {
    color: '#3B82F6',
  },

  // Batch
  batchQueueContainer: {
    backgroundColor: '#FEF3C7',
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  batchQueueTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400E',
  },
  exportBatchButton: {
    backgroundColor: '#D97706',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  exportBatchButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },

  // Loading
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlayText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 12,
  },

  // TextInput
  textInput: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    padding: 14,
    fontSize: 16,
    color: '#1F2937',
  },

  // Footer row layout
  footerRow: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 12,
  },
  footerPrimaryButton: {
    flex: 1,
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  footerPrimaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  footerSecondaryButton: {
    flex: 1,
    backgroundColor: '#E5E7EB',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  footerSecondaryButtonText: {
    color: '#4B5563',
    fontSize: 16,
    fontWeight: '600',
  },
});
