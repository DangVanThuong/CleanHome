export const adminAppEnv = {
  apiGatewayUrl: process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:4000/api/v1',
  appUrl: process.env.NEXT_PUBLIC_ADMIN_APP_URL ?? 'http://localhost:3003',
} as const;
