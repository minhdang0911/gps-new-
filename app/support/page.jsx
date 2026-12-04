import { Suspense } from 'react';
import SupportPage from './SupportPage';

export default function Page() {
    return (
        <Suspense fallback={null}>
            <SupportPage />
        </Suspense>
    );
}
