import { PortalFoundationShell } from '@cleanhome/ui';
import { adminAppEnv } from '@/config/env';

const PLANNED_MODULES = [
  'Dashboard tổng quan đơn dịch vụ, đơn sản phẩm & doanh thu theo mảng',
  'Quản lý khách hàng, nhân viên, danh mục dịch vụ & danh mục sản phẩm',
  'Điều phối đơn dịch vụ & xử lý/giao nhận đơn mua sản phẩm riêng biệt',
  'Quản lý tồn kho (nhập/xuất/giữ chỗ) & đối soát thanh toán (CASH, BANK TRANSFER, VNPAY)',
] as const;

export default function AdminHomePage() {
  return (
    <PortalFoundationShell
      portalName="Admin"
      title="Phân hệ Quản trị — Điều hành Dịch vụ, Sản phẩm, Kho & Thanh toán"
      subtitle="Bộ khung ứng dụng Admin (Next.js + React + TypeScript) đã khởi tạo độc lập tại cổng 3003, tách biệt rõ quản trị Dịch vụ và Sản phẩm."
      gatewayUrl={adminAppEnv.apiGatewayUrl}
      plannedModules={PLANNED_MODULES}
    />
  );
}
