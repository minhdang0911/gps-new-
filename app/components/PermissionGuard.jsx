'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Result, Button } from 'antd';
import { usePermissionStore } from '../stores/permissionStore';
import { useAuthStore } from '../stores/authStore';

/**
 * Chặn tuyệt đối truy cập route nếu user không có quyền từ server.
 * Không đọc permissions từ localStorage.
 */
export default function PermissionGuard({ required = [], children }) {
    const router = useRouter();
    const user = useAuthStore((s) => s.user);
    const { loaded, loading, fetchMyPermissions, hasAnyPermission } = usePermissionStore();

    useEffect(() => {
        if (user?._id || user?.id) {
            fetchMyPermissions();
        }
    }, [user?._id, user?.id, fetchMyPermissions]);

    if (!loaded || loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
                <span className="iky-wave-text">Đang tải dữ liệu...</span>
            </div>
        );
    }

    if (!hasAnyPermission(required)) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '70vh', padding: 24 }}>
                <Result
                    status="403"
                    title="403 - Không có quyền truy cập"
                    subTitle="Tài khoản của bạn chưa được cấp quyền sử dụng chức năng này."
                    extra={
                        <Button type="primary" onClick={() => router.replace('/')}>
                            Quay về trang chủ
                        </Button>
                    }
                />
            </div>
        );
    }

    return children;
}
