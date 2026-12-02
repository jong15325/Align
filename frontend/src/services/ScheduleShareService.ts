import appConfig from '@/configs/app.config'
import ApiService from './ApiService'

export type ScheduleShareItem = {
    title: string | null
    startsAt: string
    endsAt: string | null
}

export type ScheduleShareOptions = {
    showTitles: boolean
    expiresInDays: 1 | 7 | 30
}

export type ScheduleShareMetadata = {
    planDate: string
    createdAt: string
    expiresAt: string
    showTitles: boolean
}

export type PublicScheduleShare = Omit<ScheduleShareMetadata, 'showTitles'> & {
    items: ScheduleShareItem[]
}

const ownerUrl = (planDate: string) =>
    `/schedule-shares/${encodeURIComponent(planDate)}`

export async function apiGetScheduleShare(
    planDate: string,
    signal: AbortSignal,
) {
    const data = await ApiService.fetchDataWithAxios<
        ScheduleShareMetadata | ''
    >({ url: ownerUrl(planDate) }, signal)
    return data || null
}

export const apiCreateScheduleShare = (
    planDate: string,
    request: ScheduleShareOptions & { preview: ScheduleShareItem[] },
    signal: AbortSignal,
) =>
    ApiService.fetchDataWithAxios<
        ScheduleShareMetadata & { token: string },
        typeof request
    >({ url: ownerUrl(planDate), method: 'post', data: request }, signal)

export const apiRevokeScheduleShare = (planDate: string, signal: AbortSignal) =>
    ApiService.fetchDataWithAxios<void>(
        { url: ownerUrl(planDate), method: 'delete' },
        signal,
    )

export async function apiGetPublicScheduleShare(
    token: string,
    signal: AbortSignal,
): Promise<PublicScheduleShare | null> {
    const response = await fetch(
        `${appConfig.apiPrefix}/public/schedule-shares/${encodeURIComponent(token)}`,
        {
            signal,
            credentials: 'omit',
            cache: 'no-store',
            referrerPolicy: 'no-referrer',
        },
    )
    if (response.status === 404) return null
    if (!response.ok) throw new Error('공유 시간표를 불러오지 못했습니다.')
    return response.json()
}
