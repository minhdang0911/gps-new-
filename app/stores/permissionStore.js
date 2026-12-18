import { create } from 'zustand';
import { getUserInfo } from '../lib/api/user';
import { useAuthStore } from './authStore';

const normalizePerms = (arr) =>
    Array.isArray(arr)
        ? arr.map((p) => String(p).replace(/^["']+|["']+$/g, '').trim()).filter(Boolean)
        : [];

/**
 * In-memory permission store (KHÔNG persist ra localStorage để tránh giả mạo quyền).
 * Luôn đồng bộ trực tiếp từ backend API `GET /user/:id` theo token hiện tại.
 */
export const usePermissionStore = create((set, get) => ({
    permissions: [],
    position: null,
    loaded: false,
    loading: false,

    setFromUser: (user) => {
        if (!user) return;
        const perms = normalizePerms(user.permissions);
        const pos = user.position || user.role || null;
        set({ permissions: perms, position: pos, loaded: true, loading: false });
    },

    clearPermissions: () => {
        set({ permissions: [], position: null, loaded: false, loading: false });
    },

    fetchMyPermissions: async (force = false) => {
        const { loaded, loading } = get();
        if (loading || (loaded && !force)) return;

        const user = useAuthStore.getState().user;
        const userId = user?._id || user?.id;
        if (!userId) {
            set({ permissions: [], position: null, loaded: true, loading: false });
            return;
        }

        set({ loading: true });
        try {
            const res = await getUserInfo(userId);
            const serverUser = res?.user || res?.data || res;
            const perms = normalizePerms(serverUser?.permissions);
            const pos = serverUser?.position || serverUser?.role || null;
            set({ permissions: perms, position: pos, loaded: true, loading: false });
        } catch (err) {
            console.error('[PermissionStore] Failed to fetch permissions:', err);
            set({ permissions: [], position: null, loaded: true, loading: false });
        }
    },

    hasPermission: (perm) => {
        if (!perm) return true;
        const { permissions, position } = get();
        if (position === 'administrator' || position === 'admin' || position === 'superadmin') return true;
        if (permissions.includes('*')) return true;
        return permissions.includes(perm);
    },

    hasAnyPermission: (perms = []) => {
        if (!Array.isArray(perms) || perms.length === 0) return true;
        const { permissions, position } = get();
        if (position === 'administrator' || position === 'admin' || position === 'superadmin') return true;
        if (permissions.includes('*')) return true;
        return perms.some((p) => permissions.includes(p));
    },
}));
