import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@cleanhome/ui', '@cleanhome/contracts'],
};

export default nextConfig;
