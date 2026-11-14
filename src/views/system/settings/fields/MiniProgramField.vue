<script setup lang="ts">
// 复用原页面设置的小程序组件：上传配置、版本发布、上传记录都在组件内完成。
import MiniProgramRelease from '@/views/system/page/components/MiniProgramRelease.vue'
</script>

<template>
  <div class="mini-field">
    <MiniProgramRelease />
  </div>
</template>

<style scoped>
.mini-field {
  padding: 14px 0;
}
</style>
