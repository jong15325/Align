import ApiService from './ApiService'
import type { RoutineOccurrence, ScheduleStatus } from './ScheduleService'
import type { Tag } from './TagService'

export type RoutineWeekday =
    | 'MON'
    | 'TUE'
    | 'WED'
    | 'THU'
    | 'FRI'
    | 'SAT'
    | 'SUN'
export type RoutineDayOffset = 0 | 1

export type RoutineTime = {
    time: string
    dayOffset: RoutineDayOffset
}

export type RoutineRuleInput = {
    title: string
    weekdays: RoutineWeekday[]
    start: RoutineTime | null
    end: RoutineTime | null
    autoStart: boolean
    tagIds?: string[]
}

export type Routine = {
    id: string
    startsOn: string
    pausedFrom: string | null
    resumedOn: string | null
    endsBefore: string | null
    version: number
    status: 'ACTIVE' | 'PAUSED' | 'ENDED'
    rule: RoutineRuleInput & { effectiveFrom: string; tags: Tag[] }
}

export type RoutineLifecycleAction = 'pause' | 'resume' | 'end'
type NewRoutine = RoutineRuleInput & { startsOn: string }
type EditRoutine = RoutineRuleInput & { effectiveFrom: string; version: number }
type RoutineLifecycleInput = { effectiveDate: string; version: number }

type EditOccurrence = Pick<
    RoutineOccurrence,
    'title' | 'planDate' | 'startsAt' | 'endsAt' | 'autoStart' | 'version'
> & { reselectAutoStart?: boolean; tagIds?: string[] }
type OccurrenceStatusInput = { status: ScheduleStatus; version: number }
type ApplyOccurrenceForward = RoutineRuleInput & {
    version: number
    routineVersion: number
}

export const routinesKey = (tagId: string | null) =>
    ['/routines', tagId] as const

export const isRoutineRelatedKey = (key: unknown) =>
    Array.isArray(key) &&
    (key[0] === '/routines' ||
        key[0] === '/today' ||
        key[0] === '/weeks' ||
        key[0] === '/tasks' ||
        key[0] === '/occurrences')

const routineUrl = (id: string) => `/routines/${encodeURIComponent(id)}`
const occurrenceUrl = (id: string) => `/occurrences/${encodeURIComponent(id)}`

export const getRoutines = ([url, tagId]: ReturnType<typeof routinesKey>) =>
    ApiService.fetchDataWithAxios<Routine[]>({
        url,
        method: 'get',
        params: { tagId: tagId ?? undefined },
    })

export const getRoutine = (id: string, date?: string) =>
    ApiService.fetchDataWithAxios<Routine>({
        url: routineUrl(id),
        method: 'get',
        params: date ? { date } : undefined,
    })

export const createRoutine = (data: NewRoutine) =>
    ApiService.fetchDataWithAxios<Routine, NewRoutine>({
        url: '/routines',
        method: 'post',
        data,
    })

export const updateRoutine = (id: string, data: EditRoutine) =>
    ApiService.fetchDataWithAxios<Routine, EditRoutine>({
        url: routineUrl(id),
        method: 'patch',
        data,
    })

export const updateRoutineLifecycle = (
    id: string,
    action: RoutineLifecycleAction,
    data: RoutineLifecycleInput,
) =>
    ApiService.fetchDataWithAxios<Routine, RoutineLifecycleInput>({
        url: `${routineUrl(id)}/${action}`,
        method: 'post',
        data,
    })

export const deleteRoutine = (id: string, version: number) =>
    ApiService.fetchDataWithAxios<void>({
        url: routineUrl(id),
        method: 'delete',
        params: { version },
    })

export const getOccurrence = (id: string) =>
    ApiService.fetchDataWithAxios<RoutineOccurrence>({
        url: occurrenceUrl(id),
        method: 'get',
    })

export const updateOccurrence = (id: string, data: EditOccurrence) =>
    ApiService.fetchDataWithAxios<RoutineOccurrence, EditOccurrence>({
        url: occurrenceUrl(id),
        method: 'patch',
        data,
    })

export const setOccurrenceStatus = (id: string, data: OccurrenceStatusInput) =>
    ApiService.fetchDataWithAxios<RoutineOccurrence, OccurrenceStatusInput>({
        url: `${occurrenceUrl(id)}/status`,
        method: 'patch',
        data,
    })

export const applyOccurrenceForward = (
    id: string,
    data: ApplyOccurrenceForward,
) =>
    ApiService.fetchDataWithAxios<Routine, ApplyOccurrenceForward>({
        url: `${occurrenceUrl(id)}/apply-forward`,
        method: 'post',
        data,
    })
