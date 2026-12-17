import { Suspense } from 'react';
import SupportPage from './SupportPage';
import PageTourButton from '../components/PageTourButton';

export default function Page() {
    return (
        <Suspense fallback={null}>
            <SupportPage />
            <PageTourButton
                customSteps={[
                    {
                        title: 'Danh mục hỗ trợ',
                        description: 'Chuyển đổi giữa Hỗ trợ khách hàng và Quy trình nghiệm thu lắp đặt.',
                        selector: 'aside, .ant-menu',
                    },
                    {
                        title: 'Gửi phản hồi',
                        description: 'Điền thông tin và mô tả sự cố (kèm IMEI nếu có) để đội kỹ thuật hỗ trợ nhanh.',
                        selector: 'form',
                    },
                    {
                        title: 'Chẩn đoán nhanh để nghiệm thu',
                        description: 'Nhập IMEI, biển số hoặc loại xe để chẩn đoán và điền thông tin trước khi xuất PDF.',
                        selector: 'input[placeholder*="IMEI"], .ant-input',
                    },
                ]}
            />
        </Suspense>
    );
}
