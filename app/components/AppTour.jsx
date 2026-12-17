'use client';

import React, { useEffect, useState, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Dual-style Tour component:
 * - variant="card" (default, for Pages): clean white minimalist card (1/3, Skip tour, Back, dark Next/Finish, no icons).
 * - variant="arrow" (for Modals): dark overlay + curved SVG arrow + floating white text + pill controls.
 */
export default function AppTour({ open = false, onClose, steps = [], current: controlledStep, onChange, variant = 'card', isEn = false }) {
    const [internalStep, setInternalStep] = useState(0);
    const stepIndex = typeof controlledStep === 'number' ? controlledStep : internalStep;
    const [rect, setRect] = useState(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!open) setInternalStep(0);
    }, [open]);

    const goTo = useCallback(
        (next) => {
            const clamped = Math.max(0, Math.min(steps.length - 1, next));
            if (onChange) onChange(clamped);
            else setInternalStep(clamped);
        },
        [steps.length, onChange]
    );

    const resolveTarget = useCallback(() => {
        const step = steps[stepIndex];
        if (!step?.target) return null;
        if (typeof step.target === 'function') return step.target();
        if (step.target?.current) return step.target.current;
        return step.target instanceof HTMLElement ? step.target : null;
    }, [steps, stepIndex]);

    const updateRect = useCallback(() => {
        if (!open) return;
        const el = resolveTarget();
        if (!el) {
            setRect(null);
            return;
        }
        const r = el.getBoundingClientRect();
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    }, [open, resolveTarget]);

    useLayoutEffect(() => {
        if (!open) return;
        const el = resolveTarget();
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
        updateRect();
        const t1 = setTimeout(updateRect, 180);
        const t2 = setTimeout(updateRect, 380);
        window.addEventListener('resize', updateRect);
        window.addEventListener('scroll', updateRect, true);
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            window.removeEventListener('resize', updateRect);
            window.removeEventListener('scroll', updateRect, true);
        };
    }, [open, stepIndex, resolveTarget, updateRect]);

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
            else if (e.key === 'ArrowRight' || e.key === 'Enter') {
                if (stepIndex >= steps.length - 1) onClose?.();
                else goTo(stepIndex + 1);
            } else if (e.key === 'ArrowLeft') {
                if (stepIndex > 0) goTo(stepIndex - 1);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, stepIndex, steps.length, goTo, onClose]);

    if (!mounted || !open || !steps.length) return null;

    const currentStep = steps[stepIndex] || {};
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const pad = 6;
    const spot = rect
        ? (() => {
              const x = Math.max(4, rect.left - pad);
              const y = Math.max(4, rect.top - pad);
              const w = Math.max(20, Math.min(vw - x - 4, rect.left + rect.width + pad - x));
              const h = Math.max(20, Math.min(vh - y - 4, rect.top + rect.height + pad - y));
              return { x, y, w, h };
          })()
        : null;

    // Compute floating text position + curved SVG arrow from text -> spotlight
    let textX = vw / 2 - 140;
    let textY = vh / 2 - 40;
    let arrowPath = '';

    if (spot) {
        const targetCx = spot.x + spot.w / 2;
        const targetCy = spot.y + spot.h / 2;
        const placeLeft = spot.x > 280;
        const placeAbove = spot.y > 160;

        if (placeLeft && placeAbove) {
            textX = Math.max(24, spot.x - 260);
            textY = Math.max(24, spot.y - 95);
            const sx = textX + 210;
            const sy = textY + 14;
            const ex = targetCx - 6;
            const ey = spot.y - 4;
            const cx = (sx + ex) / 2 + 40;
            const cy = sy - 10;
            arrowPath = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
        } else if (placeAbove) {
            textX = Math.min(vw - 280, Math.max(24, targetCx - 120));
            textY = Math.max(24, spot.y - 105);
            const sx = textX + 120;
            const sy = textY + 34;
            const ex = targetCx;
            const ey = spot.y - 4;
            const cx = sx + 28;
            const cy = (sy + ey) / 2;
            arrowPath = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
        } else {
            textX = Math.min(vw - 280, Math.max(24, targetCx - 120));
            textY = Math.min(vh - 110, spot.y + spot.h + 75);
            const sx = textX + 120;
            const sy = textY - 8;
            const ex = targetCx;
            const ey = spot.y + spot.h + 4;
            const cx = sx - 28;
            const cy = (sy + ey) / 2;
            arrowPath = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
        }
    }

    const isFirst = stepIndex === 0;
    const isLast = stepIndex === steps.length - 1;

    if (variant === 'card') {
        const cardW = Math.min(360, vw - 24);
        let cardTop = vh / 2 - 95;
        let cardLeft = vw / 2 - cardW / 2;
        if (spot) {
            const spaceBelow = vh - (spot.y + spot.h);
            const spaceAbove = spot.y;
            if (spaceBelow >= 200) cardTop = spot.y + spot.h + 14;
            else if (spaceAbove >= 200) cardTop = Math.max(12, spot.y - 190);
            else cardTop = Math.max(12, Math.min(vh - 210, spot.y + 12));
            cardLeft = Math.max(12, Math.min(vw - cardW - 12, spot.x));
        }

        return createPortal(
            <div
                style={{ position: 'fixed', inset: 0, zIndex: 99999, pointerEvents: 'auto' }}
                onClick={onClose}
            >
                <svg width="100%" height="100%" style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}>
                    <defs>
                        <mask id="iky-app-tour-card-mask">
                            <rect x="0" y="0" width="100%" height="100%" fill="white" />
                            {spot && (
                                <rect
                                    x={spot.x} y={spot.y} width={spot.w} height={spot.h} rx={10} ry={10} fill="black"
                                    style={{ transition: 'all 0.35s cubic-bezier(0.22, 1, 0.36, 1)' }}
                                />
                            )}
                        </mask>
                    </defs>
                    <rect x="0" y="0" width="100%" height="100%" fill="rgba(15, 23, 42, 0.45)" mask="url(#iky-app-tour-card-mask)" />
                    {spot && (
                        <rect
                            x={spot.x} y={spot.y} width={spot.w} height={spot.h} rx={10} ry={10}
                            fill="none" stroke="rgba(15, 23, 42, 0.35)" strokeWidth="2"
                            style={{ transition: 'all 0.35s cubic-bezier(0.22, 1, 0.36, 1)' }}
                        />
                    )}
                </svg>

                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        position: 'fixed',
                        top: cardTop,
                        left: cardLeft,
                        width: cardW,
                        background: '#ffffff',
                        borderRadius: 14,
                        padding: '18px 20px',
                        boxShadow: '0 20px 45px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(15, 23, 42, 0.06)',
                        transition: 'top 0.35s cubic-bezier(0.22, 1, 0.36, 1), left 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                        animation: 'ikyTourPopIn 0.25s cubic-bezier(0.22, 1, 0.36, 1) both',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>
                            {stepIndex + 1} / {steps.length}
                        </span>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{ border: 'none', background: 'transparent', color: '#64748b', fontSize: 12, fontWeight: 500, cursor: 'pointer', padding: 0 }}
                        >
                            {isEn ? 'Skip tour' : 'Bỏ qua'}
                        </button>
                    </div>

                    {currentStep.title && (
                        <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 6, letterSpacing: '-0.01em' }}>
                            {currentStep.title}
                        </div>
                    )}
                    <div style={{ fontSize: 13.5, lineHeight: 1.5, color: '#475569', marginBottom: 18 }}>
                        {currentStep.description}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                            {steps.map((_, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => goTo(idx)}
                                    aria-label={`Bước ${idx + 1}`}
                                    style={{
                                        border: 'none',
                                        padding: 0,
                                        height: 6,
                                        width: idx === stepIndex ? 18 : 6,
                                        borderRadius: 99,
                                        background: idx === stepIndex ? '#0f172a' : '#cbd5e1',
                                        cursor: 'pointer',
                                        transition: 'all 0.25s ease',
                                    }}
                                />
                            ))}
                        </div>

                        <div style={{ display: 'flex', gap: 8 }}>
                            {!isFirst && (
                                <button
                                    type="button"
                                    onClick={() => goTo(stepIndex - 1)}
                                    style={{
                                        padding: '7px 14px',
                                        borderRadius: 8,
                                        border: '1px solid #e2e8f0',
                                        background: '#ffffff',
                                        color: '#475569',
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                    }}
                                >
                                    {isEn ? 'Back' : 'Lùi'}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => (isLast ? onClose?.() : goTo(stepIndex + 1))}
                                style={{
                                    padding: '7px 16px',
                                    borderRadius: 8,
                                    border: 'none',
                                    background: '#0f172a',
                                    color: '#ffffff',
                                    fontSize: 12.5,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                {isLast ? (isEn ? 'Finish' : 'Hoàn tất') : (isEn ? 'Next' : 'Tiếp')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>,
            document.body
        );
    }

    return createPortal(
        <div
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 99999,
                pointerEvents: 'auto',
            }}
            onClick={() => (isLast ? onClose?.() : goTo(stepIndex + 1))}
        >
            {/* Dark Overlay + Spotlight Cutout + Curved Arrow */}
            <svg
                width="100%"
                height="100%"
                style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}
            >
                <defs>
                    <mask id="iky-app-tour-mask">
                        <rect x="0" y="0" width="100%" height="100%" fill="white" />
                        {spot && (
                            <rect
                                x={spot.x}
                                y={spot.y}
                                width={spot.w}
                                height={spot.h}
                                rx={8}
                                ry={8}
                                fill="black"
                                style={{ transition: 'all 0.35s cubic-bezier(0.22, 1, 0.36, 1)' }}
                            />
                        )}
                    </mask>
                    <marker
                        id="iky-tour-arrowhead"
                        markerWidth="10"
                        markerHeight="10"
                        refX="8"
                        refY="5"
                        orient="auto"
                    >
                        <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </marker>
                </defs>

                <rect
                    x="0"
                    y="0"
                    width="100%"
                    height="100%"
                    fill="rgba(15, 23, 42, 0.72)"
                    mask="url(#iky-app-tour-mask)"
                />

                {spot && (
                    <rect
                        x={spot.x}
                        y={spot.y}
                        width={spot.w}
                        height={spot.h}
                        rx={8}
                        ry={8}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2"
                        style={{ transition: 'all 0.35s cubic-bezier(0.22, 1, 0.36, 1)' }}
                    />
                )}

                {arrowPath && (
                    <path
                        key={stepIndex}
                        d={arrowPath}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        markerEnd="url(#iky-tour-arrowhead)"
                        style={{
                            filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.45))',
                            transition: 'all 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                    />
                )}
            </svg>

            {/* Floating Text (Crisp dark pill for readability, No Icons) */}
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    position: 'fixed',
                    left: textX,
                    top: textY,
                    maxWidth: 270,
                    color: '#ffffff',
                    textShadow: '0 2px 10px rgba(0, 0, 0, 0.75)',
                    transition: 'left 0.35s cubic-bezier(0.22, 1, 0.36, 1), top 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                    pointerEvents: 'auto',
                }}
            >
                {currentStep.title && (
                    <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4, letterSpacing: '-0.01em' }}>
                        {currentStep.title}
                    </div>
                )}
                <div style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.45, color: 'rgba(255,255,255,0.95)', marginBottom: 12 }}>
                    {currentStep.description}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
                    {!isFirst && (
                        <button
                            type="button"
                            onClick={() => goTo(stepIndex - 1)}
                            style={{
                                padding: '5px 12px',
                                borderRadius: 999,
                                border: '1px solid rgba(255, 255, 255, 0.35)',
                                background: 'rgba(255, 255, 255, 0.08)',
                                color: '#ffffff',
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: 'pointer',
                            }}
                        >
                            {isEn ? 'Back' : 'Lùi'}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => (isLast ? onClose?.() : goTo(stepIndex + 1))}
                        style={{
                            padding: '5px 14px',
                            borderRadius: 999,
                            border: '1px solid #38bdf8',
                            background: 'rgba(14, 165, 233, 0.28)',
                            color: '#ffffff',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        {isLast ? (isEn ? 'Done' : 'Xong') : `${isEn ? 'Next' : 'Tiếp'} (${stepIndex + 1}/${steps.length})`}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            padding: '5px 12px',
                            borderRadius: 999,
                            border: '1px solid rgba(45, 212, 191, 0.55)',
                            background: 'transparent',
                            color: '#2dd4bf',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        {isEn ? 'Skip' : 'Bỏ qua'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
