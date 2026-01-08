import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { questionApi } from '../../services/api';

const QUESTION_TYPES = [
  { value: 'multiple_choice', label: 'Multiple Choice', icon: 'A' },
  { value: 'multiple_select', label: 'Multiple Select', icon: 'M' },
  { value: 'true_false', label: 'True/False', icon: 'T' },
  { value: 'matching', label: 'Matching', icon: '=' },
  { value: 'ordering', label: 'Ordering', icon: '#' },
  { value: 'fill_blank', label: 'Fill Blank', icon: '_' },
  { value: 'short_answer', label: 'Short Answer', icon: 'S' },
  { value: 'essay', label: 'Essay', icon: 'E' },
];

const DIFFICULTIES = ['easy', 'medium', 'hard'];

interface Option {
  id: string;
  text: string;
}

export default function EditQuestionScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();
  const { questionId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState('multiple_choice');
  const [questionText, setQuestionText] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [points, setPoints] = useState('1');
  const [explanation, setExplanation] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  const [options, setOptions] = useState<Option[]>([
    { id: 'a', text: '' },
    { id: 'b', text: '' },
    { id: 'c', text: '' },
    { id: 'd', text: '' },
  ]);
  const [correctAnswer, setCorrectAnswer] = useState<string | string[] | boolean>('a');
  const [trueFalseAnswer, setTrueFalseAnswer] = useState<boolean>(true);
  const [blankAnswers, setBlankAnswers] = useState(['']);

  useEffect(() => {
    fetchQuestion();
  }, [questionId]);

  const fetchQuestion = async () => {
    if (!questionId) {
      Alert.alert('Error', 'Question ID is missing');
      navigation.goBack();
      return;
    }

    try {
      setLoading(true);
      const response = await questionApi.getById(questionId);
      const question = response.question;

      setType(question.type);
      setQuestionText(question.questionText || '');
      setDifficulty(question.difficulty || 'medium');
      setPoints(String(question.points || 1));
      setExplanation(question.explanation || '');
      setTagsInput((question.tags || []).join(', '));

      // Handle options based on type
      if (question.type === 'multiple_choice' || question.type === 'multiple_select') {
        if (Array.isArray(question.options)) {
          setOptions(question.options.map((opt: any, index: number) => ({
            id: opt.id || String.fromCharCode(97 + index),
            text: opt.text || opt,
          })));
        }
        setCorrectAnswer(question.correctAnswer);
      } else if (question.type === 'true_false') {
        setTrueFalseAnswer(question.correctAnswer === true);
      } else if (question.type === 'fill_blank' || question.type === 'short_answer') {
        if (Array.isArray(question.correctAnswer)) {
          setBlankAnswers(question.correctAnswer);
        } else {
          setBlankAnswers([question.correctAnswer || '']);
        }
      }
    } catch (error: any) {
      console.error('Error fetching question:', error);
      Alert.alert('Error', 'Failed to load question');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleAddOption = () => {
    const nextId = String.fromCharCode(97 + options.length);
    setOptions([...options, { id: nextId, text: '' }]);
  };

  const handleRemoveOption = (id: string) => {
    if (options.length <= 2) {
      Alert.alert('Error', 'Minimum 2 options required');
      return;
    }
    setOptions(options.filter(opt => opt.id !== id));
  };

  const handleOptionChange = (id: string, text: string) => {
    setOptions(options.map(opt => (opt.id === id ? { ...opt, text } : opt)));
  };

  const handleSubmit = async () => {
    if (!questionText.trim()) {
      Alert.alert('Error', 'Question text is required');
      return;
    }

    setSaving(true);

    try {
      let finalCorrectAnswer: any = correctAnswer;
      let finalOptions: any = options;

      switch (type) {
        case 'true_false':
          finalCorrectAnswer = trueFalseAnswer;
          finalOptions = undefined;
          break;
        case 'fill_blank':
        case 'short_answer':
          finalCorrectAnswer = blankAnswers.filter(Boolean);
          finalOptions = undefined;
          break;
        case 'essay':
          finalCorrectAnswer = null;
          finalOptions = undefined;
          break;
      }

      const tags = tagsInput
        .split(',')
        .map(t => t.trim().toLowerCase())
        .filter(Boolean);

      await questionApi.update(questionId, {
        type,
        questionText: questionText.trim(),
        options: finalOptions,
        correctAnswer: finalCorrectAnswer,
        difficulty,
        points: parseFloat(points) || 1,
        explanation: explanation.trim() || undefined,
        tags,
      } as any);

      Alert.alert('Success', 'Question updated successfully', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      console.error('Update question error:', error);
      Alert.alert('Error', error.message || 'Failed to update question');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Question',
      'Are you sure you want to delete this question? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await questionApi.delete(questionId);
              Alert.alert('Success', 'Question deleted', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (error) {
              Alert.alert('Error', 'Failed to delete question');
            }
          },
        },
      ]
    );
  };

  const renderMultipleChoiceOptions = () => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Options</Text>
      {options.map((option) => (
        <View key={option.id} style={styles.optionRow}>
          <TouchableOpacity
            style={[
              styles.optionSelector,
              {
                backgroundColor: correctAnswer === option.id ? colors.primary : colors.background,
                borderColor: correctAnswer === option.id ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setCorrectAnswer(option.id)}
          >
            <Text
              style={[
                styles.optionSelectorText,
                { color: correctAnswer === option.id ? '#fff' : colors.text },
              ]}
            >
              {option.id.toUpperCase()}
            </Text>
          </TouchableOpacity>
          <TextInput
            style={[styles.optionInput, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
            placeholder={`Option ${option.id.toUpperCase()}`}
            placeholderTextColor={colors.textMuted}
            value={option.text}
            onChangeText={(text) => handleOptionChange(option.id, text)}
          />
          {options.length > 2 && (
            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => handleRemoveOption(option.id)}
            >
              <Text style={styles.removeButtonText}>X</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
      <TouchableOpacity
        style={[styles.addOptionButton, { borderColor: colors.primary }]}
        onPress={handleAddOption}
      >
        <Text style={[styles.addOptionText, { color: colors.primary }]}>+ Add Option</Text>
      </TouchableOpacity>
    </View>
  );

  const renderTrueFalseOptions = () => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Correct Answer</Text>
      <View style={styles.trueFalseContainer}>
        <TouchableOpacity
          style={[
            styles.trueFalseButton,
            {
              backgroundColor: trueFalseAnswer ? colors.primary : colors.card,
              borderColor: trueFalseAnswer ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setTrueFalseAnswer(true)}
        >
          <Text style={[styles.trueFalseText, { color: trueFalseAnswer ? '#fff' : colors.text }]}>
            True
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.trueFalseButton,
            {
              backgroundColor: !trueFalseAnswer ? colors.primary : colors.card,
              borderColor: !trueFalseAnswer ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setTrueFalseAnswer(false)}
        >
          <Text style={[styles.trueFalseText, { color: !trueFalseAnswer ? '#fff' : colors.text }]}>
            False
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderFillBlankOptions = () => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Accepted Answers</Text>
      {blankAnswers.map((answer, index) => (
        <View key={index} style={styles.optionRow}>
          <TextInput
            style={[styles.fullInput, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
            placeholder={`Answer ${index + 1}`}
            placeholderTextColor={colors.textMuted}
            value={answer}
            onChangeText={(text) => {
              const newAnswers = [...blankAnswers];
              newAnswers[index] = text;
              setBlankAnswers(newAnswers);
            }}
          />
          {blankAnswers.length > 1 && (
            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => setBlankAnswers(blankAnswers.filter((_, i) => i !== index))}
            >
              <Text style={styles.removeButtonText}>X</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
      <TouchableOpacity
        style={[styles.addOptionButton, { borderColor: colors.primary }]}
        onPress={() => setBlankAnswers([...blankAnswers, ''])}
      >
        <Text style={[styles.addOptionText, { color: colors.primary }]}>+ Add Answer</Text>
      </TouchableOpacity>
    </View>
  );

  const renderOptionsForType = () => {
    switch (type) {
      case 'multiple_choice':
      case 'multiple_select':
        return renderMultipleChoiceOptions();
      case 'true_false':
        return renderTrueFalseOptions();
      case 'fill_blank':
      case 'short_answer':
        return renderFillBlankOptions();
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading question...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.primary }]}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.backButton}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Question</Text>
          <TouchableOpacity onPress={handleSubmit} disabled={saving}>
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.saveButton}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Question Type Display */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Question Type</Text>
            <View style={[styles.typeDisplay, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.typeDisplayText, { color: colors.text }]}>
                {QUESTION_TYPES.find(t => t.value === type)?.label || type}
              </Text>
              <Text style={[styles.typeHint, { color: colors.textMuted }]}>
                (Type cannot be changed)
              </Text>
            </View>
          </View>

          {/* Question Text */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Question Text *</Text>
            <TextInput
              style={[styles.textArea, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
              placeholder="Enter your question..."
              placeholderTextColor={colors.textMuted}
              value={questionText}
              onChangeText={setQuestionText}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Type-specific options */}
          {renderOptionsForType()}

          {/* Difficulty & Points */}
          <View style={styles.section}>
            <View style={styles.row}>
              <View style={styles.halfWidth}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Difficulty</Text>
                <View style={styles.difficultyRow}>
                  {DIFFICULTIES.map((diff) => (
                    <TouchableOpacity
                      key={diff}
                      style={[
                        styles.difficultyChip,
                        {
                          backgroundColor: difficulty === diff ? colors.primary : colors.card,
                          borderColor: difficulty === diff ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => setDifficulty(diff)}
                    >
                      <Text
                        style={[
                          styles.difficultyChipText,
                          { color: difficulty === diff ? '#fff' : colors.text },
                        ]}
                      >
                        {diff}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={styles.quarterWidth}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Points</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
                  placeholder="1"
                  placeholderTextColor={colors.textMuted}
                  value={points}
                  onChangeText={setPoints}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          </View>

          {/* Tags */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Tags</Text>
            <TextInput
              style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
              placeholder="math, algebra, chapter1"
              placeholderTextColor={colors.textMuted}
              value={tagsInput}
              onChangeText={setTagsInput}
            />
          </View>

          {/* Explanation */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Explanation</Text>
            <TextInput
              style={[styles.textArea, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
              placeholder="Explain why this answer is correct..."
              placeholderTextColor={colors.textMuted}
              value={explanation}
              onChangeText={setExplanation}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>

          {/* Delete Button */}
          <TouchableOpacity
            style={[styles.deleteButton]}
            onPress={handleDelete}
          >
            <Text style={styles.deleteButtonText}>Delete Question</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  backButton: {
    color: '#fff',
    fontSize: 16,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  saveButton: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
  },
  typeDisplay: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeDisplayText: {
    fontSize: 16,
    fontWeight: '500',
  },
  typeHint: {
    fontSize: 12,
  },
  input: {
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  textArea: {
    minHeight: 100,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  optionSelector: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionSelectorText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  optionInput: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  fullInput: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeButtonText: {
    color: '#EF4444',
    fontWeight: 'bold',
  },
  addOptionButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  addOptionText: {
    fontWeight: '600',
  },
  trueFalseContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  trueFalseButton: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  trueFalseText: {
    fontSize: 16,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 16,
  },
  halfWidth: {
    flex: 2,
  },
  quarterWidth: {
    flex: 1,
  },
  difficultyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  difficultyChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  difficultyChipText: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  deleteButton: {
    backgroundColor: '#FEE2E2',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  deleteButtonText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '600',
  },
});
