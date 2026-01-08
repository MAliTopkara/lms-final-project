import React, { useState, useRef } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';

interface RegisterScreenProps {
  navigation: any;
}

interface FormData {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface FormErrors {
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

interface TouchedFields {
  firstName: boolean;
  lastName: boolean;
  username: boolean;
  email: boolean;
  password: boolean;
  confirmPassword: boolean;
}

export default function RegisterScreen({ navigation }: RegisterScreenProps) {
  const { register, isLoading, error, clearError } = useAuth();
  const { colors, isDark } = useTheme();

  // Form state
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<TouchedFields>({
    firstName: false,
    lastName: false,
    username: false,
    email: false,
    password: false,
    confirmPassword: false,
  });

  // Refs for input focus management
  const lastNameInputRef = useRef<TextInput>(null);
  const usernameInputRef = useRef<TextInput>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);

  // Validation functions
  const validateFirstName = (value: string): string | undefined => {
    if (!value.trim()) return 'First name is required';
    if (value.trim().length < 2) return 'First name must be at least 2 characters';
    return undefined;
  };

  const validateLastName = (value: string): string | undefined => {
    if (!value.trim()) return 'Last name is required';
    if (value.trim().length < 2) return 'Last name must be at least 2 characters';
    return undefined;
  };

  const validateUsername = (value: string): string | undefined => {
    if (!value.trim()) return 'Username is required';
    if (value.trim().length < 3) return 'Username must be at least 3 characters';
    if (!/^[a-zA-Z0-9_]+$/.test(value)) return 'Username can only contain letters, numbers, and underscores';
    return undefined;
  };

  const validateEmail = (value: string): string | undefined => {
    if (!value.trim()) return 'Email is required';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) return 'Please enter a valid email address';
    return undefined;
  };

  const validatePassword = (value: string): string | undefined => {
    if (!value) return 'Password is required';
    if (value.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(value)) return 'Password must contain at least one uppercase letter';
    if (!/[a-z]/.test(value)) return 'Password must contain at least one lowercase letter';
    if (!/[0-9]/.test(value)) return 'Password must contain at least one number';
    return undefined;
  };

  const validateConfirmPassword = (value: string): string | undefined => {
    if (!value) return 'Please confirm your password';
    if (value !== formData.password) return 'Passwords do not match';
    return undefined;
  };

  // Update form field
  const updateField = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));

    // Validate on change if field was touched
    if (touched[field]) {
      let error: string | undefined;
      switch (field) {
        case 'firstName':
          error = validateFirstName(value);
          break;
        case 'lastName':
          error = validateLastName(value);
          break;
        case 'username':
          error = validateUsername(value);
          break;
        case 'email':
          error = validateEmail(value);
          break;
        case 'password':
          error = validatePassword(value);
          // Also revalidate confirm password when password changes
          if (touched.confirmPassword && formData.confirmPassword) {
            const confirmError = value !== formData.confirmPassword ? 'Passwords do not match' : undefined;
            setFormErrors(prev => ({ ...prev, confirmPassword: confirmError }));
          }
          break;
        case 'confirmPassword':
          error = value !== formData.password ? 'Passwords do not match' : undefined;
          break;
      }
      setFormErrors(prev => ({ ...prev, [field]: error }));
    }
  };

  // Handle field blur
  const handleBlur = (field: keyof FormData) => {
    setTouched(prev => ({ ...prev, [field]: true }));

    let error: string | undefined;
    switch (field) {
      case 'firstName':
        error = validateFirstName(formData.firstName);
        break;
      case 'lastName':
        error = validateLastName(formData.lastName);
        break;
      case 'username':
        error = validateUsername(formData.username);
        break;
      case 'email':
        error = validateEmail(formData.email);
        break;
      case 'password':
        error = validatePassword(formData.password);
        break;
      case 'confirmPassword':
        error = validateConfirmPassword(formData.confirmPassword);
        break;
    }
    setFormErrors(prev => ({ ...prev, [field]: error }));
  };

  // Validate entire form
  const validateForm = (): boolean => {
    const errors: FormErrors = {
      firstName: validateFirstName(formData.firstName),
      lastName: validateLastName(formData.lastName),
      username: validateUsername(formData.username),
      email: validateEmail(formData.email),
      password: validatePassword(formData.password),
      confirmPassword: validateConfirmPassword(formData.confirmPassword),
    };

    setFormErrors(errors);
    return !Object.values(errors).some(error => error !== undefined);
  };

  // Handle registration
  const handleRegister = async () => {
    clearError();

    // Mark all fields as touched
    setTouched({
      firstName: true,
      lastName: true,
      username: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    if (!validateForm()) {
      return;
    }

    try {
      await register({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        username: formData.username.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });
      // Navigation will be handled by AppNavigator based on auth state
      navigation.replace('Main');
    } catch (err: any) {
      Alert.alert(
        'Registration Failed',
        err.message || 'Please check your information and try again.',
        [{ text: 'OK' }]
      );
    }
  };

  // Navigate back to login
  const handleGoToLogin = () => {
    clearError();
    navigation.goBack();
  };

  // Get password strength indicator
  const getPasswordStrength = (): { level: number; text: string; color: string } => {
    const password = formData.password;
    let strength = 0;

    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;

    if (strength <= 2) return { level: 1, text: 'Weak', color: colors.error };
    if (strength <= 4) return { level: 2, text: 'Medium', color: colors.warning };
    return { level: 3, text: 'Strong', color: colors.success };
  };

  // Dynamic styles based on theme
  const dynamicStyles = {
    container: { backgroundColor: colors.background },
    title: { color: colors.text },
    subtitle: { color: colors.textSecondary },
    inputContainer: { backgroundColor: colors.inputBackground, borderColor: colors.border },
    input: { color: colors.text },
    label: { color: colors.text },
    errorText: { color: colors.error },
    button: { backgroundColor: colors.buttonPrimary },
    secondaryButton: { borderColor: colors.border },
    secondaryButtonText: { color: colors.text },
    card: { backgroundColor: colors.card, shadowColor: colors.shadow },
    helperText: { color: colors.textMuted },
  };

  const passwordStrength = getPasswordStrength();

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
            <TouchableOpacity style={styles.backButton} onPress={handleGoToLogin}>
              <Text style={[styles.backButtonText, { color: colors.link }]}>Back to Login</Text>
            </TouchableOpacity>
            <Text style={[styles.title, dynamicStyles.title]}>Create Account</Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              Start your learning journey today
            </Text>
          </View>

          {/* Form Card */}
          <View style={[styles.formCard, dynamicStyles.card]}>
            {/* Name Row */}
            <View style={styles.nameRow}>
              {/* First Name */}
              <View style={[styles.inputGroup, styles.halfWidth]}>
                <Text style={[styles.label, dynamicStyles.label]}>First Name</Text>
                <View
                  style={[
                    styles.inputContainer,
                    dynamicStyles.inputContainer,
                    touched.firstName && formErrors.firstName && styles.inputError,
                  ]}
                >
                  <TextInput
                    style={[styles.input, dynamicStyles.input]}
                    placeholder="First"
                    placeholderTextColor={colors.placeholder}
                    value={formData.firstName}
                    onChangeText={(text) => updateField('firstName', text)}
                    onBlur={() => handleBlur('firstName')}
                    autoCapitalize="words"
                    autoComplete="given-name"
                    returnKeyType="next"
                    onSubmitEditing={() => lastNameInputRef.current?.focus()}
                    editable={!isLoading}
                  />
                </View>
                {touched.firstName && formErrors.firstName && (
                  <Text style={[styles.errorText, dynamicStyles.errorText]}>
                    {formErrors.firstName}
                  </Text>
                )}
              </View>

              {/* Last Name */}
              <View style={[styles.inputGroup, styles.halfWidth]}>
                <Text style={[styles.label, dynamicStyles.label]}>Last Name</Text>
                <View
                  style={[
                    styles.inputContainer,
                    dynamicStyles.inputContainer,
                    touched.lastName && formErrors.lastName && styles.inputError,
                  ]}
                >
                  <TextInput
                    ref={lastNameInputRef}
                    style={[styles.input, dynamicStyles.input]}
                    placeholder="Last"
                    placeholderTextColor={colors.placeholder}
                    value={formData.lastName}
                    onChangeText={(text) => updateField('lastName', text)}
                    onBlur={() => handleBlur('lastName')}
                    autoCapitalize="words"
                    autoComplete="family-name"
                    returnKeyType="next"
                    onSubmitEditing={() => usernameInputRef.current?.focus()}
                    editable={!isLoading}
                  />
                </View>
                {touched.lastName && formErrors.lastName && (
                  <Text style={[styles.errorText, dynamicStyles.errorText]}>
                    {formErrors.lastName}
                  </Text>
                )}
              </View>
            </View>

            {/* Username */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>Username</Text>
              <View
                style={[
                  styles.inputContainer,
                  dynamicStyles.inputContainer,
                  touched.username && formErrors.username && styles.inputError,
                ]}
              >
                <TextInput
                  ref={usernameInputRef}
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="Choose a username"
                  placeholderTextColor={colors.placeholder}
                  value={formData.username}
                  onChangeText={(text) => updateField('username', text)}
                  onBlur={() => handleBlur('username')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username"
                  returnKeyType="next"
                  onSubmitEditing={() => emailInputRef.current?.focus()}
                  editable={!isLoading}
                />
              </View>
              {touched.username && formErrors.username && (
                <Text style={[styles.errorText, dynamicStyles.errorText]}>
                  {formErrors.username}
                </Text>
              )}
            </View>

            {/* Email */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>Email Address</Text>
              <View
                style={[
                  styles.inputContainer,
                  dynamicStyles.inputContainer,
                  touched.email && formErrors.email && styles.inputError,
                ]}
              >
                <TextInput
                  ref={emailInputRef}
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="Enter your email"
                  placeholderTextColor={colors.placeholder}
                  value={formData.email}
                  onChangeText={(text) => updateField('email', text)}
                  onBlur={() => handleBlur('email')}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  editable={!isLoading}
                />
              </View>
              {touched.email && formErrors.email && (
                <Text style={[styles.errorText, dynamicStyles.errorText]}>
                  {formErrors.email}
                </Text>
              )}
            </View>

            {/* Password */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>Password</Text>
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
                  placeholder="Create a password"
                  placeholderTextColor={colors.placeholder}
                  value={formData.password}
                  onChangeText={(text) => updateField('password', text)}
                  onBlur={() => handleBlur('password')}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password-new"
                  returnKeyType="next"
                  onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                  editable={!isLoading}
                />
                <TouchableOpacity
                  style={styles.showPasswordButton}
                  onPress={() => setShowPassword(!showPassword)}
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
              {/* Password Strength Indicator */}
              {formData.password.length > 0 && (
                <View style={styles.passwordStrengthContainer}>
                  <View style={styles.strengthBars}>
                    {[1, 2, 3].map((level) => (
                      <View
                        key={level}
                        style={[
                          styles.strengthBar,
                          {
                            backgroundColor:
                              level <= passwordStrength.level
                                ? passwordStrength.color
                                : colors.border,
                          },
                        ]}
                      />
                    ))}
                  </View>
                  <Text style={[styles.strengthText, { color: passwordStrength.color }]}>
                    {passwordStrength.text}
                  </Text>
                </View>
              )}
            </View>

            {/* Confirm Password */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>Confirm Password</Text>
              <View
                style={[
                  styles.inputContainer,
                  dynamicStyles.inputContainer,
                  touched.confirmPassword && formErrors.confirmPassword && styles.inputError,
                ]}
              >
                <TextInput
                  ref={confirmPasswordInputRef}
                  style={[styles.input, dynamicStyles.input, styles.passwordInput]}
                  placeholder="Confirm your password"
                  placeholderTextColor={colors.placeholder}
                  value={formData.confirmPassword}
                  onChangeText={(text) => updateField('confirmPassword', text)}
                  onBlur={() => handleBlur('confirmPassword')}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password-new"
                  returnKeyType="done"
                  onSubmitEditing={handleRegister}
                  editable={!isLoading}
                />
                <TouchableOpacity
                  style={styles.showPasswordButton}
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  <Text style={[styles.showPasswordText, { color: colors.link }]}>
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </Text>
                </TouchableOpacity>
              </View>
              {touched.confirmPassword && formErrors.confirmPassword && (
                <Text style={[styles.errorText, dynamicStyles.errorText]}>
                  {formErrors.confirmPassword}
                </Text>
              )}
            </View>

            {/* API Error Display */}
            {error && (
              <View style={styles.apiErrorContainer}>
                <Text style={[styles.apiErrorText, dynamicStyles.errorText]}>{error}</Text>
              </View>
            )}

            {/* Terms Notice */}
            <Text style={[styles.termsText, dynamicStyles.helperText]}>
              By creating an account, you agree to our Terms of Service and Privacy Policy
            </Text>

            {/* Register Button */}
            <TouchableOpacity
              style={[styles.button, dynamicStyles.button, isLoading && styles.buttonDisabled]}
              onPress={handleRegister}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.buttonText}>Create Account</Text>
              )}
            </TouchableOpacity>

            {/* Login Link */}
            <View style={styles.loginLinkContainer}>
              <Text style={[styles.loginLinkText, dynamicStyles.helperText]}>
                Already have an account?{' '}
              </Text>
              <TouchableOpacity onPress={handleGoToLogin} disabled={isLoading}>
                <Text style={[styles.loginLink, { color: colors.link }]}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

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
    paddingVertical: 16,
  },
  headerContainer: {
    marginBottom: 24,
  },
  backButton: {
    marginBottom: 16,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
  },
  formCard: {
    borderRadius: 16,
    padding: 24,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  inputGroup: {
    marginBottom: 16,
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
    paddingVertical: 12,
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
    marginTop: 4,
  },
  passwordStrengthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  strengthBars: {
    flexDirection: 'row',
    flex: 1,
    gap: 4,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
    minWidth: 50,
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
  termsText: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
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
  loginLinkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  loginLinkText: {
    fontSize: 14,
  },
  loginLink: {
    fontSize: 14,
    fontWeight: '600',
  },
});
