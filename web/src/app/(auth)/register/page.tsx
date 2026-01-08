'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { Mail, Lock, User, GraduationCap, AlertCircle } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [passwordRules, setPasswordRules] = useState<any[]>([]);
  const [passwordStrength, setPasswordStrength] = useState(0);

  React.useEffect(() => {
    // Fetch password rules
    import('@/lib/api').then(({ authApi }) => {
      authApi.getPasswordRules().then(res => {
        setPasswordRules(res.data.rules);
      }).catch(console.error);
    });
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (name === 'password') {
      // Calculate strength
      let strength = 0;
      if (value.length >= 8) strength += 20;
      if (/[A-Z]/.test(value)) strength += 20;
      if (/[a-z]/.test(value)) strength += 20;
      if (/[0-9]/.test(value)) strength += 20;
      if (/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(value)) strength += 20;
      setPasswordStrength(strength);
    }
  };

  const checkRule = (regex: string) => {
    return new RegExp(regex).test(formData.password);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (formData.password !== formData.confirmPassword) {
      setError(t('auth.passwordsDoNotMatch'));
      return;
    }

    if (passwordStrength < 100) {
      setError('Lütfen tüm şifre kurallarını karşılayın.');
      return;
    }

    setIsLoading(true);

    try {
      await register({
        email: formData.email,
        username: formData.username,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
      });
      router.push('/');
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.passwordErrors?.[0] || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  const getStrengthColor = () => {
    if (passwordStrength < 40) return 'bg-red-500';
    if (passwordStrength < 80) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50 dark:bg-gray-950">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center space-x-2">
            <GraduationCap className="h-10 w-10 text-blue-600" />
            <span className="text-2xl font-bold text-gray-900 dark:text-white">LMS</span>
          </Link>
          <h2 className="mt-6 text-3xl font-bold text-gray-900 dark:text-white">
            {t('auth.createAccount')}
          </h2>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            {t('auth.startJourney')}
          </p>
        </div>

        <Card variant="elevated">
          <CardContent className="p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <span className="text-sm">{error}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label={t('auth.firstName')}
                  name="firstName"
                  placeholder="John"
                  value={formData.firstName}
                  onChange={handleChange}
                  required
                />
                <Input
                  label={t('auth.lastName')}
                  name="lastName"
                  placeholder="Doe"
                  value={formData.lastName}
                  onChange={handleChange}
                  required
                />
              </div>

              <Input
                label={t('auth.username')}
                name="username"
                placeholder="johndoe"
                value={formData.username}
                onChange={handleChange}
                leftIcon={<User className="h-5 w-5" />}
                required
              />

              <Input
                label={t('auth.email')}
                type="email"
                name="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                leftIcon={<Mail className="h-5 w-5" />}
                required
                autoComplete="email"
              />

              <div>
                <Input
                  label={t('auth.password')}
                  type="password"
                  name="password"
                  placeholder={t('auth.password')}
                  value={formData.password}
                  onChange={handleChange}
                  leftIcon={<Lock className="h-5 w-5" />}
                  required
                />

                {/* Password Strength Indicator */}
                {formData.password && (
                  <div className="mt-2 space-y-2">
                    <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${getStrengthColor()}`}
                        style={{ width: `${passwordStrength}%` }}
                      ></div>
                    </div>
                    <ul className="text-xs space-y-1 text-gray-600 dark:text-gray-400">
                      {passwordRules.map((rule) => (
                        <li key={rule.id} className={`flex items-center gap-1.5 ${checkRule(rule.regex) ? 'text-green-600 dark:text-green-400' : ''}`}>
                          <span className={checkRule(rule.regex) ? 'text-green-500' : 'text-gray-300'}>
                            {checkRule(rule.regex) ? '✓' : '•'}
                          </span>
                          {rule.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <Input
                label={t('auth.confirmPassword')}
                type="password"
                name="confirmPassword"
                placeholder={t('auth.confirmPassword')}
                value={formData.confirmPassword}
                onChange={handleChange}
                leftIcon={<Lock className="h-5 w-5" />}
                required
              />

              <div className="flex items-start">
                <input
                  id="terms"
                  type="checkbox"
                  required
                  className="h-4 w-4 mt-0.5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="terms" className="ml-2 text-sm text-gray-600 dark:text-gray-400">
                  {t('auth.agreeTo')}{' '}
                  <Link href="/terms" className="text-blue-600 hover:underline">
                    {t('auth.terms')}
                  </Link>{' '}
                  {t('auth.and')}{' '}
                  <Link href="/privacy" className="text-blue-600 hover:underline">
                    {t('auth.privacy')}
                  </Link>
                </label>
              </div>

              <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
                {t('auth.createAccount')}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-gray-600 dark:text-gray-400">
          {t('auth.dontHaveAccount')}{' '}
          <Link href="/login" className="text-blue-600 hover:text-blue-500 font-medium">
            {t('auth.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
