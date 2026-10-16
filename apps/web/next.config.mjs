/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@stellar-relay/sdk', '@stellar-relay/shared'],
};

export default nextConfig;
