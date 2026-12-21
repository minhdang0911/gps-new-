'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import './Navbar.css';
import { useRouter, usePathname } from 'next/navigation';
import { UpOutlined, DownOutlined } from '@ant-design/icons';
import ProfileModal from '../ProfileModal';
import Link from 'next/link';

import { NavIconOverview } from './NavbarIcons'; // dự phòng nếu cần SVG

import giamsat from '../../assets/giamsat.webp';
import hanhtrinh from '../../assets/hanhtrinh.webp';
import baocao from '../../assets/baocao.webp';
import quanly from '../../assets/quanly.webp';
import hotro from '../../assets/hotro.png';
import tongquan from '../../assets/tongquan_scooter.png'; 
import logo from '../../assets/logo-iky.webp';

import flagVi from '../../assets/flag-vi.webp';
import flagEn from '../../assets/flag-en.webp';

import { useAuthStore } from '../../stores/authStore';
import { startProgress } from '../RouteProgressBar';
import { logoutApi } from '../../lib/api/auth';
import { clearSecureSession } from '../../lib/auth/secureSession';
import { resetDeviceCache } from '../../hooks/useDeviceCache';
import { useLang } from '../../hooks/useLang';
import { useDarkMode } from '../../hooks/useDarkMode';
import { usePermissionStore } from '../../stores/permissionStore';

// allowedRoles: undefined = tất cả role đều thấy
const navItems = [
    {
        key: 'monitor',
        labelVi: 'Giám Sát', labelEn: 'Monitor',
        img: giamsat, path: '/',
    },
    {
        key: 'route',
        labelVi: 'Hành Trình', labelEn: 'Cruise',
        img: hanhtrinh, path: '/cruise',
        allowedRoles: ['administrator', 'distributor', 'reporter', 'technical'],
        requiredPermissions: ['cruise.get-history', 'cruise.get'],
    },
    {
        key: 'overview',
        labelVi: 'Tổng Quan', labelEn: 'Overview',
        img: tongquan,     // đổi thành tongquan_scooter sau khi copy file
        path: '/overview',
        allowedRoles: ['administrator', 'distributor', 'reporter', 'technical'],
        requiredPermissions: ['cruise.get-list', 'cruise.get'],
    },
    {
        key: 'report',
        labelVi: 'Báo cáo', labelEn: 'Report',
        img: baocao, path: '/report', href: '/report/usage-session',
        allowedRoles: ['administrator', 'distributor', 'reporter', 'technical'],
        requiredPermissions: ['trip.get-report', 'trip.get-session', 'battery.get-report', 'charging.get-session', 'usage.get-session'],
    },
    {
        key: 'manage',
        labelVi: 'Quản Lý', labelEn: 'Manage',
        img: quanly, path: '/manage', href: '/manage/devices',
        allowedRoles: ['administrator', 'distributor'],
        requiredPermissions: ['user.get-list', 'user.get', 'device.edit'],
    },
    {
        key: 'support',
        labelVi: 'Hỗ Trợ', labelEn: 'Support',
        img: hotro, path: '/support',
        allowedRoles: ['administrator', 'distributor', 'reporter', 'technical'],
    },
];

const Navbar = () => {
    const router = useRouter();
    const pathname = usePathname() || '/';
    const dropdownRef = useRef(null);

    const [openDropdown, setOpenDropdown] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [openProfile, setOpenProfile] = useState(false);

    const user = useAuthStore((s) => s.user);
    const hydrated = useAuthStore((s) => s.hydrated);
    const clearAll  = useAuthStore((s) => s.clearAll);

    // ✅ Dùng useLang hook tập trung thay vì duplicate logic
    const lang = useLang();
    const isEn = lang === 'en';

    // ✅ Dark mode
    const { isDark, toggle: toggleDark } = useDarkMode();

    const { normalizedPath } = useMemo(() => {
        const segments = pathname.split('/').filter(Boolean);
        const hasEn = segments[segments.length - 1] === 'en';

        if (hasEn) {
            const baseSegments = segments.slice(0, -1);
            const basePath = baseSegments.length ? '/' + baseSegments.join('/') : '/';
            return { normalizedPath: basePath };
        }

        return { normalizedPath: pathname };
    }, [pathname]);

    const computedActiveKey = useMemo(() => {
        return (
            navItems.find((item) => {
                if (item.path === '/') return normalizedPath === '/';
                return normalizedPath.startsWith(item.path);
            })?.key || 'monitor'
        );
    }, [normalizedPath]);

    useEffect(() => setMounted(true), []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpenDropdown(false);
            }
        };

        if (openDropdown) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [openDropdown]);

    const { loaded: permLoaded, fetchMyPermissions, hasAnyPermission } = usePermissionStore();

    useEffect(() => {
        if (user?._id || user?.id) {
            fetchMyPermissions();
        }
    }, [user?._id, user?.id, fetchMyPermissions]);

    if (!mounted) return null;
    if (pathname === '/login' || pathname === '/login/en' || pathname?.startsWith('/track/')) return null;

    // Lọc nav items: dùng quyền từ server ngay khi có; lúc mới F5 chưa kịp fetch thì tạm đọc từ user hiện tại để tránh giật menu, sau đó server sẽ ghi đè lại
    const visibleNavItems = navItems.filter((item) => {
        if (!item.requiredPermissions) return true;
        if (permLoaded) return hasAnyPermission(item.requiredPermissions);
        const pos = user?.position || user?.role;
        if (pos === 'administrator' || pos === 'admin' || pos === 'superadmin') return true;
        const uPerms = Array.isArray(user?.permissions) ? user.permissions : [];
        if (uPerms.includes('*')) return true;
        return item.requiredPermissions.some((p) => uPerms.includes(p));
    });

    const handleClickItem = (item) => {
        // Dùng href (nếu có) thay vì path để navigate thẳng đến trang đầu tiên
        // path vẫn dùng để detect active state (startsWith)
        const basePath = item.href ?? item.path;
        let targetPath = basePath;
        if (isEn) targetPath = basePath === '/' ? '/en' : `${basePath}/en`;
        if (targetPath !== pathname) {
            startProgress();
        }
        router.push(targetPath);
    };

    const handleOpenGuide = () => {
        setOpenDropdown(false);
        window.open('/TÀI%20LIỆU%20HƯỚNG%20DẪN%20SỬ%20DỤNG%20WEBSITE%20GPS.pdf', '_blank');
    };

    const handleLogout = async () => {
        if (isLoggingOut) return;

        try {
            setIsLoggingOut(true);
            setOpenDropdown(false);
            await logoutApi();
        } catch (err) {
            console.error('Logout error:', err);
        } finally {
            clearSecureSession();
            clearAll();
            await resetDeviceCache();
            if (typeof window !== 'undefined') {
                localStorage.removeItem('role');
                localStorage.removeItem('currentUser');
            }
            setIsLoggingOut(false);
            router.push('/login');
        }
    };

    const handleSwitchLang = (lang) => {
        if (typeof window !== 'undefined') localStorage.setItem('iky_lang', lang);
        const qs = typeof window !== 'undefined' ? window.location.search : '';
        if (lang === 'vi') router.push(`${normalizedPath || '/'}${qs}`);
        if (lang === 'en') {
            const newPath = normalizedPath === '/' ? '/en' : `${normalizedPath}/en`;
            router.push(`${newPath}${qs}`);
        }
    };

    return (
        <>
            <ProfileModal open={openProfile} onClose={() => setOpenProfile(false)} isEn={isEn} />

            <header className="iky-nav">
                <Link className="iky-nav__logo" href="/" prefetch={false}>
                    <img src={logo.src} alt="IKY GPS" className="iky-nav__logo-img" />
                </Link>

                <nav className="iky-nav__menu">
                    {visibleNavItems.map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            className={
                                'iky-nav__item' + (item.key === computedActiveKey ? ' iky-nav__item--active' : '')
                            }
                            onClick={() => handleClickItem(item)}
                        >
                            <div className="iky-nav__item-icon">
                                {item.Icon
                                    ? <item.Icon active={item.key === computedActiveKey} />
                                    : <Image src={item.img} alt={isEn ? item.labelEn : item.labelVi} width={26} height={26} unoptimized style={{ mixBlendMode: 'screen' }} />
                                }
                            </div>
                            <span className="iky-nav__item-label">{isEn ? item.labelEn : item.labelVi}</span>
                        </button>
                    ))}
                </nav>

                <div className="iky-nav__right">
                    {/* ✅ Dark mode toggle */}
                    {/* <button
                        type="button"
                        className="iky-nav__theme-btn"
                        onClick={toggleDark}
                        title={isDark ? (isEn ? 'Switch to light mode' : 'Chuyển sáng') : (isEn ? 'Switch to dark mode' : 'Chuyển tối')}
                        aria-label="Toggle dark mode"
                    >
                        {isDark ? '☀️' : '🌙'}
                    </button> */}

                    <div className="iky-nav__lang">
                        <button
                            type="button"
                            className={'iky-nav__lang-btn' + (!isEn ? ' iky-nav__lang-btn--active' : '')}
                            onClick={() => handleSwitchLang('vi')}
                        >
                            <Image src={flagVi} alt="Tiếng Việt" width={16} height={16} />
                            <span>VI</span>
                        </button>

                        <button
                            type="button"
                            className={'iky-nav__lang-btn' + (isEn ? ' iky-nav__lang-btn--active' : '')}
                            onClick={() => handleSwitchLang('en')}
                        >
                            <Image src={flagEn} alt="English" width={16} height={16} />
                            <span>EN</span>
                        </button>
                    </div>

                    <div className="iky-nav__user" ref={dropdownRef} onClick={() => setOpenDropdown((prev) => !prev)}>
                        <span className="iky-nav__user-name">
                            {!hydrated ? '...' : user?.username || user?.email || (isEn ? 'Account' : 'Tài khoản')}
                        </span>
                        {openDropdown ? <UpOutlined /> : <DownOutlined />}

                        {openDropdown && (
                            <div className="iky-nav__dropdown" onClick={(e) => e.stopPropagation()}>
                                <button
                                    className="iky-nav__dropdown-item"
                                    onClick={() => {
                                        setOpenDropdown(false);
                                        setOpenProfile(true);
                                    }}
                                >
                                    {isEn ? 'Profile' : 'Thông tin cá nhân'}
                                </button>

                                <button className="iky-nav__dropdown-item" onClick={handleOpenGuide}>
                                    {isEn ? 'User Guide' : 'Hướng dẫn sử dụng'}
                                </button>

                                <button
                                    className="iky-nav__dropdown-item"
                                    onClick={handleLogout}
                                    disabled={isLoggingOut}
                                >
                                    {isLoggingOut
                                        ? isEn
                                            ? 'Logging out...'
                                            : 'Đang đăng xuất...'
                                        : isEn
                                          ? 'Logout'
                                          : 'Đăng xuất'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>  
            </header>
            {isLoggingOut && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 999999,
                        background: 'rgba(255, 255, 255, 0.92)',
                        backdropFilter: 'blur(6px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <span className="iky-wave-text">
                        {isEn ? 'Logging out...' : 'Đang đăng xuất...'}
                    </span>
                </div>
            )}
        </>
    );
};

export default Navbar;
