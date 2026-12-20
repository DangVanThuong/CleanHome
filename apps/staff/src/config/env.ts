export const staffAppEnv = {
  apiGatewayUrl: process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:4000/api/v1',
  appUrl: process.env.NEXT_PUBLIC_STAFF_APP_URL ?? 'http://localhost:3002',
} as const;
