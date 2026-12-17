'use client';

import React, { useState, useCallback } from 'react';
import AppTour from './AppTour';

/**
 * Nút "?" nổi gọn ở góc dưới phải cho các trang (/overview, /report/*, /support/*)
 * tự động quét các khu vực chính trên trang để chạy AppTour (Style 2).
 */
export default function PageTourButton({ customSteps }) {
    const [open, setOpen] = useState(false);
    const [steps, setSteps] = useState([]);

    const handleStart = useCallback(() => {
        if (Array.isArray(customSteps) && customSteps.length > 0) {
            const resolved = customSteps.map((s) => ({
                ...s,
                target: s.selector ? () => document.querySelector(s.selector) : s.target,
            }));
            const valid = resolved.filter((s) => typeof s.target !== 'function' || s.target());
            if (valid.length > 0) {
                setSteps(valid);
                setOpen(true);
                return;
            }
        }

        const collected = [];
        const candidates = [
            { sel: '.ov-stats-row', title: 'Thống kê tổng quan', desc: 'Các thẻ KPI hiển thị tổng số thiết bị, Online, Offline và hạn dịch vụ.' },
            { sel: '.ov-header-actions', title: 'Công cụ lọc & xuất', desc: 'Lọc theo khu vực, xem thống kê hết hạn, xuất Excel hoặc làm mới.' },
            { sel: '.ov-map-card', title: 'Bản đồ phân bố', desc: 'Xem mật độ xe theo 63 hoặc 34 tỉnh, bấm vào tỉnh để xem chi tiết.' },
            { sel: '.ant-card, form', title: 'Bộ lọc dữ liệu', desc: 'Chọn khoảng thời gian, thiết bị hoặc trạng thái để lọc báo cáo.' },
            { sel: '.ant-table-wrapper, table', title: 'Bảng dữ liệu', desc: 'Danh sách chi tiết kết quả theo bộ lọc hiện tại.' },
        ];

        candidates.forEach((c) => {
            const el = document.querySelector(c.sel);
            if (!el) return;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
                collected.push({ title: c.title, description: c.desc, target: () => el });
            }
        });

        if (collected.length > 0) {
            setSteps(collected);
            setOpen(true);
        }
    }, [customSteps]);

    return (
        <>
            <button
                type="button"
                onClick={handleStart}
                title="Hướng dẫn trang này"
                style={{
                    position: 'fixed',
                    right: 18,
                    bottom: 18,
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    fontSize: 14,
                    fontWeight: 700,
                    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.14)',
                    cursor: 'pointer',
                    zIndex: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                ?
            </button>
            <AppTour open={open} onClose={() => setOpen(false)} steps={steps} />
        </>
    );
}
