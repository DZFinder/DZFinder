import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow shipping transformers.js ONNX models through Next.js
  experimental: {
    serverComponentsExternalPackages: ["sharp", "onnxruntime-node"],
  },

  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Stub Node-only modules for browser bundle
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        sharp: false,
        "onnxruntime-node": false,
      };
    }
    return config;
  },
};

export default nextConfig;
