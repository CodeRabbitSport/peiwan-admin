<script setup lang="ts">
import type { Field } from '../catalog'

import { ElMessage } from 'element-plus'
import { onMounted, ref } from 'vue'

import { TenantNew_getAssessmentCode, TenantNew_refreshAssessmentCode } from '@/api/system/tenant'

import '../components/field.css'

defineProps<{ field: Field }>()
const code = ref('')
const loading = ref(false)
async function load(refresh = false) {
  loading.value = true
  try {
    if (refresh) await TenantNew_refreshAssessmentCode({})
    code.value = await TenantNew_getAssessmentCode({})
    if (refresh) ElMessage.success('已生成新考核码')
  }
  catch (error) {
    console.error('获取考核码失败:', error)
    ElMessage.error('获取考核码失败')
  }
  finally { loading.value = false }
}
onMounted(() => load())
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong><small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control">
      <el-input :model-value="code" readonly class="w-[160px]!" placeholder="暂无考核码" />
      <el-button :loading="loading" @click="load(true)">
        生成新码
      </el-button>
    </div>
  </div>
</template>
