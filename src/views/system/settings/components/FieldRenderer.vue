<script setup lang="ts">
import type { Field } from '../catalog'
import type { SettingsStore } from '../useSettings'

import AliyunRealNameField from '../fields/AliyunRealNameField.vue'
import AssessmentCodeField from '../fields/AssessmentCodeField.vue'
import AutoPickOrderField from '../fields/AutoPickOrderField.vue'
import DecorationPreviewField from '../fields/DecorationPreviewField.vue'
import H5LinkField from '../fields/H5LinkField.vue'
import MiniProgramField from '../fields/MiniProgramField.vue'
import NavTextField from '../fields/NavTextField.vue'
import OrderTimeoutField from '../fields/OrderTimeoutField.vue'
import TencentAccountsField from '../fields/TencentAccountsField.vue'
import ThemeField from '../fields/ThemeField.vue'
import SettingField from './SettingField.vue'

defineProps<{ field: Field, store: SettingsStore }>()
defineEmits<{ saved: [key: string, value: unknown] }>()
const CUSTOM: Record<string, any> = { AliyunRealNameField, AssessmentCodeField, AutoPickOrderField, DecorationPreviewField, H5LinkField, MiniProgramField, NavTextField, OrderTimeoutField, TencentAccountsField, ThemeField }
</script>

<template>
  <component :is="CUSTOM[field.component!]" v-if="field.type === 'custom'" :field="field" :store="store" />
  <SettingField v-else :field="field" :store="store" @saved="(k, v) => $emit('saved', k, v)" />
</template>
