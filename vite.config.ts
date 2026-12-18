import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: mode === 'pages' ? '/personal-space/' : '/',
  publicDir: 'static',
}))
