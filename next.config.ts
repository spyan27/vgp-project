import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The Playwright server builds into its own folder, so it can run while a
  // regular `npm run dev` is open without the two overwriting each other's files.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  webpack(config, { dev }) {
    // In dev, every SQLite write (each answer, purchase or event) used to trigger a rebuild
    // and a hot refresh of the open page, which could break mid-challenge (see TRACE.md).
    // The database, build folders and test output are never imported, so the watcher can ignore them.
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/.next*/**", "**/prisma/*.db", "**/prisma/*.db-journal", "**/test-results/**", "**/playwright-report/**", "**/metrics-out/**"],
      };
    }
    return config;
  },
};

export default nextConfig;
