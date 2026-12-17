'use client';

import React from 'react';
import { createRoot } from 'react-dom/client';
import { useCallback } from 'react';
import AppTour from '../../components/AppTour';

export function useGuidedTour({ isEn, enabled = true, steps = [] }) {
    const start = useCallback(() => {
        if (typeof window === 'undefined') return;
        if (!enabled) return;

        const safeSteps = (steps || [])
            .filter((s) => s?.element && document.querySelector(s.element))
            .map((s) => ({
                title: s.title || '',
                description: s.intro || s.description || '',
                target: () => document.querySelector(s.element),
            }));

        if (safeSteps.length === 0) return;

        const host = document.createElement('div');
        document.body.appendChild(host);
        const root = createRoot(host);

        const handleClose = () => {
            root.unmount();
            host.remove();
        };

        root.render(
            <AppTour
                open={true}
                steps={safeSteps}
                onClose={handleClose}
                isEn={Boolean(isEn)}
            />
        );
    }, [enabled, steps, isEn]);

    return { start };
}
