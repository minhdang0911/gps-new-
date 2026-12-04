'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Row, Col, Menu } from 'antd';
import { CustomerServiceOutlined, FileTextOutlined } from '@ant-design/icons';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import styles from './SupportPage.module.css';

import { getSupportLocale } from './data/locales';
import { useLangFromPath } from './hooks/useLangFromPath';
import { buildSupportContent } from './data/supportContent';

import HeroHeader from './components/HeroHeader';
import KpiStrip from './components/KpiStrip';
import IntroCard from './components/IntroCard';
import ContactCard from './components/ContactCard';
import FeedbackForm from './components/FeedbackForm';
import SupportChannels from './components/SupportChannels';
import FaqSection from './components/FaqSection';
import MapSection from './components/MapSection';

import InstallAcceptanceProcess from './components/InstallAcceptanceProcess';

export default function SupportPage() {
    const pathname = usePathname() || '/support';
    const router = useRouter();
    const searchParams = useSearchParams();
    const isEn = useLangFromPath(pathname);

    const t = useMemo(() => getSupportLocale(isEn), [isEn]);
    const { kpiTexts, faqItems, supportChannels } = useMemo(() => buildSupportContent(isEn), [isEn]);

    const tabParam = searchParams.get('tab');
    const imeiParam = searchParams.get('imei');
    const resolvedTab = tabParam === 'acceptance' || Boolean(imeiParam) ? 'acceptance' : 'support';

    const [mapLocation, setMapLocation] = useState('hcm');
    const [activeKey, setActiveKey] = useState(resolvedTab);

    useEffect(() => {
        setActiveKey(resolvedTab);
    }, [resolvedTab]);

    const handleSelectTab = (nextKey) => {
        setActiveKey(nextKey);
        const params = new URLSearchParams(searchParams.toString());
        params.delete('lang');
        if (nextKey === 'acceptance') {
            params.set('tab', 'acceptance');
        } else {
            params.delete('tab');
            params.delete('imei');
        }
        const qs = params.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    };

    const menuItems = [
        {
            key: 'support',
            icon: <CustomerServiceOutlined />,
            label: isEn ? 'Customer support' : 'Hỗ trợ khách hàng',
        },
        {
            key: 'acceptance',
            icon: <FileTextOutlined />,
            label: isEn ? 'Installation acceptance' : 'Quy trình nghiệm thu lắp đặt',
        },
    ];

    return (
        <div className={styles.supportPage}>
            <div className={styles.supportPageGradient} />

            <div className={styles.supportLayout}>
                <aside className={styles.supportSidebar}>
                    <div className={styles.sidebarTitle}>{isEn ? 'Support' : 'Hỗ trợ'}</div>

                    <Menu
                        mode="inline"
                        selectedKeys={[activeKey]}
                        items={menuItems}
                        onClick={(e) => handleSelectTab(e.key)}
                        className={styles.sidebarMenu}
                    />
                </aside>

                <main className={styles.supportMain}>
                    {activeKey === 'support' ? (
                        <div className={styles.supportPageInner}>
                            <HeroHeader t={t} isEn={isEn} />

                            <KpiStrip items={kpiTexts} />

                            <Row gutter={[20, 20]} className={styles.supportTopRow}>
                                <Col xs={24} xl={15}>
                                    <div className={styles.stackColumn}>
                                        <IntroCard t={t} isEn={isEn} />
                                        <ContactCard t={t} isEn={isEn} />
                                    </div>
                                </Col>

                                <Col xs={24} xl={9}>
                                    <FeedbackForm t={t} isEn={isEn} />
                                </Col>
                            </Row>

                            <SupportChannels isEn={isEn} channels={supportChannels} />

                            <FaqSection isEn={isEn} faqItems={faqItems} />

                            <MapSection t={t} mapLocation={mapLocation} setMapLocation={setMapLocation} />
                        </div>
                    ) : (
                        <div className={styles.supportPageInner}>
                            <InstallAcceptanceProcess />
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
