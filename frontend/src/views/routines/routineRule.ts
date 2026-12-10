import type {
    Routine,
    RoutineDayOffset,
    RoutineRuleInput,
    RoutineTime,
    RoutineWeekday,
} from '@/services/RoutineService'
import type { Tag } from '@/services/TagService'

export const routineWeekdays: Record<RoutineWeekday, string> = {
    MON: '월',
    TUE: '화',
    WED: '수',
    THU: '목',
    FRI: '금',
    SAT: '토',
    SUN: '일',
}

export const allRoutineWeekdays = Object.keys(
    routineWeekdays,
) as RoutineWeekday[]

export type RoutineRuleDraft = {
    title: string
    everyDay: boolean
    weekdays: RoutineWeekday[]
    timed: boolean
    startTime: string
    startDay: RoutineDayOffset
    includeEnd: boolean
    endTime: string
    endDay: RoutineDayOffset
    autoStart: boolean
    tagIds: string[]
}

export type RoutineRuleFieldError = {
    field: 'title' | 'weekdays' | 'startTime' | 'endTime'
    message: string
}

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export const isRoutineClockTime = (time: string) => timePattern.test(time)

export const invalidRoutineEndMessage =
    '종료 시각은 시작 시각보다 늦어야 합니다.'

export const isRoutineTimeLater = (later: RoutineTime, earlier: RoutineTime) =>
    later.dayOffset > earlier.dayOffset ||
    (later.dayOffset === earlier.dayOffset && later.time > earlier.time)

export const canDeleteRoutine = (
    { status, endsBefore }: Routine,
    today: string,
) => status === 'ENDED' && endsBefore !== null && endsBefore <= today

export const toRoutineRuleDraft = (
    rule?: RoutineRuleInput & { tags?: Tag[] },
): RoutineRuleDraft => ({
    title: rule?.title ?? '',
    everyDay:
        !rule || allRoutineWeekdays.every((day) => rule.weekdays.includes(day)),
    weekdays: rule ? [...rule.weekdays] : [],
    timed: Boolean(rule?.start),
    startTime: rule?.start?.time.slice(0, 5) ?? '',
    startDay: rule?.start?.dayOffset ?? 0,
    includeEnd: Boolean(rule?.end),
    endTime: rule?.end?.time.slice(0, 5) ?? '',
    endDay: rule?.end?.dayOffset ?? 0,
    autoStart: rule?.autoStart ?? false,
    tagIds: rule?.tags?.map(({ id }) => id) ?? [],
})

export const validateRoutineRule = (
    draft: RoutineRuleDraft,
): { rule: RoutineRuleInput } | { error: RoutineRuleFieldError } => {
    const title = draft.title.trim()
    if (!title || title.length > 200) {
        return {
            error: {
                field: 'title',
                message: '제목을 1~200자로 입력해 주세요.',
            },
        }
    }
    const weekdays = draft.everyDay
        ? [...allRoutineWeekdays]
        : allRoutineWeekdays.filter((day) => draft.weekdays.includes(day))
    if (!weekdays.length) {
        return {
            error: {
                field: 'weekdays',
                message: '반복할 요일을 하나 이상 선택해 주세요.',
            },
        }
    }
    if (!draft.timed) {
        return {
            rule: {
                title,
                weekdays,
                start: null,
                end: null,
                autoStart: false,
                tagIds: draft.tagIds,
            },
        }
    }
    if (!isRoutineClockTime(draft.startTime)) {
        return {
            error: {
                field: 'startTime',
                message: '시작 시각을 입력해 주세요.',
            },
        }
    }
    const start = { time: draft.startTime, dayOffset: draft.startDay }
    let end = null
    if (draft.includeEnd) {
        if (!isRoutineClockTime(draft.endTime)) {
            return {
                error: {
                    field: 'endTime',
                    message: '종료 시각을 입력해 주세요.',
                },
            }
        }
        end = { time: draft.endTime, dayOffset: draft.endDay }
        if (!isRoutineTimeLater(end, start)) {
            return {
                error: {
                    field: 'endTime',
                    message: invalidRoutineEndMessage,
                },
            }
        }
    }
    return {
        rule: {
            title,
            weekdays,
            start,
            end,
            autoStart: draft.autoStart,
            tagIds: draft.tagIds,
        },
    }
}

export const formatRoutineWeekdays = (weekdays: RoutineWeekday[]) =>
    allRoutineWeekdays.every((day) => weekdays.includes(day))
        ? '매일'
        : allRoutineWeekdays
              .filter((day) => weekdays.includes(day))
              .map((day) => routineWeekdays[day])
              .join(' · ')

const formatRoutineTime = ({ time, dayOffset }: RoutineTime) =>
    `${dayOffset ? '다음 날 ' : ''}${time.slice(0, 5)}`

export const formatRoutineRange = ({ start, end }: RoutineRuleInput) => {
    if (!start) return '시간 미정'
    return end
        ? `${formatRoutineTime(start)}–${formatRoutineTime(end)}`
        : formatRoutineTime(start)
}
