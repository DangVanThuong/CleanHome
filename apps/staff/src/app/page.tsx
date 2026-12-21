'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useStaffAuth } from '@/context/auth-context';

export default function StaffHomePage() {
  const router = useRouter();
  const { isAuthenticated, loading } = useStaffAuth();

  useEffect(() => {
    if (!loading) {
      router.replace(isAuthenticated ? '/dashboard' : '/login');
    }
  }, [isAuthenticated, loading, router]);

  return <div className="ch-staff-loading">Đang chuyển hướng...</div>;
}
