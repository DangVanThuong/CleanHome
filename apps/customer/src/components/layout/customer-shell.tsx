'use client';

import type { ReactNode } from 'react';
import { Footer } from './footer';
import { Header } from './header';

export function CustomerShell({ children }: { children: ReactNode }) {
  return (
    <div className="ch-app-shell">
      <Header />
      <main className="ch-main">{children}</main>
      <Footer />
    </div>
  );
}
