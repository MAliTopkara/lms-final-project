import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { questionApi } from '../../services/api';

interface Question {
  id: string;
  type: string;
  questionText: string;
  difficulty: string;
  points: number;
  tags: string[];
  categoryId?: string;
  category?: { name: string };
  createdAt: string;
}

const QUESTION_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'multiple_choice', label: 'Multiple Choice' },
  { value: 'multiple_select', label: 'Multiple Select' },
  { value: 'true_false', label: 'True/False' },
  { value: 'matching', label: 'Matching' },
  { value: 'ordering', label: 'Ordering' },
  { value: 'fill_blank', label: 'Fill Blank' },
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'essay', label: 'Essay' },
];

const DIFFICULTIES = [
  { value: '', label: 'All Levels' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export default function QuestionBankScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const { user, isAdmin } = useAuth();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
  });

  const fetchQuestions = useCallback(async (page = 1, refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else if (page === 1) setLoading(true);

      const params: any = { page, limit: 20 };
      if (searchQuery) params.search = searchQuery;
      if (selectedType) params.type = selectedType;
      if (selectedDifficulty) params.difficulty = selectedDifficulty;

      // Instructor sadece kendi sorularını görsün (Admin tüm soruları görebilir)
      if (!isAdmin && user?.id) {
        params.createdBy = user.id;
      }

      const response = await questionApi.getAll(params);

      if (page === 1) {
        setQuestions(response.questions || []);
      } else {
        setQuestions(prev => [...prev, ...(response.questions || [])]);
      }

      setPagination(response.pagination || { currentPage: 1, totalPages: 1, totalItems: 0 });
    } catch (error: any) {
      console.error('Error fetching questions:', error);
      Alert.alert('Error', 'Failed to load questions');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchQuery, selectedType, selectedDifficulty, user, isAdmin]);

  useEffect(() => {
    fetchQuestions(1);
  }, [fetchQuestions]);

  const handleRefresh = () => {
    fetchQuestions(1, true);
  };

  const handleLoadMore = () => {
    if (pagination.currentPage < pagination.totalPages && !loading) {
      fetchQuestions(pagination.currentPage + 1);
    }
  };

  const handleDelete = (question: Question) => {
    Alert.alert(
      'Delete Question',
      'Are you sure you want to delete this question?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await questionApi.delete(question.id);
              setQuestions(prev => prev.filter(q => q.id !== question.id));
              Alert.alert('Success', 'Question deleted');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete question');
            }
          },
        },
      ]
    );
  };

  const getTypeLabel = (type: string) => {
    const found = QUESTION_TYPES.find(t => t.value === type);
    return found?.label || type;
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '#22C55E';
      case 'medium': return '#F59E0B';
      case 'hard': return '#EF4444';
      default: return colors.textMuted;
    }
  };

  const renderQuestionItem = ({ item }: { item: Question }) => (
    <TouchableOpacity
      style={[styles.questionCard, { backgroundColor: colors.card }]}
      onPress={() => navigation.navigate('EditQuestion', { questionId: item.id })}
      onLongPress={() => handleDelete(item)}
    >
      <View style={styles.questionHeader}>
        <View style={[styles.typeBadge, { backgroundColor: colors.primary + '20' }]}>
          <Text style={[styles.typeBadgeText, { color: colors.primary }]}>
            {getTypeLabel(item.type)}
          </Text>
        </View>
        <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(item.difficulty) + '20' }]}>
          <Text style={[styles.difficultyText, { color: getDifficultyColor(item.difficulty) }]}>
            {item.difficulty}
          </Text>
        </View>
        <Text style={[styles.pointsText, { color: colors.textSecondary }]}>
          {item.points} pts
        </Text>
      </View>

      <Text style={[styles.questionText, { color: colors.text }]} numberOfLines={3}>
        {item.questionText}
      </Text>

      {item.tags && item.tags.length > 0 && (
        <View style={styles.tagsContainer}>
          {item.tags.slice(0, 3).map((tag, index) => (
            <View key={index} style={[styles.tag, { backgroundColor: colors.border }]}>
              <Text style={[styles.tagText, { color: colors.textSecondary }]}>
                {tag}
              </Text>
            </View>
          ))}
          {item.tags.length > 3 && (
            <Text style={[styles.moreTagsText, { color: colors.textMuted }]}>
              +{item.tags.length - 3}
            </Text>
          )}
        </View>
      )}

      {item.category && (
        <Text style={[styles.categoryText, { color: colors.textMuted }]}>
          Category: {item.category.name}
        </Text>
      )}
    </TouchableOpacity>
  );

  const renderFilters = () => (
    <View style={[styles.filtersContainer, { backgroundColor: colors.card }]}>
      <Text style={[styles.filterLabel, { color: colors.text }]}>Type:</Text>
      <ScrollableChips
        options={QUESTION_TYPES}
        selectedValue={selectedType}
        onSelect={setSelectedType}
        colors={colors}
      />

      <Text style={[styles.filterLabel, { color: colors.text, marginTop: 12 }]}>Difficulty:</Text>
      <ScrollableChips
        options={DIFFICULTIES}
        selectedValue={selectedDifficulty}
        onSelect={setSelectedDifficulty}
        colors={colors}
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <Text style={styles.headerTitle}>Question Bank</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => navigation.navigate('CreateQuestion')}
        >
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchContainer, { backgroundColor: colors.card }]}>
        <TextInput
          style={[styles.searchInput, { color: colors.text, backgroundColor: colors.background }]}
          placeholder="Search questions..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={() => fetchQuestions(1)}
          returnKeyType="search"
        />
        <TouchableOpacity
          style={[styles.filterButton, { backgroundColor: showFilters ? colors.primary : colors.background }]}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Text style={[styles.filterButtonText, { color: showFilters ? '#fff' : colors.text }]}>
            Filter
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      {showFilters && renderFilters()}

      {/* Stats */}
      <View style={[styles.statsContainer, { backgroundColor: colors.card }]}>
        <Text style={[styles.statsText, { color: colors.textSecondary }]}>
          {pagination.totalItems} questions found
        </Text>
      </View>

      {/* Question List */}
      {loading && questions.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading questions...
          </Text>
        </View>
      ) : (
        <FlatList
          data={questions}
          renderItem={renderQuestionItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No questions found
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Create your first question to get started
              </Text>
              <TouchableOpacity
                style={[styles.createButton, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('CreateQuestion')}
              >
                <Text style={styles.createButtonText}>Create Question</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            loading && questions.length > 0 ? (
              <ActivityIndicator style={styles.footerLoader} color={colors.primary} />
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

// Scrollable chips component for filters
function ScrollableChips({
  options,
  selectedValue,
  onSelect,
  colors
}: {
  options: { value: string; label: string }[];
  selectedValue: string;
  onSelect: (value: string) => void;
  colors: any;
}) {
  return (
    <View style={styles.chipsContainer}>
      {options.map((option) => (
        <TouchableOpacity
          key={option.value}
          style={[
            styles.chip,
            {
              backgroundColor: selectedValue === option.value ? colors.primary : colors.background,
              borderColor: selectedValue === option.value ? colors.primary : colors.border,
            },
          ]}
          onPress={() => onSelect(option.value)}
        >
          <Text
            style={[
              styles.chipText,
              { color: selectedValue === option.value ? '#fff' : colors.text },
            ]}
          >
            {option.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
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
    paddingTop: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  filterButton: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 8,
  },
  filterButtonText: {
    fontWeight: '600',
  },
  filtersContainer: {
    padding: 12,
    marginHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  statsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginHorizontal: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  statsText: {
    fontSize: 13,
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
  listContent: {
    padding: 12,
    paddingBottom: 24,
  },
  questionCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  difficultyText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  pointsText: {
    fontSize: 12,
    marginLeft: 'auto',
  },
  questionText: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 10,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 11,
  },
  moreTagsText: {
    fontSize: 11,
    alignSelf: 'center',
  },
  categoryText: {
    fontSize: 12,
    marginTop: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  createButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  footerLoader: {
    paddingVertical: 20,
  },
});
