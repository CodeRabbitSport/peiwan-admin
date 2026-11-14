<script setup lang="ts">
// 复用原系统配置的阿里云实名组件：自己读取和保存 /gamer/system-config/aliyun-real-name。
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
