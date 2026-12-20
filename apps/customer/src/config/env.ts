export const customerAppEnv = {
  apiGatewayUrl: process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:4000/api/v1',
  appUrl: process.env.NEXT_PUBLIC_CUSTOMER_APP_URL ?? 'http://localhost:3001',
} as const;
