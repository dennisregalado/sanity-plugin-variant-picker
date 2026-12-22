import {defineConfig} from '@sanity/pkg-utils'

export default defineConfig({
  dist: 'dist',
  tsconfig: 'tsconfig.dist.json',
  exports: {
    '.': {
      source: './src/index.ts',
      import: './dist/index.js',
      default: './dist/index.js',
    },
  },

  // Leave package.json's `sideEffects: false` as it is, rather than computing it from the build
  sideEffects: false,

  // Remove this block to enable strict export validation
  tsdoc: {
    rules: {
      'ae-incompatible-release-tags': 'off',
      'ae-internal-missing-underscore': 'off',
      'ae-missing-release-tag': 'off',
    },
  },
})
