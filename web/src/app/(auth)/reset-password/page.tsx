'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { Lock, GraduationCap, AlertCircle } from 'lucide-react';

function ResetPasswordContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    // Password validation state
    const [passwordRules, setPasswordRules] = useState<any[]>([]);
    const [passwordStrength, setPasswordStrength] = useState(0);

    useEffect(() => {
        // Redirect if no token
        if (!token) {
            router.replace('/login');
            return;
        }

        // Fetch password rules
        authApi.getPasswordRules().then(res => {
            setPasswordRules(res.data.rules);
        }).catch(console.error);
    }, [token, router]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { value } = e.target;
        setPassword(value);

        // Calculate strength
        let strength = 0;
        if (value.length >= 8) strength += 20;
        if (/[A-Z]/.test(value)) strength += 20;
        if (/[a-z]/.test(value)) strength += 20;
        if (/[0-9]/.test(value)) strength += 20;
        if (/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(value)) strength += 20;
        setPasswordStrength(strength);
    };

    const checkRule = (regex: string) => {
        return new RegExp(regex).test(password);
    };

    const getStrengthColor = () => {
        if (passwordStrength < 40) return 'bg-red-500';
        if (passwordStrength < 80) return 'bg-yellow-500';
        return 'bg-green-500';
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (passwordStrength < 100) {
            setError('Please satisfy all password security rules');
            return;
        }

        setIsLoading(true);

        try {
            await authApi.resetPassword(token!, password);
            setIsSuccess(true);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to reset password. Token may be invalid or expired.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 dark:bg-gray-950">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <Link href="/" className="flex justify-center mb-6">
                    <GraduationCap className="h-12 w-12 text-blue-600" />
                </Link>
                <h2 className="text-center text-3xl font-extrabold text-gray-900 dark:text-white">
                    Set new password
                </h2>
                <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
                    Please enter your new password below.
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <Card>
                    <CardContent className="p-8">
                        {isSuccess ? (
                            <div className="text-center">
                                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 dark:bg-green-900/20 mb-4">
                                    <svg className="h-6 w-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                </div>
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white">Password reset successful</h3>
                                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                                    You can now log in with your new password.
                                </p>
                                <div className="mt-6">
                                    <Link
                                        href="/login"
                                        className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                    >
                                        Go to Login
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <form className="space-y-6" onSubmit={handleSubmit}>
                                {error && (
                                    <div className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400">
                                        <AlertCircle className="h-5 w-5 flex-shrink-0" />
                                        <span className="text-sm">{error}</span>
                                    </div>
                                )}

                                <div>
                                    <Input
                                        label="New Password"
                                        type="password"
                                        value={password}
                                        onChange={handleChange}
                                        required
                                        leftIcon={<Lock className="h-5 w-5" />}
                                        placeholder="Enter new password"
                                    />

                                    {/* Password Strength Indicator */}
                                    {password && (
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
                                    label="Confirm Password"
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                    leftIcon={<Lock className="h-5 w-5" />}
                                    placeholder="Confirm new password"
                                />

                                <Button
                                    type="submit"
                                    className="w-full"
                                    isLoading={isLoading}
                                >
                                    Reset Password
                                </Button>
                            </form>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

export default function ResetPasswordPage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
            <ResetPasswordContent />
        </Suspense>
    );
}
