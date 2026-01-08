/**
 * Anti-Cheat Service
 * Detects app state changes and suspicious behavior during exams
 */

import { AppState, AppStateStatus, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VIOLATION_KEY = 'exam_violations';

export interface ExamViolation {
    id: string;
    attemptId: string;
    type: 'app_switch' | 'screenshot' | 'screen_record' | 'suspicious_activity';
    timestamp: string;
    details?: string;
}

export interface AntiCheatConfig {
    enabled: boolean;
    allowAppSwitch: boolean;
    maxAppSwitches: number;
    warnOnFirstViolation: boolean;
    autoSubmitOnMaxViolations: boolean;
}

const DEFAULT_CONFIG: AntiCheatConfig = {
    enabled: true,
    allowAppSwitch: false,
    maxAppSwitches: 3,
    warnOnFirstViolation: true,
    autoSubmitOnMaxViolations: true,
};

type ViolationCallback = (violation: ExamViolation, totalViolations: number) => void;

class AntiCheatService {
    private config: AntiCheatConfig;
    private isMonitoring: boolean = false;
    private currentAttemptId: string | null = null;
    private violations: ExamViolation[] = [];
    private appStateSubscription: any = null;
    private violationCallback: ViolationCallback | null = null;
    private lastAppState: AppStateStatus = 'active';

    constructor(config: Partial<AntiCheatConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Start monitoring for an exam attempt
     */
    startMonitoring(
        attemptId: string,
        onViolation?: ViolationCallback,
        config?: Partial<AntiCheatConfig>
    ): void {
        if (this.isMonitoring) {
            this.stopMonitoring();
        }

        this.currentAttemptId = attemptId;
        this.violations = [];
        this.violationCallback = onViolation || null;
        this.lastAppState = AppState.currentState;

        if (config) {
            this.config = { ...this.config, ...config };
        }

        if (!this.config.enabled) {
            return;
        }

        this.isMonitoring = true;

        // Monitor app state changes
        this.appStateSubscription = AppState.addEventListener(
            'change',
            this.handleAppStateChange.bind(this)
        );

        console.log('[AntiCheat] Monitoring started for attempt:', attemptId);
    }

    /**
     * Stop monitoring
     */
    stopMonitoring(): void {
        this.isMonitoring = false;
        this.currentAttemptId = null;

        if (this.appStateSubscription) {
            this.appStateSubscription.remove();
            this.appStateSubscription = null;
        }

        console.log('[AntiCheat] Monitoring stopped');
    }

    /**
     * Get all violations for current session
     */
    getViolations(): ExamViolation[] {
        return [...this.violations];
    }

    /**
     * Get violation count
     */
    getViolationCount(): number {
        return this.violations.length;
    }

    /**
     * Check if max violations reached
     */
    isMaxViolationsReached(): boolean {
        return this.violations.filter(v => v.type === 'app_switch').length >= this.config.maxAppSwitches;
    }

    /**
     * Save violations to storage (for reporting)
     */
    async saveViolations(): Promise<void> {
        if (this.violations.length === 0 || !this.currentAttemptId) {
            return;
        }

        try {
            const stored = await AsyncStorage.getItem(VIOLATION_KEY);
            let allViolations: Record<string, ExamViolation[]> = stored ? JSON.parse(stored) : {};

            allViolations[this.currentAttemptId] = this.violations;

            await AsyncStorage.setItem(VIOLATION_KEY, JSON.stringify(allViolations));
        } catch (error) {
            console.error('[AntiCheat] Error saving violations:', error);
        }
    }

    /**
     * Get violations for a specific attempt
     */
    async getViolationsForAttempt(attemptId: string): Promise<ExamViolation[]> {
        try {
            const stored = await AsyncStorage.getItem(VIOLATION_KEY);
            if (stored) {
                const allViolations = JSON.parse(stored);
                return allViolations[attemptId] || [];
            }
            return [];
        } catch (error) {
            console.error('[AntiCheat] Error getting violations:', error);
            return [];
        }
    }

    /**
     * Check if device is jailbroken/rooted (basic check)
     */
    async checkDeviceIntegrity(): Promise<boolean> {
        // In a real implementation, you'd use a library like:
        // - react-native-device-info
        // - jail-monkey
        // For now, return true (device is safe)
        return true;
    }

    /**
     * Update configuration
     */
    updateConfig(config: Partial<AntiCheatConfig>): void {
        this.config = { ...this.config, ...config };
    }

    /**
     * Get current configuration
     */
    getConfig(): AntiCheatConfig {
        return { ...this.config };
    }

    // Private methods

    private handleAppStateChange(nextAppState: AppStateStatus): void {
        if (!this.isMonitoring || !this.currentAttemptId) {
            return;
        }

        console.log('[AntiCheat] App state changed:', this.lastAppState, '->', nextAppState);

        // Detect app switch (active -> background/inactive)
        if (
            this.lastAppState === 'active' &&
            (nextAppState === 'background' || nextAppState === 'inactive')
        ) {
            if (!this.config.allowAppSwitch) {
                this.recordViolation('app_switch', 'User switched away from the app');
            }
        }

        this.lastAppState = nextAppState;
    }

    private recordViolation(
        type: ExamViolation['type'],
        details?: string
    ): void {
        if (!this.currentAttemptId) {
            return;
        }

        const violation: ExamViolation = {
            id: Date.now().toString(),
            attemptId: this.currentAttemptId,
            type,
            timestamp: new Date().toISOString(),
            details,
        };

        this.violations.push(violation);

        console.log('[AntiCheat] Violation recorded:', type, details);

        // Show warning
        if (this.config.warnOnFirstViolation) {
            const appSwitchCount = this.violations.filter(v => v.type === 'app_switch').length;
            const remaining = this.config.maxAppSwitches - appSwitchCount;

            if (remaining > 0) {
                Alert.alert(
                    '⚠️ Warning',
                    `Leaving the exam app is not allowed.\n\nYou have ${remaining} warning(s) remaining before automatic submission.`,
                    [{ text: 'I Understand' }]
                );
            } else if (remaining === 0) {
                Alert.alert(
                    '🚫 Maximum Violations Reached',
                    'You have exceeded the maximum allowed app switches. Your exam may be automatically submitted.',
                    [{ text: 'OK' }]
                );
            }
        }

        // Notify callback
        if (this.violationCallback) {
            this.violationCallback(violation, this.violations.length);
        }
    }
}

// Export singleton instance
export const antiCheatService = new AntiCheatService();

export default AntiCheatService;
