<script setup lang="ts">
import RelationsPanel from './RelationsPanel.vue'

defineOptions({ name: 'TenantOrderRelation' })
</script>

<template>
  <ContentWrap title="关联租户">
    <RelationsPanel />
  </ContentWrap>
</template>
