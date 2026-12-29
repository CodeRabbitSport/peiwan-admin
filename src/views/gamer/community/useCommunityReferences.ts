import type { UserInfo } from '@/api/gamer/userinfo'
import { UserInfoApi } from '@/api/gamer/userinfo'
import type { UserMoment } from '@/api/gamer/usermoment'
import { UserMomentApi } from '@/api/gamer/usermoment'
import { UserMomentContentApi } from '@/api/gamer/usermomentcontent'
import { checkPermi } from '@/utils/permission'

export function momentTitle(moment?: Partial<UserMoment>, id?: number) {
  const text = String(moment?.title || moment?.content || moment?.topic || '').replace(/\s+/g, ' ').trim()
  if (text) return text
  if (moment?.videoUrl) return '视频动态'
  if (moment?.voiceUrl) return '语音动态'
  if (moment?.images?.length) return '图片动态'
  return id ? `动态 #${id}` : '—'
}

export function momentImages(value: unknown): string[] {
  if (!value) return []
  let images = value
  if (typeof images === 'string') {
    const text = images
    try {
      images = JSON.parse(text)
    }
    catch {
      images = text.split(',')
    }
  }
  if (!Array.isArray(images)) return []
  return images.filter(Boolean).map((item) => {
    const url = String(item).trim()
    try {
      return decodeURIComponent(url)
    }
    catch {
      return url
    }
  }).filter(Boolean)
}

export async function loadMomentDetail(id: number): Promise<UserMoment | undefined> {
  const moment: UserMoment | undefined = await UserMomentApi.getUserMoment(id)
  if (!moment) return undefined
  if (!moment.content && checkPermi(['gamer:user-moment-content:query'])) {
    const content = await UserMomentContentApi.getUserMomentContentPage({ momentId: id, pageNo: 1, pageSize: 1 }).catch(() => undefined)
    const detail = content?.list?.[0]
    if (detail) return { ...moment, content: detail.content, images: moment.images || detail.images }
  }
  return moment
}

export function useCommunityReferences() {
  const users = shallowRef<Record<number, UserInfo>>({})
  const moments = shallowRef<Record<number, UserMoment>>({})
  let requestVersion = 0

  async function loadReferences(userIds: (number | undefined)[], momentIds: (number | undefined)[] = []) {
    const version = ++requestVersion
    const uniqueUsers = [...new Set(userIds.filter((id): id is number => !!id))]
    const uniqueMoments = [...new Set(momentIds.filter((id): id is number => !!id))]
    const [userResults, momentResults] = await Promise.all([
      Promise.allSettled(checkPermi(['gamer:user-info:query']) ? uniqueUsers.map(id => UserInfoApi.getUserInfo(id)) : []),
      Promise.allSettled(checkPermi(['gamer:user-moment:query']) ? uniqueMoments.map(id => loadMomentDetail(id)) : []),
    ])
    if (version !== requestVersion) return
    users.value = Object.fromEntries(userResults.flatMap((result, index) =>
      result.status === 'fulfilled' && result.value ? [[uniqueUsers[index], result.value]] : [],
    ))
    moments.value = Object.fromEntries(momentResults.flatMap((result, index) =>
      result.status === 'fulfilled' && result.value ? [[uniqueMoments[index], result.value]] : [],
    ))
  }

  function userName(id?: number) {
    return id ? users.value[id]?.nickname || `用户 #${id}` : '—'
  }

  function getMomentTitle(id?: number) {
    return momentTitle(id ? moments.value[id] : undefined, id)
  }

  return { users, moments, loadReferences, userName, getMomentTitle }
}
