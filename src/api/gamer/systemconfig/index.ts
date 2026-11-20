import request from '@/config/axios'

/** 系统配置信息 */
export interface SystemConfig {
  id: number // 主键ID
  configKey?: string // 配置键名
  configValue: string // 配置值(支持长文本)
  configGroupKey?: string // 配置分组键名
  configGroupName?: string // 配置分组名称
  title?: string // 配置标题
  description: string // 配置描述
}

/** 页面装修手机端预览信息。 */
export interface PageDecorationPreview {
  tenantId?: number
  h5Key?: string
  h5Path?: string
  websites?: string[]
  h5Url?: string
  previewUrl?: string
  configValues?: Record<string, string>
}

export type RealNameProvider = 'aliyun' | 'aliyun-market'

export interface AliyunRealNameConfig {
  tenantId: number
  provider: RealNameProvider
  accessKeyId: string
  secretConfigured: boolean
  appCodeConfigured: boolean
}

// 系统配置 API
export const SystemConfigApi = {
  getAliyunRealNameConfig: async () => {
    return await request.get<AliyunRealNameConfig>({ url: '/gamer/system-config/aliyun-real-name' })
  },
  saveAliyunRealNameConfig: async (data: { provider: RealNameProvider, accessKeyId?: string, accessKeySecret?: string, appCode?: string }) => {
    return await request.put({ url: '/gamer/system-config/aliyun-real-name', data })
  },
  // 查询系统配置分页
  getSystemConfigPage: async (params?: any) => {
    return await request.get({ url: `/gamer/system-config/list`, params })
  },
  getSystemLogoName: async (params?: any) => {
    return await request.get({ url: `/gamer/system-config/getSiteBasicConfig`, params })
  },
  /** 获取当前租户微信防红链接及页面装修预览配置。 */
  getPageDecorationPreview: async () => {
    return await request.get<PageDecorationPreview>({ url: `/gamer/system-config/getPageDecorationPreview` })
  },

  // 查询系统配置详情
  getSystemConfig: async (id: number) => {
    return await request.get({ url: `/gamer/system-config/get?id=${id}` })
  },

  // 更新系统配置
  updateSystem: async (data: SystemConfig) => {
    return await request.post({ url: `/gamer/system-config/createOrUpdate`, data })
  },

  // 新增系统配置
  createSystemConfig: async (data: SystemConfig) => {
    return await request.post({ url: `/gamer/system-config/create`, data })
  },

  // 修改系统配置
  updateSystemConfig: async (data: SystemConfig) => {
    return await request.put({ url: `/gamer/system-config/update`, data })
  },

  // 删除系统配置
  deleteSystemConfig: async (id: number) => {
    return await request.delete({ url: `/gamer/system-config/delete?id=${id}` })
  },

  /** 批量删除系统配置 */
  deleteSystemConfigList: async (ids: number[]) => {
    return await request.delete({ url: `/gamer/system-config/delete-list?ids=${ids.join(',')}` })
  },

  // 导出系统配置 Excel
  exportSystemConfig: async (params) => {
    return await request.download({ url: `/gamer/system-config/export-excel`, params })
  },
}
