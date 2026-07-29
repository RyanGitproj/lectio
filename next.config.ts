import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Les Server Actions reçoivent le contenu des notes ; la limite par défaut
    // (1 Mo) est large, on la resserre.
    serverActions: { bodySizeLimit: '256kb' },
  },
  // pdf.js embarque des modules Node inutiles côté navigateur.
  webpack: (webpackConfig) => {
    webpackConfig.resolve.alias = { ...webpackConfig.resolve.alias, canvas: false };
    return webpackConfig;
  },
};

export default config;
