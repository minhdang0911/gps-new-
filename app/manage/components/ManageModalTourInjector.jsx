'use client';

import React, { useEffect, useState, useCallback } from 'react';
import AppTour from '../../components/AppTour';
import { useIsEn } from '../../hooks/useLang';

/**
 * Tự động gắn nút "?" vào mọi AntD Modal đang mở trong /manage/*
 * và tự quét tất cả Form.Item (input/select) + nút ở footer để chạy AppTour (Style 2).
 */
export default function ManageModalTourInjector() {
    const isEn = useIsEn();
    const [tourOpen, setTourOpen] = useState(false);
    const [steps, setSteps] = useState([]);

    const startModalTour = useCallback((modalEl) => {
        if (!modalEl) return;
        const collected = [];

        // 1. Quét toàn bộ Form.Item trong modal body
        const formItems = modalEl.querySelectorAll('.ant-modal-body .ant-form-item');
        formItems.forEach((item) => {
            const rect = item.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;
            const labelEl = item.querySelector('.ant-form-item-label label');
            const label = labelEl?.textContent?.replace(/\*/g, '').trim() || 'Trường nhập liệu';
            collected.push({
                title: label,
                description: isEn ? `Enter or select "${label}".` : `Nhập hoặc chọn thông tin cho "${label}".`,
                target: () => item,
            });
        });

        // 2. Quét toàn bộ nút ở modal footer
        const footerBtns = modalEl.querySelectorAll('.ant-modal-footer button');
        footerBtns.forEach((btn) => {
            const rect = btn.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;
            const text = btn.textContent?.trim() || 'Thao tác';
            collected.push({
                title: text,
                description: isEn ? `Click "${text}" to perform this action.` : `Bấm "${text}" để thực hiện thao tác này.`,
                target: () => btn,
            });
        });

        if (collected.length > 0) {
            setSteps(collected);
            setTourOpen(true);
        }
    }, []);

    useEffect(() => {
        const injectButtons = () => {
            const openModals = document.querySelectorAll('.ant-modal-wrap:not([style*="display: none"]) .ant-modal');
            openModals.forEach((modalEl) => {
                if (modalEl.querySelector('.iky-modal-tour-btn')) return;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'iky-modal-tour-btn';
                btn.textContent = '?';
                btn.title = isEn ? 'Guide' : 'Hướng dẫn';
                btn.style.cssText =
                    'position:absolute;top:16px;right:48px;width:22px;height:22px;border-radius:50%;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;font-size:11px;font-weight:700;cursor:pointer !important;pointer-events:auto !important;display:inline-flex;align-items:center;justify-content:center;z-index:1020;';
                btn.onclick = (e) => {
                    e.stopPropagation();
                    startModalTour(modalEl);
                };
                modalEl.style.position = 'relative';
                modalEl.appendChild(btn);
            });
        };

        injectButtons();
        const observer = new MutationObserver(injectButtons);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
        return () => observer.disconnect();
    }, [startModalTour]);

    return <AppTour open={tourOpen} onClose={() => setTourOpen(false)} steps={steps} variant="arrow" isEn={isEn} />;
}
