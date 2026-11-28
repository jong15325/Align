import ApiService from './ApiService'
import type { Tag } from './TagService'
import type { Task } from './TaskService'

export type ScheduleStatus =
    | 'SCHEDULED'
    | 'IN_PROGRESS'
    | 'COMPLETED'
    | 'SKIPPED'

export type ScheduleInput = {
    title: string
    planDate: string
    startsAt: string | null
    endsAt: string | null
    autoStart: boolean
    tagIds?: string[]
}

export type NewSchedule = ScheduleInput & { startsAt: string }

type ScheduleRecord = {
    id: string
    status: ScheduleStatus
    startedAt: string | null
    completedAt: string | null
    version: number
    tags: Tag[]
    linkedTasks: LinkedTask[]
}

export type LinkedTask = Pick<
    Task,
    'id' | 'title' | 'completedAt' | 'version' | 'tags'
>

export type Schedule = NewSchedule &
    ScheduleRecord & {
        kind: 'SCHEDULE'
        originalPlanDate: null
        routineId: null
    }

export type RoutineOccurrence = ScheduleInput &
    ScheduleRecord & {
        kind: 'ROUTINE_OCCURRENCE'
        originalPlanDate: string
        routineId: string
    }

export type ScheduledItem = Schedule | RoutineOccurrence
export type TimedTask = Task & { planDate: string; startsAt: string }
export type TimedDayItem =
    | Schedule
    | (RoutineOccurrence & { startsAt: string })
    | TimedTask
export type DayItem = ScheduledItem | Task

export const dayItemKey = ({ kind, id }: Pick<DayItem, 'kind' | 'id'>) =>
    kind + ':' + id

type ScheduleDay = {
    planDate: string
    timeZone: 'Asia/Seoul'
    serverNow: string
    timeline: TimedDayItem[]
    untimed: ((RoutineOccurrence & { startsAt: null }) | Task)[]
    remaining: TimedDayItem[]
    now: ScheduledItem | null
    next: TimedDayItem | null
}

type EditSchedule = NewSchedule & {
    version: number
    reselectAutoStart?: boolean
}

const scheduleUrl = (id: string) => `/schedules/${encodeURIComponent(id)}`

export const todayKey = (date: string) => ['/today', date] as const

export const getToday = ([url, date]: ReturnType<typeof todayKey>) =>
    ApiService.fetchDataWithAxios<ScheduleDay>({
        url,
        method: 'get',
        params: { date },
    })

export const getSchedule = (id: string) =>
    ApiService.fetchDataWithAxios<Schedule>({
        url: scheduleUrl(id),
        method: 'get',
    })

export const createSchedule = (data: NewSchedule) =>
    ApiService.fetchDataWithAxios<Schedule, NewSchedule>({
        url: '/schedules',
        method: 'post',
        data,
    })

export const editSchedule = (
    { id, version }: Schedule,
    draft: NewSchedule,
    reselectAutoStart: boolean,
) =>
    ApiService.fetchDataWithAxios<Schedule, EditSchedule>({
        url: scheduleUrl(id),
        method: 'patch',
        data: { ...draft, version, reselectAutoStart },
    })

export const deleteSchedule = ({ id, version }: Schedule) =>
    ApiService.fetchDataWithAxios<void>({
        url: scheduleUrl(id),
        method: 'delete',
        params: { version },
    })

export const updateScheduleStatus = (
    { id, version }: Schedule,
    status: ScheduleStatus,
) =>
    ApiService.fetchDataWithAxios<Schedule>({
        url: `${scheduleUrl(id)}/status`,
        method: 'patch',
        data: { status, version },
    })
