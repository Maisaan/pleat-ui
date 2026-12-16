import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "export",
  // GitHub Pages serves the site under /<repo>; the deploy workflow passes it in.
  basePath: process.env.PAGES_BASE_PATH,
}

export default nextConfig
