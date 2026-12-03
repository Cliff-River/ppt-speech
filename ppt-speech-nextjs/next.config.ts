import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  // 允许通过 127.0.0.1 / localhost 访问 dev 资源（/_next/static/chunks 等）。
  // Next 默认只放行 localhost，用 127.0.0.1 打开页面时会拦截 JS 块导致不 hydrate。
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
