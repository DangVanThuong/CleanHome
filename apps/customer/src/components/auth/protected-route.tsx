'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Loading } from '@/components/ui';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || user?.role !== 'CUSTOMER')) {
      const next = encodeURIComponent(pathname || '/');
      router.replace(`/login?redirect=${next}`);
    }
  }, [isLoading, isAuthenticated, user, router, pathname]);

  if (isLoading) {
    return <Loading label="Đang kiểm tra phiên đăng nhập..." />;
  }

  if (!isAuthenticated || user?.role !== 'CUSTOMER') {
    return null;
  }

  return <>{children}</>;
}
