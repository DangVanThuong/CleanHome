import { PortalFoundationShell } from '@cleanhome/ui';
import { staffAppEnv } from '@/config/env';

const PLANNED_MODULES = [
  'Đăng nhập nhân viên & quản lý hồ sơ được phân quyền',
  'Dashboard công việc dịch vụ được phân công & việc tiếp theo',
  'Xác nhận tiếp nhận, bắt đầu thực hiện & cập nhật hoàn thành dịch vụ',
  'Theo dõi lịch làm việc & lịch sử công việc dịch vụ',
] as const;

export default function StaffHomePage() {
  return (
    <PortalFoundationShell
      portalName="Staff"
      title="Phân hệ Nhân viên — Quản lý & Thực hiện Công việc Dịch vụ"
      subtitle="Bộ khung ứng dụng Staff (Next.js + React + TypeScript) đã khởi tạo độc lập tại cổng 3002, giao tiếp trực tiếp qua API Gateway thống nhất."
      gatewayUrl={staffAppEnv.apiGatewayUrl}
      plannedModules={PLANNED_MODULES}
    />
  );
}
