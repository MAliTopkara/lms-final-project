import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { contentApi } from '../../services/api';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';

type RouteParams = {
  AddContent: {
    moduleId: string;
    moduleName: string;
    courseId: string;
  };
};

interface ContentFormData {
  title: string;
  type: 'video' | 'pdf' | 'document' | 'external_link' | 'embed';
  url: string;
  content: string;
  duration: string;
  isPublished: boolean;
  requiresSubmission: boolean;
  selectedFile?: {
    uri: string;
    name: string;
    mimeType: string;
  } | null;
}

const contentTypes = [
  { value: 'video', label: 'Video', icon: 'videocam-outline' },
  { value: 'pdf', label: 'PDF', icon: 'document-text-outline' },
  { value: 'document', label: 'Document', icon: 'document-outline' },
  { value: 'external_link', label: 'External Link', icon: 'link-outline' },
  { value: 'embed', label: 'Embed', icon: 'code-slash-outline' },
];

export default function AddContentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<RouteParams, 'AddContent'>>();
  const { colors } = useTheme();

  const { moduleId, moduleName } = route.params;

  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<ContentFormData>({
    title: '',
    type: 'video',
    url: '',
    content: '',
    content: '',
    duration: '',
    isPublished: true,
    requiresSubmission: false,
    selectedFile: null,
  });

  const handleSelectFile = async (type: 'video' | 'pdf') => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: type === 'video' ? 'video/*' : 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        setFormData({
          ...formData,
          selectedFile: {
            uri: file.uri,
            name: file.name,
            mimeType: file.mimeType || (type === 'video' ? 'video/mp4' : 'application/pdf'),
          },
          url: '', // Clear manual URL
        });
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to pick file');
    }
  };

  const handleSubmit = async () => {
    if (!formData.title.trim()) {
      Alert.alert('Error', 'Content title is required');
      return;
    }

    let finalUrl = formData.url.trim();

    if ((formData.type === 'video' || formData.type === 'pdf')) {
      if (!finalUrl && !formData.selectedFile) {
        Alert.alert('Error', 'Please provide a URL or select a file');
        return;
      }
    } else if (formData.type === 'external_link' && !finalUrl) {
      Alert.alert('Error', 'URL is required');
      return;
    }

    setIsLoading(true);

    try {
      // Upload file if selected
      if (formData.selectedFile) {
        try {
          const uploadRes = await contentApi.uploadFile({
            uri: formData.selectedFile.uri,
            name: formData.selectedFile.name,
            type: formData.selectedFile.mimeType,
          });
          finalUrl = uploadRes.url;
        } catch (uploadErr: any) {
          throw new Error('File upload failed: ' + (uploadErr.message || 'Unknown error'));
        }
      }

      const contentData = {
        moduleId,
        title: formData.title.trim(),
        type: formData.type,
        url: finalUrl || undefined,
        content: formData.content.trim() || undefined,
        duration: formData.duration ? parseInt(formData.duration) : undefined,
        isPublished: formData.isPublished,
        requiresSubmission: formData.requiresSubmission,
      };

      await contentApi.create(contentData);

      Alert.alert('Success', 'Content added successfully!', [
        {
          text: 'Add More',
          onPress: () => {
            setFormData({
              title: '',
              type: 'video',
              url: '',
              content: '',
              duration: '',
              isPublished: true,
              requiresSubmission: false,
              selectedFile: null,
            });
          },
        },
        {
          text: 'Go Back',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      console.error('Add content error:', error);
      Alert.alert('Error', error.message || 'Failed to add content');
    } finally {
      setIsLoading(false);
    }
  };

  const renderUrlField = () => {
    switch (formData.type) {
      case 'video':
        return (
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.text }]}>Video Source</Text>

            <TouchableOpacity
              style={[styles.fileButton, { borderColor: colors.border, backgroundColor: colors.card }]}
              onPress={() => handleSelectFile('video')}
            >
              <Ionicons name="cloud-upload-outline" size={24} color={colors.primary} />
              <Text style={[styles.fileButtonText, { color: colors.primary }]}>
                {formData.selectedFile ? `Selected: ${formData.selectedFile.name}` : 'Select Video File (Upload)'}
              </Text>
            </TouchableOpacity>

            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>OR</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            <Text style={[styles.label, { color: colors.text, marginTop: 10 }]}>Video URL</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
              value={formData.url}
              onChangeText={(text) => setFormData({ ...formData, url: text, selectedFile: null })}
              placeholder="https://youtube.com/watch?v=... or direct URL"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="url"
            />
          </View>
        );

      case 'pdf':
        return (
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.text }]}>PDF Source</Text>

            <TouchableOpacity
              style={[styles.fileButton, { borderColor: colors.border, backgroundColor: colors.card }]}
              onPress={() => handleSelectFile('pdf')}
            >
              <Ionicons name="document-attach-outline" size={24} color={colors.primary} />
              <Text style={[styles.fileButtonText, { color: colors.primary }]}>
                {formData.selectedFile ? `Selected: ${formData.selectedFile.name}` : 'Select PDF File (Upload)'}
              </Text>
            </TouchableOpacity>

            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>OR</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            <Text style={[styles.label, { color: colors.text, marginTop: 10 }]}>PDF URL</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
              value={formData.url}
              onChangeText={(text) => setFormData({ ...formData, url: text, selectedFile: null })}
              placeholder="https://example.com/document.pdf"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="url"
            />
          </View>
        );

      case 'external_link':
      case 'embed':
        return (
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.text }]}>
              {formData.type === 'embed' ? 'Embed URL' : 'External URL'} *
            </Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
              value={formData.url}
              onChangeText={(text) => setFormData({ ...formData, url: text })}
              placeholder="https://..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="url"
            />
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Content</Text>
        <View style={styles.headerBack} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.moduleName, { color: colors.textMuted }]}>
            Module: {moduleName}
          </Text>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.text }]}>Title *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
              value={formData.title}
              onChangeText={(text) => setFormData({ ...formData, title: text })}
              placeholder="Enter content title"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.text }]}>Content Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeSelector}>
              {contentTypes.map((item) => (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.typeOption,
                    {
                      backgroundColor: formData.type === item.value ? colors.primary : colors.card,
                      borderColor: formData.type === item.value ? colors.primary : colors.border,
                    }
                  ]}
                  onPress={() => setFormData({ ...formData, type: item.value as any, url: '', selectedFile: null })}
                >
                  <Ionicons
                    name={item.icon as any}
                    size={20}
                    color={formData.type === item.value ? '#FFF' : colors.text}
                  />
                  <Text style={[
                    styles.typeText,
                    { color: formData.type === item.value ? '#FFF' : colors.text }
                  ]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {renderUrlField()}

          {formData.type === 'video' && (
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Duration (minutes)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
                value={formData.duration}
                onChangeText={(text) => setFormData({ ...formData, duration: text })}
                placeholder="e.g. 10"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.text }]}>Content / Description</Text>
            <TextInput
              style={[styles.textArea, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
              value={formData.content}
              onChangeText={(text) => setFormData({ ...formData, content: text })}
              placeholder="Enter content description or text..."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.switchContainer}>
            <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]}>Student Response Required</Text>
            <Switch
              value={formData.requiresSubmission}
              onValueChange={(val) => setFormData({ ...formData, requiresSubmission: val })}
              trackColor={{ false: '#767577', true: colors.primary }}
              thumbColor={Platform.OS === 'ios' ? '#fff' : '#f4f3f4'}
            />
          </View>

          <View style={styles.switchContainer}>
            <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]}>Publish Immediately</Text>
            <Switch
              value={formData.isPublished}
              onValueChange={(val) => setFormData({ ...formData, isPublished: val })}
              trackColor={{ false: '#767577', true: colors.primary }}
              thumbColor={Platform.OS === 'ios' ? '#fff' : '#f4f3f4'}
            />
          </View>

          <TouchableOpacity
            style={[styles.submitButton, { backgroundColor: colors.primary, opacity: isLoading ? 0.7 : 1 }]}
            onPress={handleSubmit}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.submitButtonText}>Add Content</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerBack: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
  },
  content: {
    padding: 20,
  },
  moduleName: {
    fontSize: 14,
    marginBottom: 20,
    fontStyle: 'italic',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  textArea: {
    height: 120,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  typeSelector: {
    flexDirection: 'row',
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 10,
  },
  typeText: {
    marginLeft: 8,
    fontWeight: '500',
  },
  fileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    borderWidth: 1,
    borderRadius: 8,
    borderStyle: 'dashed',
  },
  fileButtonText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '500',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 15,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 10,
    fontSize: 14,
    fontWeight: '500',
  },
  helperText: {
    fontSize: 12,
    marginTop: 4,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },
  submitButton: {
    height: 54,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
