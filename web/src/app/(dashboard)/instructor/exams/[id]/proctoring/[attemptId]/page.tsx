'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { examApi } from '@/lib/api';
import Button from '@/components/ui/Button';

interface Snapshot {
    timestamp: string;
    imageData: string;
    metadata?: {
        questionIndex?: number;
        faceCount?: number;
    };
}

interface Violation {
    timestamp: string;
    type: string;
    severity: string;
    details?: string;
}

interface AttemptData {
    id: string;
    status: string;
    score?: number;
    startedAt: string;
    completedAt?: string;
    user: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
    };
    proctoringData?: {
        snapshots: Snapshot[];
        violations: Violation[];
        events?: any[];
    };
    violationFlags?: Violation[];
}

export default function ProctoringReviewPage() {
    const params = useParams();
    const router = useRouter();
    const { user, isLoading: authLoading } = useAuth();

    const examId = params.id as string;
    const attemptId = params.attemptId as string;

    const [attempt, setAttempt] = useState<AttemptData | null>(null);
    const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
    const [violations, setViolations] = useState<Violation[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedSnapshot, setSelectedSnapshot] = useState<Snapshot | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    useEffect(() => {
        const fetchProctoringData = async () => {
            try {
                setIsLoading(true);

                // Fetch attempt details
                const attemptRes = await examApi.getAttemptDetails(attemptId);
                console.log('[PROCTORING REVIEW] Response:', attemptRes.data);
                console.log('[PROCTORING REVIEW] proctoringData:', attemptRes.data.proctoringData);
                setAttempt(attemptRes.data);

                // Extract proctoring data
                const proctoringData = attemptRes.data.proctoringData || { snapshots: [], violations: [], events: [] };
                console.log('[PROCTORING REVIEW] Snapshots count:', proctoringData.snapshots?.length);
                setSnapshots(proctoringData.snapshots || []);
                setViolations(proctoringData.violations || attemptRes.data.violationFlags || []);

                // Calculate total pages (20 per page)
                setTotalPages(Math.ceil((proctoringData.snapshots?.length || 0) / 20));

            } catch (err: any) {
                console.error('Failed to fetch proctoring data:', err);
                setError(err.response?.data?.message || 'Failed to load proctoring data');
            } finally {
                setIsLoading(false);
            }
        };

        if (!authLoading && user) {
            fetchProctoringData();
        }
    }, [attemptId, authLoading, user]);

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('tr-TR');
    };

    const getSeverityColor = (severity: string) => {
        switch (severity) {
            case 'high': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
            case 'medium': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400';
            case 'warning': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
            default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };

    const getViolationTypeLabel = (type: string) => {
        switch (type) {
            case 'face_not_detected': return 'Yüz Tespit Edilemedi';
            case 'multiple_faces': return 'Birden Fazla Yüz';
            case 'tab_switch': return 'Sekme Değişikliği';
            case 'fullscreen_exit': return 'Tam Ekrandan Çıkış';
            default: return type;
        }
    };

    // Paginate snapshots
    const paginatedSnapshots = snapshots.slice((currentPage - 1) * 20, currentPage * 20);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <div className="text-red-500 text-xl mb-4">⚠️ {error}</div>
                    <Button onClick={() => router.back()}>Geri Dön</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-6">
                <button
                    onClick={() => router.back()}
                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 mb-4 flex items-center gap-2"
                >
                    ← Geri
                </button>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Gözetleme Raporu
                </h1>
                {attempt && (
                    <p className="text-gray-600 dark:text-gray-400 mt-1">
                        {attempt.user.firstName} {attempt.user.lastName} ({attempt.user.email})
                    </p>
                )}
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="text-sm text-gray-500 dark:text-gray-400">Toplam Snapshot</div>
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{snapshots.length}</div>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="text-sm text-gray-500 dark:text-gray-400">İhlal Sayısı</div>
                    <div className="text-2xl font-bold text-red-600 dark:text-red-400">{violations.length}</div>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="text-sm text-gray-500 dark:text-gray-400">Başlangıç</div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {attempt?.startedAt ? formatDate(attempt.startedAt) : '-'}
                    </div>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="text-sm text-gray-500 dark:text-gray-400">Durum</div>
                    <div className={`text-sm font-medium ${attempt?.status === 'submitted' || attempt?.status === 'graded'
                        ? 'text-green-600 dark:text-green-400'
                        : 'text-yellow-600 dark:text-yellow-400'
                        }`}>
                        {attempt?.status === 'submitted' ? 'Tamamlandı' :
                            attempt?.status === 'graded' ? 'Notlandırıldı' :
                                attempt?.status === 'in_progress' ? 'Devam Ediyor' : attempt?.status}
                    </div>
                </div>
            </div>

            {/* Violations Timeline */}
            {violations.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                        ⚠️ İhlaller ({violations.length})
                    </h2>
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                        {violations.map((violation, idx) => (
                            <div
                                key={idx}
                                className={`p-3 rounded-lg flex items-start gap-3 ${getSeverityColor(violation.severity)}`}
                            >
                                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/50 flex items-center justify-center text-sm font-bold">
                                    {idx + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-medium">{getViolationTypeLabel(violation.type)}</div>
                                    {violation.details && (
                                        <div className="text-sm opacity-80">{violation.details}</div>
                                    )}
                                    <div className="text-xs opacity-60 mt-1">
                                        {formatDate(violation.timestamp)}
                                    </div>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded-full ${violation.severity === 'high' ? 'bg-red-200 text-red-900' :
                                    violation.severity === 'medium' ? 'bg-orange-200 text-orange-900' :
                                        'bg-yellow-200 text-yellow-900'
                                    }`}>
                                    {violation.severity === 'high' ? 'Yüksek' :
                                        violation.severity === 'medium' ? 'Orta' : 'Düşük'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Snapshot Gallery */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    📸 Webcam Kayıtları ({snapshots.length})
                </h2>

                {snapshots.length === 0 ? (
                    <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                        Bu sınav için webcam kaydı bulunmuyor.
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                            {paginatedSnapshots.map((snapshot, idx) => (
                                <div
                                    key={idx}
                                    className="relative group cursor-pointer"
                                    onClick={() => setSelectedSnapshot(snapshot)}
                                >
                                    <img
                                        src={snapshot.imageData}
                                        alt={`Snapshot ${idx + 1}`}
                                        className="w-full h-32 object-cover rounded-lg border border-gray-200 dark:border-gray-700 group-hover:border-blue-500 transition-colors"
                                    />
                                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-1 rounded-b-lg">
                                        <div>{new Date(snapshot.timestamp).toLocaleTimeString('tr-TR')}</div>
                                        {snapshot.metadata?.faceCount !== undefined && (
                                            <div className={snapshot.metadata.faceCount === 1 ? 'text-green-400' : 'text-red-400'}>
                                                Yüz: {snapshot.metadata.faceCount}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="flex justify-center gap-2 mt-6">
                                <Button
                                    variant="secondary"
                                    disabled={currentPage === 1}
                                    onClick={() => setCurrentPage(prev => prev - 1)}
                                >
                                    ← Önceki
                                </Button>
                                <span className="flex items-center px-4 text-gray-600 dark:text-gray-400">
                                    {currentPage} / {totalPages}
                                </span>
                                <Button
                                    variant="secondary"
                                    disabled={currentPage === totalPages}
                                    onClick={() => setCurrentPage(prev => prev + 1)}
                                >
                                    Sonraki →
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Full-size Snapshot Modal */}
            {selectedSnapshot && (
                <div
                    className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
                    onClick={() => setSelectedSnapshot(null)}
                >
                    <div className="max-w-4xl max-h-[90vh] relative">
                        <img
                            src={selectedSnapshot.imageData}
                            alt="Full size snapshot"
                            className="max-w-full max-h-[80vh] object-contain rounded-lg"
                        />
                        <div className="absolute bottom-4 left-4 right-4 bg-black/60 text-white p-3 rounded-lg">
                            <div className="flex justify-between items-center">
                                <div>
                                    <div className="font-medium">{formatDate(selectedSnapshot.timestamp)}</div>
                                    {selectedSnapshot.metadata?.questionIndex !== undefined && (
                                        <div className="text-sm opacity-80">Soru: {selectedSnapshot.metadata.questionIndex + 1}</div>
                                    )}
                                </div>
                                {selectedSnapshot.metadata?.faceCount !== undefined && (
                                    <div className={`text-lg font-bold ${selectedSnapshot.metadata.faceCount === 1 ? 'text-green-400' : 'text-red-400'
                                        }`}>
                                        {selectedSnapshot.metadata.faceCount === 0 ? '⚠️ Yüz Yok' :
                                            selectedSnapshot.metadata.faceCount === 1 ? '✓ 1 Yüz' :
                                                `⚠️ ${selectedSnapshot.metadata.faceCount} Yüz`}
                                    </div>
                                )}
                            </div>
                        </div>
                        <button
                            className="absolute top-4 right-4 bg-white/20 hover:bg-white/40 text-white w-10 h-10 rounded-full flex items-center justify-center text-xl"
                            onClick={() => setSelectedSnapshot(null)}
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
