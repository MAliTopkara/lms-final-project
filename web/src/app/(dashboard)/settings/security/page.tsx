'use client';

import React, { useState, useEffect } from 'react';
import { authApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/ui/Button';

export default function SecuritySettingsPage() {
    const { user, refreshUser } = useAuth();
    const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [showSetup, setShowSetup] = useState(false);
    const [setupData, setSetupData] = useState<{ secret: string; qrCode: string } | null>(null);
    const [verifyToken, setVerifyToken] = useState('');
    const [disableToken, setDisableToken] = useState('');
    const [showDisable, setShowDisable] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    useEffect(() => {
        const fetch2FAStatus = async () => {
            try {
                const res = await authApi.get2FAStatus();
                setTwoFactorEnabled(res.data.twoFactorEnabled);
            } catch (err) {
                console.error('Failed to fetch 2FA status:', err);
            } finally {
                setIsLoading(false);
            }
        };
        fetch2FAStatus();
    }, []);

    const handleSetup2FA = async () => {
        setError(null);
        setSuccess(null);
        try {
            const res = await authApi.setup2FA();
            setSetupData({
                secret: res.data.secret,
                qrCode: res.data.qrCode,
            });
            setShowSetup(true);
        } catch (err: any) {
            setError(err.response?.data?.message || '2FA kurulumu başarısız');
        }
    };

    const handleVerify2FA = async () => {
        if (!verifyToken || verifyToken.length !== 6) {
            setError('Lütfen 6 haneli kodu girin');
            return;
        }
        setError(null);
        try {
            await authApi.verify2FA(verifyToken);
            setSuccess('2FA başarıyla etkinleştirildi!');
            setTwoFactorEnabled(true);
            setShowSetup(false);
            setSetupData(null);
            setVerifyToken('');
            refreshUser();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Doğrulama kodu geçersiz');
        }
    };

    const handleDisable2FA = async () => {
        if (!disableToken || disableToken.length !== 6) {
            setError('Lütfen 6 haneli kodu girin');
            return;
        }
        setError(null);
        try {
            await authApi.disable2FA(disableToken);
            setSuccess('2FA devre dışı bırakıldı');
            setTwoFactorEnabled(false);
            setShowDisable(false);
            setDisableToken('');
            refreshUser();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Doğrulama kodu geçersiz');
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto p-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                🔐 Güvenlik Ayarları
            </h1>

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400">
                    {error}
                </div>
            )}

            {success && (
                <div className="mb-4 p-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg text-green-700 dark:text-green-400">
                    {success}
                </div>
            )}

            {/* 2FA Section */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                            İki Faktörlü Doğrulama (2FA)
                        </h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            Google Authenticator veya benzeri uygulamalarla hesabınızı koruyun
                        </p>
                    </div>
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${twoFactorEnabled
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                        }`}>
                        {twoFactorEnabled ? '✓ Aktif' : 'Pasif'}
                    </div>
                </div>

                {!twoFactorEnabled && !showSetup && (
                    <Button onClick={handleSetup2FA}>
                        2FA Etkinleştir
                    </Button>
                )}

                {twoFactorEnabled && !showDisable && (
                    <Button variant="danger" onClick={() => setShowDisable(true)}>
                        2FA Devre Dışı Bırak
                    </Button>
                )}

                {/* Setup Flow */}
                {showSetup && setupData && (
                    <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                        <h3 className="font-medium text-gray-900 dark:text-white mb-3">
                            1. QR Kodunu Tarayın
                        </h3>
                        <div className="flex flex-col items-center mb-4">
                            <img
                                src={setupData.qrCode}
                                alt="2FA QR Code"
                                className="w-48 h-48 rounded-lg border border-gray-300 dark:border-gray-600"
                            />
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                                Google Authenticator veya benzeri bir uygulama ile tarayın
                            </p>
                        </div>

                        <div className="mb-4">
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">
                                veya bu kodu manuel olarak girin:
                            </p>
                            <code className="block p-2 bg-gray-100 dark:bg-gray-800 rounded text-sm font-mono text-gray-900 dark:text-white break-all">
                                {setupData.secret}
                            </code>
                        </div>

                        <h3 className="font-medium text-gray-900 dark:text-white mb-3">
                            2. Doğrulama Kodunu Girin
                        </h3>
                        <div className="flex gap-3">
                            <input
                                type="text"
                                value={verifyToken}
                                onChange={(e) => setVerifyToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="123456"
                                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-center text-xl tracking-widest"
                                maxLength={6}
                            />
                            <Button onClick={handleVerify2FA}>
                                Doğrula
                            </Button>
                        </div>

                        <button
                            onClick={() => { setShowSetup(false); setSetupData(null); }}
                            className="mt-4 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                        >
                            İptal
                        </button>
                    </div>
                )}

                {/* Disable Flow */}
                {showDisable && (
                    <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                        <h3 className="font-medium text-red-800 dark:text-red-300 mb-3">
                            2FA Devre Dışı Bırak
                        </h3>
                        <p className="text-sm text-red-700 dark:text-red-400 mb-4">
                            2FA'yı devre dışı bırakmak için mevcut doğrulama kodunuzu girin.
                        </p>
                        <div className="flex gap-3">
                            <input
                                type="text"
                                value={disableToken}
                                onChange={(e) => setDisableToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="123456"
                                className="flex-1 px-4 py-2 border border-red-300 dark:border-red-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-center text-xl tracking-widest"
                                maxLength={6}
                            />
                            <Button variant="danger" onClick={handleDisable2FA}>
                                Devre Dışı Bırak
                            </Button>
                        </div>
                        <button
                            onClick={() => { setShowDisable(false); setDisableToken(''); }}
                            className="mt-4 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                        >
                            İptal
                        </button>
                    </div>
                )}
            </div>

            {/* Password Info */}
            <div className="mt-6 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Şifre Politikası
                </h2>
                <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                    <li className="flex items-center gap-2">
                        <span className="text-green-500">✓</span> En az 8 karakter
                    </li>
                    <li className="flex items-center gap-2">
                        <span className="text-green-500">✓</span> En az bir büyük harf (A-Z)
                    </li>
                    <li className="flex items-center gap-2">
                        <span className="text-green-500">✓</span> En az bir küçük harf (a-z)
                    </li>
                    <li className="flex items-center gap-2">
                        <span className="text-green-500">✓</span> En az bir rakam (0-9)
                    </li>
                    <li className="flex items-center gap-2">
                        <span className="text-green-500">✓</span> En az bir özel karakter (!@#$%^&*)
                    </li>
                </ul>
            </div>
        </div>
    );
}
