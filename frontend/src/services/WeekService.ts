import ApiService from './ApiService'

type WeekItem = {
    kind: 'SCHEDULE' | 'ROUTINE_OCCURRENCE' | 'TASK'
    id: string
    title: string
    planDate: string
    startsAt: string
    endsAt: string | null
}

export type WeekDay = {
    planDate: string
    timelineCount: number
    untimedCount: number
    items: WeekItem[]
    additionalCount: number
}

type Week = {
    startDate: string
    endDate: string
    today: string
    days: WeekDay[]
}

export const weekKey = (startDate: string) => ['/weeks', startDate] as const

export const getWeek = ([url, startDate]: ReturnType<typeof weekKey>) =>
    ApiService.fetchDataWithAxios<Week>({
        url,
        method: 'get',
        params: { startDate },
    })
