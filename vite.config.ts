/// <reference types="vitest" />

import legacy from '@vitejs/plugin-legacy'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { defineConfig } from 'vite'
import { version as webVersion } from './package.json'
import mobileVersion from './app-version.json'

const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true'
export default defineConfig(({ command, mode }) => {
  const isInternalBuild = mode === 'internal'
  const nativeVersionName = isInternalBuild
    ? `${mobileVersion.version}d${mobileVersion.devNumber}`
    : mobileVersion.version
  const appVersion = isInternalBuild
    ? nativeVersionName
    : `${mobileVersion.version} (${mobileVersion.buildNumber})`
  const version = isCapacitorBuild ? appVersion : webVersion
  const versionManifest = {
    version,
    ...(isCapacitorBuild ? { versionName: nativeVersionName } : {}),
    internalTools: isInternalBuild,
  }

  return {
    define: {
      __APP_VERSION__: JSON.stringify(version),
      __INTERNAL_TOOLS_BUILD__: isInternalBuild || (command === 'serve' && mode === 'development'),
    },
    plugins: [
      vue(),
      legacy(),
      {
        name: 'easy-codec-version-manifest',
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: JSON.stringify(versionManifest),
          })
        },
      },
    ],
    css: {
      preprocessorOptions: {
        css: {
          additionalData: `@import "@/theme/variables.css";`,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    base: isCapacitorBuild ? '/' : '/EasyCodec/',
    test: {
      globals: true,
      environment: 'jsdom',
      include: ['src/**/*.spec.ts'],
    }
  }
})
