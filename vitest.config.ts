import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import AutoImport from 'unplugin-auto-import/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vitest/config'

// 与 build/vite/index.ts 一致的自动导入，不生成 d.ts，避免覆盖项目里的声明文件。
export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    AutoImport({
      imports: ['vue', 'vue-router', {
        '@/hooks/web/useI18n': ['useI18n'],
        '@/hooks/web/useMessage': ['useMessage'],
        '@/utils/formRules': ['required'],
        '@/utils/dict': ['DICT_TYPE'],
      }],
      resolvers: [ElementPlusResolver()],
      dts: false,
    }),
    Components({ resolvers: [ElementPlusResolver()], dts: false, dirs: [] }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.spec.ts'],
    server: { deps: { inline: ['element-plus'] } },
    css: false,
  },
})
