import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import BiometricService from '../../services/biometricService';

interface LoginScreenProps {
  navigation: any;
}

interface FormErrors {
  email?: string;
  password?: string;
}

export default function LoginScreen({ navigation }: LoginScreenProps) {
  const { login, isLoading, error, clearError } = useAuth();
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();

  // Form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState({ email: false, password: false });

  // Biometric state
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricTypeName, setBiometricTypeName] = useState('Biometric');
  const [biometricLoading, setBiometricLoading] = useState(false);

  // Refs for input focus management
  const passwordInputRef = useRef<TextInput>(null);

  // Check biometric availability on mount
  useEffect(() => {
    checkBiometric();
  }, []);

  const checkBiometric = async () => {
    const supported = await BiometricService.isSupported();
    if (supported) {
      const enabled = await BiometricService.isEnabled();
      setBiometricEnabled(enabled);
      const typeName = await BiometricService.getAuthTypeName();
      setBiometricTypeName(typeName);
    }
  };

  // Handle biometric login
  const handleBiometricLogin = async () => {
    setBiometricLoading(true);
    try {
      const result = await BiometricService.authenticate(`Use ${biometricTypeName} to login`);
      if (result.success) {
        // Get stored credentials and login automatically
        const credentials = await BiometricService.getStoredCredentials();
        if (credentials) {
          await login(credentials.email, credentials.password);
          // Navigation handled automatically by auth state
        } else {
          Alert.alert('No Saved Credentials', 'Please login with email/password first, then enable biometric in Settings.');
        }
      } else {
        Alert.alert('Authentication Failed', result.error || 'Please try again.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Biometric authentication failed');
    } finally {
      setBiometricLoading(false);
    }
  };

  // Email validation
  const validateEmail = (value: string): string | undefined => {
    if (!value.trim()) {
      return 'Email is required';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) {
      return 'Please enter a valid email address';
    }
    return undefined;
  };

  // Password validation
  const validatePassword = (value: string): string | undefined => {
    if (!value) {
      return 'Password is required';
    }
    if (value.length < 6) {
      return 'Password must be at least 6 characters';
    }
    return undefined;
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);

    if (emailError) errors.email = emailError;
    if (passwordError) errors.password = passwordError;

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle field blur for validation
  const handleBlur = (field: 'email' | 'password') => {
    setTouched(prev => ({ ...prev, [field]: true }));

    if (field === 'email') {
      const error = validateEmail(email);
      setFormErrors(prev => ({ ...prev, email: error }));
    } else if (field === 'password') {
      const error = validatePassword(password);
      setFormErrors(prev => ({ ...prev, password: error }));
    }
  };

  // Handle login
  const handleLogin = async () => {
    clearError();

    // Mark all fields as touched
    setTouched({ email: true, password: true });

    if (!validateForm()) {
      return;
    }

    try {
      await login(email.trim(), password);
      // Navigation is automatically handled by AppNavigator based on auth state
    } catch (err: any) {
      Alert.alert(
        'Login Failed',
        err.message || 'Please check your credentials and try again.',
        [{ text: 'OK' }]
      );
    }
  };

  // Navigate to register
  const handleGoToRegister = () => {
    clearError();
    navigation.navigate('Register');
  };

  // Navigate to forgot password
  const handleForgotPassword = () => {
    Alert.alert(
      'Reset Password',
      'Enter your email address to receive password reset instructions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Email',
          onPress: () => {
            if (email.trim()) {
              Alert.alert('Email Sent', 'Check your inbox for password reset instructions.');
            } else {
              Alert.alert('Error', 'Please enter your email address first.');
            }
          },
        },
      ]
    );
  };

  // Dynamic styles based on theme
  const dynamicStyles = {
    container: {
      backgroundColor: colors.background,
    },
    title: {
      color: colors.text,
    },
    subtitle: {
      color: colors.textSecondary,
    },
    inputContainer: {
      backgroundColor: colors.inputBackground,
      borderColor: colors.border,
    },
    input: {
      color: colors.text,
    },
    label: {
      color: colors.text,
    },
    errorText: {
      color: colors.error,
    },
    forgotPassword: {
      color: colors.link,
    },
    button: {
      backgroundColor: colors.buttonPrimary,
    },
    secondaryButton: {
      borderColor: colors.border,
    },
    secondaryButtonText: {
      color: colors.text,
    },
    dividerText: {
      color: colors.textMuted,
    },
    card: {
      backgroundColor: colors.card,
      shadowColor: colors.shadow,
    },
  };

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerContainer}>
            <View style={[styles.logoContainer, { backgroundColor: colors.primary }]}>
              <Text style={styles.logoText}>LMS</Text>
            </View>
            <Text style={[styles.title, dynamicStyles.title]}>{t('auth.welcomeBack')}</Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              {t('auth.signInSubtitle')}
            </Text>
          </View>

          {/* Form Card */}
          <View style={[styles.formCard, dynamicStyles.card]}>
            {/* Biometric Login Button - Show only if enabled */}
            {biometricEnabled && (
              <>
                <TouchableOpacity
                  style={[styles.biometricButton, { borderColor: colors.primary }]}
                  onPress={handleBiometricLogin}
                  disabled={biometricLoading || isLoading}
                  activeOpacity={0.8}
                >
                  {biometricLoading ? (
                    <ActivityIndicator color={colors.primary} size="small" />
                  ) : (
                    <>
                      <Text style={[styles.biometricIcon]}>
                        {biometricTypeName === 'Face ID' ? '👤' : '👆'}
                      </Text>
                      <Text style={[styles.biometricButtonText, { color: colors.primary }]}>
                        {t('auth.loginWithBiometric', { type: biometricTypeName })}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <View style={styles.dividerContainer}>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                  <Text style={[styles.dividerText, dynamicStyles.dividerText]}>or</Text>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                </View>
              </>
            )}

            {/* Email Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>{t('auth.email')}</Text>
              <View
                style={[
                  styles.inputContainer,
                  dynamicStyles.inputContainer,
                  touched.email && formErrors.email && styles.inputError,
                ]}
              >
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="Enter your email"
                  placeholderTextColor={colors.placeholder}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (touched.email) {
                      setFormErrors(prev => ({ ...prev, email: validateEmail(text) }));
                    }
                  }}
                  onBlur={() => handleBlur('email')}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  editable={!isLoading}
                  accessibilityLabel="Email address input"
                  accessibilityHint="Enter your email address to login"
                />
              </View>
              {touched.email && formErrors.email && (
                <Text style={[styles.errorText, dynamicStyles.errorText]}>
                  {formErrors.email}
                </Text>
              )}
            </View>

            {/* Password Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>{t('auth.password')}</Text>
              <View
                style={[
                  styles.inputContainer,
                  dynamicStyles.inputContainer,
                  touched.password && formErrors.password && styles.inputError,
                ]}
              >
                <TextInput
                  ref={passwordInputRef}
                  style={[styles.input, dynamicStyles.input, styles.passwordInput]}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.placeholder}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (touched.password) {
                      setFormErrors(prev => ({ ...prev, password: validatePassword(text) }));
                    }
                  }}
                  onBlur={() => handleBlur('password')}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password"
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                  editable={!isLoading}
                  accessibilityLabel="Password input"
                  accessibilityHint="Enter your password to login"
                />
                <TouchableOpacity
                  style={styles.showPasswordButton}
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  accessibilityRole="button"
                >
                  <Text style={[styles.showPasswordText, { color: colors.link }]}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </TouchableOpacity>
              </View>
              {touched.password && formErrors.password && (
                <Text style={[styles.errorText, dynamicStyles.errorText]}>
                  {formErrors.password}
                </Text>
              )}
            </View>

            {/* Forgot Password Link */}
            <TouchableOpacity
              style={styles.forgotPasswordContainer}
              onPress={handleForgotPassword}
              disabled={isLoading}
            >
              <Text style={[styles.forgotPassword, dynamicStyles.forgotPassword]}>
                {t('auth.forgotPassword')}
              </Text>
            </TouchableOpacity>

            {/* API Error Display */}
            {error && (
              <View style={styles.apiErrorContainer}>
                <Text style={[styles.apiErrorText, dynamicStyles.errorText]}>
                  {error}
                </Text>
              </View>
            )}

            {/* Login Button */}
            <TouchableOpacity
              style={[
                styles.button,
                dynamicStyles.button,
                isLoading && styles.buttonDisabled,
              ]}
              onPress={handleLogin}
              disabled={isLoading}
              activeOpacity={0.8}
              accessibilityLabel="Sign in button"
              accessibilityHint="Double tap to sign in to your account"
              accessibilityRole="button"
              accessibilityState={{ disabled: isLoading }}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.buttonText}>{t('auth.login')}</Text>
              )}
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerContainer}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, dynamicStyles.dividerText]}>or</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            {/* Register Button */}
            <TouchableOpacity
              style={[styles.secondaryButton, dynamicStyles.secondaryButton]}
              onPress={handleGoToRegister}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              <Text style={[styles.secondaryButtonText, dynamicStyles.secondaryButtonText]}>
                Create New Account
              </Text>
            </TouchableOpacity>
          </View>

          {/* Demo Credentials Info */}
          <View style={styles.demoInfoContainer}>
            <Text style={[styles.demoInfoTitle, { color: colors.textSecondary }]}>
              Demo Credentials
            </Text>
            <Text style={[styles.demoInfoText, { color: colors.textMuted }]}>
              Admin: admin@lms.com / password123
            </Text>
            <Text style={[styles.demoInfoText, { color: colors.textMuted }]}>
              Student: student@lms.com / password123
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  headerContainer: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 32,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
  },
  formCard: {
    borderRadius: 16,
    padding: 24,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  inputError: {
    borderColor: '#EF4444',
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
  },
  passwordInput: {
    paddingRight: 50,
  },
  showPasswordButton: {
    position: 'absolute',
    right: 16,
    padding: 4,
  },
  showPasswordText: {
    fontSize: 14,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 12,
    marginTop: 6,
  },
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginBottom: 24,
  },
  forgotPassword: {
    fontSize: 14,
    fontWeight: '600',
  },
  apiErrorContainer: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  apiErrorText: {
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    paddingHorizontal: 16,
    fontSize: 14,
  },
  secondaryButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  demoInfoContainer: {
    marginTop: 24,
    alignItems: 'center',
    paddingBottom: 20,
  },
  demoInfoTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  demoInfoText: {
    fontSize: 12,
    marginBottom: 4,
  },
  biometricButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 0,
  },
  biometricIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  biometricButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
