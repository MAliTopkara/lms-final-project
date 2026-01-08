'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { rubricApi } from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface RubricLevel {
    score: number;
    label: string;
    description?: string;
}

interface RubricCriterion {
    id: string;
    name: string;
    description?: string;
    weight: number;
    levels: RubricLevel[];
}

interface Rubric {
    id: string;
    name: string;
    description?: string;
    criteria: RubricCriterion[];
    maxScore: number;
    isPublic: boolean;
    usageCount: number;
    createdAt: string;
}

const DEFAULT_LEVELS: RubricLevel[] = [
    { score: 4, label: 'Mükemmel', description: 'Tüm beklentileri aşıyor' },
    { score: 3, label: 'İyi', description: 'Beklentileri karşılıyor' },
    { score: 2, label: 'Orta', description: 'Temel gereksinimleri karşılıyor' },
    { score: 1, label: 'Zayıf', description: 'Geliştirilmesi gerekli' },
    { score: 0, label: 'Yetersiz', description: 'Gereksinimleri karşılamıyor' },
];

export default function RubricsPage() {
    const router = useRouter();
    const { isLoading: authLoading, isInstructor } = useAuth();

    const [rubrics, setRubrics] = useState<Rubric[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [editingRubric, setEditingRubric] = useState<Rubric | null>(null);

    // Form state
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        isPublic: false,
        criteria: [
            { id: crypto.randomUUID(), name: 'Kriter 1', description: '', weight: 100, levels: [...DEFAULT_LEVELS] }
        ] as RubricCriterion[]
    });

    // Fetch rubrics
    const fetchRubrics = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await rubricApi.getAll();
            setRubrics(response.data.rubrics || []);
        } catch (err) {
            console.error('Failed to fetch rubrics:', err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!authLoading && !isInstructor) {
            router.push('/dashboard');
            return;
        }
        if (!authLoading && isInstructor) {
            fetchRubrics();
        }
    }, [authLoading, isInstructor, router, fetchRubrics]);

    // Add criterion
    const addCriterion = () => {
        const totalWeight = formData.criteria.reduce((sum, c) => sum + c.weight, 0);
        setFormData(prev => ({
            ...prev,
            criteria: [
                ...prev.criteria,
                { id: crypto.randomUUID(), name: `Kriter ${prev.criteria.length + 1}`, description: '', weight: Math.max(0, 100 - totalWeight), levels: [...DEFAULT_LEVELS] }
            ]
        }));
    };

    // Remove criterion
    const removeCriterion = (id: string) => {
        setFormData(prev => ({
            ...prev,
            criteria: prev.criteria.filter(c => c.id !== id)
        }));
    };

    // Update criterion
    const updateCriterion = (id: string, field: string, value: any) => {
        setFormData(prev => ({
            ...prev,
            criteria: prev.criteria.map(c => c.id === id ? { ...c, [field]: value } : c)
        }));
    };

    // Save rubric
    const handleSave = async () => {
        if (!formData.name.trim()) {
            setError('Lütfen rubrik adı girin');
            return;
        }

        const totalWeight = formData.criteria.reduce((sum, c) => sum + c.weight, 0);
        if (totalWeight !== 100) {
            setError(`Kriter ağırlıkları toplamı 100 olmalı (şu an: ${totalWeight})`);
            return;
        }

        try {
            if (editingRubric) {
                await rubricApi.update(editingRubric.id, formData);
            } else {
                await rubricApi.create({
                    name: formData.name,
                    description: formData.description,
                    criteria: formData.criteria,
                    isPublic: formData.isPublic,
                });
            }
            setShowModal(false);
            setEditingRubric(null);
            resetForm();
            fetchRubrics();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Rubrik kaydedilemedi');
        }
    };

    // Reset form
    const resetForm = () => {
        setFormData({
            name: '',
            description: '',
            isPublic: false,
            criteria: [{ id: crypto.randomUUID(), name: 'Kriter 1', description: '', weight: 100, levels: [...DEFAULT_LEVELS] }]
        });
        setError(null);
    };

    // Edit rubric
    const handleEdit = (rubric: Rubric) => {
        setEditingRubric(rubric);
        setFormData({
            name: rubric.name,
            description: rubric.description || '',
            isPublic: rubric.isPublic,
            criteria: rubric.criteria
        });
        setShowModal(true);
    };

    // Delete rubric
    const handleDelete = async (id: string) => {
        if (!confirm('Bu rubriği silmek istediğinizden emin misiniz?')) return;
        try {
            await rubricApi.delete(id);
            fetchRubrics();
        } catch (err) {
            console.error('Failed to delete rubric:', err);
        }
    };

    if (authLoading || isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">📋 Rubrik Sistemi</h1>
                    <p className="text-gray-600 dark:text-gray-400">Açık uçlu soruları değerlendirmek için rubrikler oluşturun</p>
                </div>
                <Button onClick={() => { resetForm(); setShowModal(true); }}>
                    + Yeni Rubrik
                </Button>
            </div>

            {/* Rubric List */}
            <div className="grid gap-4">
                {rubrics.length === 0 ? (
                    <Card>
                        <CardContent className="p-8 text-center">
                            <p className="text-gray-500 dark:text-gray-400">Henüz rubrik oluşturulmadı.</p>
                            <Button className="mt-4" onClick={() => setShowModal(true)}>İlk Rubriği Oluştur</Button>
                        </CardContent>
                    </Card>
                ) : (
                    rubrics.map((rubric) => (
                        <Card key={rubric.id}>
                            <CardContent className="p-4">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h3 className="font-semibold text-gray-900 dark:text-white">{rubric.name}</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{rubric.description || 'Açıklama yok'}</p>
                                        <div className="flex gap-2 mt-2">
                                            <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 rounded">
                                                {rubric.criteria?.length || 0} Kriter
                                            </span>
                                            <span className="text-xs px-2 py-1 bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300 rounded">
                                                Max: {rubric.maxScore} Puan
                                            </span>
                                            <span className="text-xs px-2 py-1 bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400 rounded">
                                                {rubric.usageCount} kez kullanıldı
                                            </span>
                                            {rubric.isPublic && (
                                                <span className="text-xs px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 rounded">
                                                    Herkese Açık
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={() => handleEdit(rubric)}>Düzenle</Button>
                                        <Button variant="ghost" size="sm" onClick={() => handleDelete(rubric.id)} className="text-red-600">Sil</Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))
                )}
            </div>

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                                {editingRubric ? 'Rubrik Düzenle' : 'Yeni Rubrik Oluştur'}
                            </h3>
                        </div>

                        <div className="p-6 space-y-4">
                            {error && (
                                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-3">
                                    <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
                                </div>
                            )}

                            <Input
                                label="Rubrik Adı"
                                value={formData.name}
                                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                placeholder="Örn: Essay Değerlendirme Rubriği"
                            />

                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Açıklama</label>
                                <textarea
                                    value={formData.description}
                                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                                    className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                                    rows={2}
                                />
                            </div>

                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={formData.isPublic}
                                    onChange={(e) => setFormData(prev => ({ ...prev, isPublic: e.target.checked }))}
                                    className="rounded"
                                />
                                <span className="text-sm text-gray-700 dark:text-gray-300">Herkese açık yap</span>
                            </label>

                            {/* Criteria */}
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="font-medium text-gray-900 dark:text-white">Kriterler</h4>
                                    <Button variant="outline" size="sm" onClick={addCriterion}>+ Kriter Ekle</Button>
                                </div>

                                {formData.criteria.map((criterion, idx) => (
                                    <div key={criterion.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                                        <div className="flex items-start gap-4">
                                            <div className="flex-1">
                                                <Input
                                                    label={`Kriter ${idx + 1}`}
                                                    value={criterion.name}
                                                    onChange={(e) => updateCriterion(criterion.id, 'name', e.target.value)}
                                                />
                                            </div>
                                            <div className="w-24">
                                                <Input
                                                    label="Ağırlık %"
                                                    type="number"
                                                    value={criterion.weight}
                                                    onChange={(e) => updateCriterion(criterion.id, 'weight', parseInt(e.target.value) || 0)}
                                                    min={0}
                                                    max={100}
                                                />
                                            </div>
                                            {formData.criteria.length > 1 && (
                                                <Button variant="ghost" size="sm" onClick={() => removeCriterion(criterion.id)} className="mt-6 text-red-600">
                                                    ✕
                                                </Button>
                                            )}
                                        </div>
                                        <div className="mt-2 text-xs text-gray-500">
                                            Seviyeler: {criterion.levels.map(l => `${l.label} (${l.score})`).join(', ')}
                                        </div>
                                    </div>
                                ))}

                                <div className="text-sm text-gray-500">
                                    Toplam Ağırlık: <span className={formData.criteria.reduce((sum, c) => sum + c.weight, 0) === 100 ? 'text-green-600' : 'text-red-600'}>
                                        {formData.criteria.reduce((sum, c) => sum + c.weight, 0)}%
                                    </span> (100% olmalı)
                                </div>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
                            <Button variant="ghost" onClick={() => { setShowModal(false); setEditingRubric(null); resetForm(); }}>
                                İptal
                            </Button>
                            <Button onClick={handleSave}>
                                {editingRubric ? 'Güncelle' : 'Oluştur'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
