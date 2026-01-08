import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { questionApi } from '../../services/api';

interface Question {
  id: string;
  type: string;
  questionText: string;
  difficulty: string;
  points: number;
  tags: string[];
}

const QUESTION_TYPES = [
  { value: '', label: 'All' },
  { value: 'multiple_choice', label: 'MC' },
  { value: 'true_false', label: 'T/F' },
  { value: 'fill_blank', label: 'Fill' },
  { value: 'essay', label: 'Essay' },
];

export default function QuestionSelectionScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();

  const { onSelect, initialSelected = [] } = route.params || {};

  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(initialSelected));
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('');

  const fetchQuestions = useCallback(async () => {
    try {
      setLoading(true);
      const params: any = { limit: 100 };
      if (searchQuery) params.search = searchQuery;
      if (selectedType) params.type = selectedType;

      const response = await questionApi.getAll(params);
      setQuestions(response.questions || []);
    } catch (error) {
      Alert.alert('Error', 'Failed to load questions');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedType]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const toggleSelection = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const handleConfirm = () => {
    const selectedQuestions = questions.filter(q => selectedIds.has(q.id));
    if (onSelect) {
      onSelect(selectedQuestions);
    }
    navigation.goBack();
  };

  const getTotalPoints = () => {
    return questions
      .filter(q => selectedIds.has(q.id))
      .reduce((sum, q) => sum + (q.points || 1), 0);
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      multiple_choice: 'MC',
      multiple_select: 'MS',
      true_false: 'T/F',
      matching: 'Match',
      ordering: 'Order',
      fill_blank: 'Fill',
      short_answer: 'Short',
      essay: 'Essay',
    };
    return labels[type] || type;
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '#22C55E';
      case 'medium': return '#F59E0B';
      case 'hard': return '#EF4444';
      default: return colors.textMuted;
    }
  };

  const renderQuestion = ({ item }: { item: Question }) => {
    const isSelected = selectedIds.has(item.id);

    return (
      <TouchableOpacity
        style={[
          styles.questionCard,
          { backgroundColor: colors.card },
          isSelected && { borderColor: colors.primary, borderWidth: 2 },
        ]}
        onPress={() => toggleSelection(item.id)}
      >
        <View style={styles.questionHeader}>
          <View style={[styles.checkbox, isSelected && { backgroundColor: colors.primary }]}>
            {isSelected && <Text style={styles.checkmark}>V</Text>}
          </View>
          <View style={[styles.typeBadge, { backgroundColor: colors.primary + '20' }]}>
            <Text style={[styles.typeBadgeText, { color: colors.primary }]}>
              {getTypeLabel(item.type)}
            </Text>
          </View>
          <View style={[styles.diffBadge, { backgroundColor: getDifficultyColor(item.difficulty) + '20' }]}>
            <Text style={[styles.diffBadgeText, { color: getDifficultyColor(item.difficulty) }]}>
              {item.difficulty}
            </Text>
          </View>
          <Text style={[styles.pointsText, { color: colors.textSecondary }]}>
            {item.points} pts
          </Text>
        </View>
        <Text style={[styles.questionText, { color: colors.text }]} numberOfLines={2}>
          {item.questionText}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Select Questions</Text>
        <TouchableOpacity onPress={handleConfirm}>
          <Text style={styles.doneText}>Done</Text>
        </TouchableOpacity>
      </View>

      {/* Selection Info */}
      <View style={[styles.infoBar, { backgroundColor: colors.card }]}>
        <Text style={[styles.infoText, { color: colors.text }]}>
          {selectedIds.size} selected | {getTotalPoints()} total points
        </Text>
      </View>

      {/* Search */}
      <View style={[styles.searchContainer, { backgroundColor: colors.card }]}>
        <TextInput
          style={[styles.searchInput, { color: colors.text, backgroundColor: colors.background }]}
          placeholder="Search..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={fetchQuestions}
        />
      </View>

      {/* Type Filter */}
      <View style={[styles.filterContainer, { backgroundColor: colors.card }]}>
        {QUESTION_TYPES.map((t) => (
          <TouchableOpacity
            key={t.value}
            style={[
              styles.filterChip,
              {
                backgroundColor: selectedType === t.value ? colors.primary : colors.background,
                borderColor: selectedType === t.value ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setSelectedType(t.value)}
          >
            <Text style={[
              styles.filterChipText,
              { color: selectedType === t.value ? '#fff' : colors.text },
            ]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Questions List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={questions}
          renderItem={renderQuestion}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No questions found
              </Text>
            </View>
          }
        />
      )}

      {/* Bottom Actions */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={styles.selectAllButton}
          onPress={() => {
            if (selectedIds.size === questions.length) {
              setSelectedIds(new Set());
            } else {
              setSelectedIds(new Set(questions.map(q => q.id)));
            }
          }}
        >
          <Text style={[styles.selectAllText, { color: colors.primary }]}>
            {selectedIds.size === questions.length ? 'Deselect All' : 'Select All'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.confirmButton, { backgroundColor: colors.primary }]}
          onPress={handleConfirm}
        >
          <Text style={styles.confirmButtonText}>
            Add {selectedIds.size} Questions
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  cancelText: {
    color: '#fff',
    fontSize: 16,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  doneText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  infoBar: {
    padding: 12,
    alignItems: 'center',
  },
  infoText: {
    fontSize: 14,
    fontWeight: '500',
  },
  searchContainer: {
    padding: 12,
  },
  searchInput: {
    height: 40,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 12,
  },
  questionCard: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmark: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  diffBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  diffBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  pointsText: {
    fontSize: 11,
    marginLeft: 'auto',
  },
  questionText: {
    fontSize: 14,
    lineHeight: 20,
    marginLeft: 32,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
  },
  bottomBar: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    gap: 12,
  },
  selectAllButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectAllText: {
    fontSize: 14,
    fontWeight: '600',
  },
  confirmButton: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
