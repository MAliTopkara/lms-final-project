import React, { useState } from 'react';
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
import { useNavigation } from '@react-navigation/native';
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

export default function CreateQuestionScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();

  const [loading, setLoading] = useState(false);
  const [type, setType] = useState('multiple_choice');
  const [questionText, setQuestionText] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [points, setPoints] = useState('1');
  const [explanation, setExplanation] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // Multiple choice options
  const [options, setOptions] = useState<Option[]>([
    { id: 'a', text: '' },
    { id: 'b', text: '' },
    { id: 'c', text: '' },
    { id: 'd', text: '' },
  ]);
  const [correctAnswer, setCorrectAnswer] = useState<string | string[] | boolean>('a');

  // For true/false
  const [trueFalseAnswer, setTrueFalseAnswer] = useState<boolean>(true);

  // For matching
  const [matchingPairs, setMatchingPairs] = useState([
    { left: '', right: '' },
    { left: '', right: '' },
  ]);

  // For ordering
  const [orderingItems, setOrderingItems] = useState(['', '', '']);

  // For fill blank
  const [blankAnswers, setBlankAnswers] = useState(['']);

  const handleAddOption = () => {
    const nextId = String.fromCharCode(97 + options.length); // a, b, c, d, e...
    setOptions([...options, { id: nextId, text: '' }]);
  };

  const handleRemoveOption = (id: string) => {
    if (options.length <= 2) {
      Alert.alert('Error', 'Minimum 2 options required');
      return;
    }
    setOptions(options.filter(opt => opt.id !== id));
    if (correctAnswer === id) {
      setCorrectAnswer(options[0].id);
    }
  };

  const handleOptionChange = (id: string, text: string) => {
    setOptions(options.map(opt => (opt.id === id ? { ...opt, text } : opt)));
  };

  const handleSubmit = async () => {
    // Validation
    if (!questionText.trim()) {
      Alert.alert('Error', 'Question text is required');
      return;
    }

    if (type === 'multiple_choice' || type === 'multiple_select') {
      const filledOptions = options.filter(opt => opt.text.trim());
      if (filledOptions.length < 2) {
        Alert.alert('Error', 'At least 2 options are required');
        return;
      }
    }

    setLoading(true);

    try {
      let finalCorrectAnswer: any = correctAnswer;
      let finalOptions: any = options;

      // Format based on type
      switch (type) {
        case 'true_false':
          finalCorrectAnswer = trueFalseAnswer;
          finalOptions = undefined;
          break;
        case 'multiple_select':
          if (!Array.isArray(correctAnswer)) {
            finalCorrectAnswer = [correctAnswer];
          }
          break;
        case 'matching':
          finalOptions = {
            left: matchingPairs.map(p => p.left).filter(Boolean),
            right: matchingPairs.map(p => p.right).filter(Boolean),
          };
          finalCorrectAnswer = matchingPairs.reduce((acc, pair) => {
            if (pair.left && pair.right) {
              acc[pair.left] = pair.right;
            }
            return acc;
          }, {} as Record<string, string>);
          break;
        case 'ordering':
          finalOptions = orderingItems.filter(Boolean);
          finalCorrectAnswer = orderingItems.filter(Boolean);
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

      await questionApi.create({
        type,
        questionText: questionText.trim(),
        options: finalOptions,
        correctAnswer: finalCorrectAnswer,
        difficulty,
        points: parseFloat(points) || 1,
        explanation: explanation.trim() || undefined,
        tags,
      } as any);

      Alert.alert('Success', 'Question created successfully', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      console.error('Create question error:', error);
      Alert.alert('Error', error.message || 'Failed to create question');
    } finally {
      setLoading(false);
    }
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
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Accepted Answers (one per line)
      </Text>
      <Text style={[styles.hint, { color: colors.textMuted }]}>
        Use ___ in question text to mark the blank
      </Text>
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
      case 'essay':
        return (
          <View style={styles.section}>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              Essay questions require manual grading
            </Text>
          </View>
        );
      default:
        return null;
    }
  };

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
          <Text style={styles.headerTitle}>Create Question</Text>
          <TouchableOpacity onPress={handleSubmit} disabled={loading}>
            {loading ? (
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
          {/* Question Type */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Question Type</Text>
            <View style={styles.typeGrid}>
              {QUESTION_TYPES.map((qType) => (
                <TouchableOpacity
                  key={qType.value}
                  style={[
                    styles.typeCard,
                    {
                      backgroundColor: type === qType.value ? colors.primary : colors.card,
                      borderColor: type === qType.value ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setType(qType.value)}
                >
                  <Text
                    style={[
                      styles.typeIcon,
                      { color: type === qType.value ? '#fff' : colors.primary },
                    ]}
                  >
                    {qType.icon}
                  </Text>
                  <Text
                    style={[
                      styles.typeLabel,
                      { color: type === qType.value ? '#fff' : colors.text },
                    ]}
                    numberOfLines={1}
                  >
                    {qType.label}
                  </Text>
                </TouchableOpacity>
              ))}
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
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Tags (comma separated)</Text>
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
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Explanation (Optional)</Text>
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

          {/* Bottom Save Button - more visible */}
          <TouchableOpacity
            style={[styles.bottomSaveButton, { backgroundColor: colors.primary }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.bottomSaveButtonText}>Save Question</Text>
            )}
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
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  typeCard: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  typeIcon: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  typeLabel: {
    fontSize: 10,
    textAlign: 'center',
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
  hint: {
    fontSize: 13,
    marginBottom: 10,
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
  bottomSaveButton: {
    marginTop: 20,
    marginBottom: 40,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  bottomSaveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
});
