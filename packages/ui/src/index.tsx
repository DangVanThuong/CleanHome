import React from 'react';

export const CLEANHOME_TOKENS = {
  ink: '#16263e',
  blue: '#2563eb',
  blueHover: '#1d4ed8',
  navy: '#0f1f3d',
  navyLine: '#2a3b5e',
  navyMuted: '#c7d4ec',
  surface: '#ffffff',
  surfaceAlt: '#f4f6fa',
  line: '#dbe2ee',
  muted: '#4b5b73',
  tintBg: '#eaf1ff',
  tintBorder: '#bfdbfe',
} as const;

export interface BrandMarkProps {
  portalLabel: string;
  inverted?: boolean;
}

export function BrandMark({ portalLabel, inverted = false }: BrandMarkProps): React.JSX.Element {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.625rem',
        fontWeight: 800,
        fontSize: '1.25rem',
        letterSpacing: '-0.02em',
        color: inverted ? '#ffffff' : CLEANHOME_TOKENS.ink,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '2.25rem',
          height: '2.25rem',
          borderRadius: '0.625rem',
          backgroundColor: CLEANHOME_TOKENS.blue,
          color: '#ffffff',
          fontSize: '1rem',
          fontWeight: 800,
        }}
      >
        CH
      </span>
      <span>CleanHome 2.0</span>
      <span
        style={{
          fontSize: '0.75rem',
          fontWeight: 700,
          padding: '0.2rem 0.625rem',
          borderRadius: '999px',
          backgroundColor: inverted ? CLEANHOME_TOKENS.navyLine : CLEANHOME_TOKENS.tintBg,
          border: `1.5px solid ${inverted ? CLEANHOME_TOKENS.navyLine : CLEANHOME_TOKENS.tintBorder}`,
          color: inverted ? '#93c5fd' : CLEANHOME_TOKENS.blueHover,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        {portalLabel}
      </span>
    </div>
  );
}

export interface PortalFoundationShellProps {
  portalName: 'Customer' | 'Staff' | 'Admin';
  title: string;
  subtitle: string;
  gatewayUrl: string;
  plannedModules: readonly string[];
}

export function PortalFoundationShell({
  portalName,
  title,
  subtitle,
  gatewayUrl,
  plannedModules,
}: PortalFoundationShellProps): React.JSX.Element {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: CLEANHOME_TOKENS.surfaceAlt,
        color: CLEANHOME_TOKENS.ink,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header
        style={{
          backgroundColor:
            portalName === 'Admin' ? CLEANHOME_TOKENS.navy : CLEANHOME_TOKENS.surface,
          borderBottom: `1.5px solid ${portalName === 'Admin' ? CLEANHOME_TOKENS.navyLine : CLEANHOME_TOKENS.line}`,
          padding: '1rem 1.5rem',
        }}
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <BrandMark portalLabel={portalName} inverted={portalName === 'Admin'} />
          <span
            style={{
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: portalName === 'Admin' ? CLEANHOME_TOKENS.navyMuted : CLEANHOME_TOKENS.muted,
            }}
          >
            Task 01 · Monorepo Foundation Ready
          </span>
        </div>
      </header>

      <main
        style={{
          maxWidth: '1200px',
          width: '100%',
          margin: '0 auto',
          padding: '2.5rem 1.5rem',
          flex: 1,
        }}
      >
        <section
          style={{
            backgroundColor: CLEANHOME_TOKENS.navy,
            color: '#ffffff',
            borderRadius: '1.5rem',
            padding: '2.25rem',
            marginBottom: '2rem',
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: '0.8125rem',
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#93c5fd',
            }}
          >
            CleanHome 2.0 · {portalName} Application
          </p>
          <h1
            style={{
              margin: '0.75rem 0',
              fontSize: '2rem',
              lineHeight: 1.2,
              fontWeight: 800,
            }}
          >
            {title}
          </h1>
          <p
            style={{
              margin: 0,
              maxWidth: '720px',
              fontSize: '1rem',
              lineHeight: 1.6,
              color: CLEANHOME_TOKENS.navyMuted,
            }}
          >
            {subtitle}
          </p>
        </section>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '1.5rem',
          }}
        >
          <section
            style={{
              backgroundColor: CLEANHOME_TOKENS.surface,
              border: `1.5px solid ${CLEANHOME_TOKENS.line}`,
              borderRadius: '1.25rem',
              padding: '1.5rem',
            }}
          >
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.125rem', fontWeight: 700 }}>
              Kết nối Kiến trúc
            </h2>
            <p
              style={{
                margin: '0 0 1rem',
                fontSize: '0.875rem',
                lineHeight: 1.6,
                color: CLEANHOME_TOKENS.muted,
              }}
            >
              Ứng dụng được cấu hình để giao tiếp độc lập qua API Gateway thực tế (không sử dụng
              mock API hay dữ liệu giả lập).
            </p>
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: CLEANHOME_TOKENS.tintBg,
                border: `1.5px solid ${CLEANHOME_TOKENS.tintBorder}`,
                fontSize: '0.8125rem',
                fontWeight: 600,
                wordBreak: 'break-all',
              }}
            >
              API Gateway Endpoint: <code>{gatewayUrl}</code>
            </div>
          </section>

          <section
            style={{
              backgroundColor: CLEANHOME_TOKENS.surface,
              border: `1.5px solid ${CLEANHOME_TOKENS.line}`,
              borderRadius: '1.25rem',
              padding: '1.5rem',
            }}
          >
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.125rem', fontWeight: 700 }}>
              Phạm vi Module sẽ triển khai ở các Task tiếp theo
            </h2>
            <ul
              style={{
                margin: 0,
                paddingLeft: '1.25rem',
                fontSize: '0.9rem',
                lineHeight: 1.8,
                color: CLEANHOME_TOKENS.muted,
              }}
            >
              {plannedModules.map((mod) => (
                <li key={mod}>{mod}</li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
