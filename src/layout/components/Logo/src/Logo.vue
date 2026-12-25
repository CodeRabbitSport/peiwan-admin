<script lang="ts" setup>
import { computed, onMounted, ref, unref, watch } from 'vue'

import { useDesign } from '@/hooks/web/useDesign'
import { useAppStore } from '@/store/modules/app'
import { usePermissionStore } from '@/store/modules/permission'

defineOptions({ name: 'Logo' })

const { getPrefixCls } = useDesign()

const prefixCls = getPrefixCls('logo')

const appStore = useAppStore()
const permissionStore = usePermissionStore()

const show = ref(true)

const title = computed(() => appStore.getSiteName || appStore.getTitle)

const logoUrl = computed(() => appStore.getSiteLogoUrl)

const layout = computed(() => appStore.getLayout)

const collapse = computed(() => appStore.getCollapse)

const isHqPerspective = computed(() => permissionStore.getPerspective === 'hq')

const homeTarget = computed(() => (isHqPerspective.value ? '/hq-business/dashboard' : '/'))

onMounted(() => {
  if (unref(collapse)) show.value = false
})

watch(
  () => collapse.value,
  (collapse: boolean) => {
    if (unref(layout) === 'topLeft' || unref(layout) === 'cutMenu') {
      show.value = true
      return
    }
    if (!collapse) {
      setTimeout(() => {
        show.value = !collapse
      }, 200)
    }
    else {
      show.value = !collapse
    }
  },
)

watch(
  () => layout.value,
  (layout) => {
    if (layout === 'top' || layout === 'cutMenu') {
      show.value = true
    }
    else {
      show.value = !unref(collapse)
    }
  },
)
</script>

<template>
  <div class="border-b border-[#e6ebf2] dark:border-[var(--el-border-color)]">
    <router-link
      class="relative flex cursor-pointer items-center overflow-hidden px-[14px] decoration-none !h-[var(--logo-height)]"
      :class="[
        prefixCls,
        layout !== 'classic' ? `${prefixCls}__Top` : '',
      ]"
      :to="homeTarget"
    >
      <img
        v-if="logoUrl"
        class="h-[32px] w-[32px] flex-shrink-0 rounded-[8px] object-contain"
        :src="logoUrl"
      >
      <img
        v-else
        class="h-[32px] w-[32px] flex-shrink-0 rounded-[8px]"
        src="@/assets/imgs/logo.png"
      >
      <div
        v-if="show"
        class="ml-[10px] min-w-0 flex items-center gap-[6px]"
      >
        <span
          class="truncate text-[15px] font-semibold tracking-tight"
          :style="{ color: 'var(--logo-title-text-color)' }"
        >
          {{ title }}
        </span>
        <el-tag
          v-if="isHqPerspective"
          size="small"
          effect="light"
          class="!border-[#c7d2fe] !bg-[#eef2ff] !text-[#4338ca]"
        >
          总站
        </el-tag>
      </div>
    </router-link>
  </div>
</template>
