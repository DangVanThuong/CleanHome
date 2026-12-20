import { PortalFoundationShell } from '@cleanhome/ui';
import { customerAppEnv } from '@/config/env';

const PLANNED_MODULES = [
  'Tài khoản, hồ sơ cá nhân & quản lý sổ địa chỉ (dịch vụ & giao hàng)',
  'Danh mục dịch vụ vệ sinh, đặt lịch theo khung giờ & theo dõi đơn dịch vụ',
  'Danh mục sản phẩm vệ sinh, giỏ hàng, checkout & quản lý đơn mua sản phẩm',
  'Thanh toán thực tế: CASH, BANK TRANSFER và VNPAY',
] as const;

export default function CustomerHomePage() {
  return (
    <PortalFoundationShell
      portalName="Customer"
      title="Phân hệ Khách hàng — Đặt dịch vụ vệ sinh & Mua sản phẩm trực tuyến"
      subtitle="Bộ khung ứng dụng Customer (Next.js + React + TypeScript) đã khởi tạo độc lập tại cổng 3001, sẵn sàng tích hợp các module nghiệp vụ cốt lõi ở giai đoạn tiếp theo."
      gatewayUrl={customerAppEnv.apiGatewayUrl}
      plannedModules={PLANNED_MODULES}
    />
  );
}
