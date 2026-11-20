<script setup lang="ts">
// 复用原系统配置的实名接口组件：自己读取和保存租户接口选择及凭据。
import AliyunRealNameConfig from '@/views/system/systemconfig/components/AliyunRealNameConfig.vue'
</script>

<template>
  <div class="aliyun-field">
    <AliyunRealNameConfig />
  </div>
</template>

<style scoped>
.aliyun-field {
  padding: 14px 0;
}
</style>
