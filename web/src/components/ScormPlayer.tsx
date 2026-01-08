'use client';

import React, { useEffect, useRef, useState } from 'react';
import { scormApi } from '@/lib/api';

interface ScormPlayerProps {
    contentId: string;
    launchUrl: string;
    onComplete?: () => void;
}

/**
 * SCORM Player Component
 * 
 * Renders a SCORM package in an iframe and provides the SCORM API bridge
 * to communicate with the backend for tracking progress.
 */
export default function ScormPlayer({ contentId, launchUrl, onComplete }: ScormPlayerProps) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        // Initialize SCORM API on window for iframe communication
        const scormAPI = {
            // SCORM 1.2 API
            LMSInitialize: (param: string) => {
                console.log('[SCORM] LMSInitialize called');
                return 'true';
            },
            LMSFinish: async (param: string) => {
                console.log('[SCORM] LMSFinish called');
                try {
                    await scormApi.finish(contentId);
                    onComplete?.();
                } catch (e) {
                    console.error('[SCORM] Finish error:', e);
                }
                return 'true';
            },
            LMSGetValue: async (element: string) => {
                console.log('[SCORM] LMSGetValue:', element);
                try {
                    const response = await scormApi.getValue(contentId, element);
                    return response.data.value || '';
                } catch (e) {
                    console.error('[SCORM] GetValue error:', e);
                    return '';
                }
            },
            LMSSetValue: async (element: string, value: string) => {
                console.log('[SCORM] LMSSetValue:', element, value);
                try {
                    await scormApi.setValue(contentId, element, value);
                    return 'true';
                } catch (e) {
                    console.error('[SCORM] SetValue error:', e);
                    return 'false';
                }
            },
            LMSCommit: async (param: string) => {
                console.log('[SCORM] LMSCommit called');
                try {
                    await scormApi.commit(contentId);
                    return 'true';
                } catch (e) {
                    console.error('[SCORM] Commit error:', e);
                    return 'false';
                }
            },
            LMSGetLastError: () => '0',
            LMSGetErrorString: (errorCode: string) => '',
            LMSGetDiagnostic: (errorCode: string) => '',
        };

        // SCORM 2004 API (API_1484_11)
        const scorm2004API = {
            Initialize: scormAPI.LMSInitialize,
            Terminate: scormAPI.LMSFinish,
            GetValue: scormAPI.LMSGetValue,
            SetValue: scormAPI.LMSSetValue,
            Commit: scormAPI.LMSCommit,
            GetLastError: scormAPI.LMSGetLastError,
            GetErrorString: scormAPI.LMSGetErrorString,
            GetDiagnostic: scormAPI.LMSGetDiagnostic,
        };

        // Attach APIs to window
        (window as any).API = scormAPI;
        (window as any).API_1484_11 = scorm2004API;

        return () => {
            // Cleanup on unmount
            delete (window as any).API;
            delete (window as any).API_1484_11;
        };
    }, [contentId, onComplete]);

    const handleLoad = () => {
        setIsLoading(false);
    };

    const handleError = () => {
        setError('Failed to load SCORM content');
        setIsLoading(false);
    };

    const backendUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';
    const fullUrl = launchUrl.startsWith('http') ? launchUrl : `${backendUrl}${launchUrl}`;

    return (
        <div className="relative w-full h-full min-h-[600px] bg-gray-100 dark:bg-gray-900 rounded-lg overflow-hidden">
            {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white dark:bg-gray-800 z-10">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
                        <p className="text-gray-600 dark:text-gray-400">Loading SCORM content...</p>
                    </div>
                </div>
            )}

            {error && (
                <div className="absolute inset-0 flex items-center justify-center bg-white dark:bg-gray-800 z-10">
                    <div className="text-center text-red-600">
                        <p className="text-lg font-medium">{error}</p>
                        <button
                            onClick={() => window.location.reload()}
                            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                            Retry
                        </button>
                    </div>
                </div>
            )}

            <iframe
                ref={iframeRef}
                src={fullUrl}
                className="w-full h-full min-h-[600px] border-0"
                title="SCORM Content"
                onLoad={handleLoad}
                onError={handleError}
                allow="fullscreen"
                sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-downloads"
            />
        </div>
    );
}
