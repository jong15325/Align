import {
    maxScheduleDate,
    scheduleTime,
    shiftDate,
} from '../schedule/scheduleTime'

type DayOffset = 0 | 1
export type TaskTimeField = 'startTime' | 'endTime'
export type TaskTimeDraft = {
    startTime: string
    startDay: DayOffset
    endTime: string
    endDay: DayOffset
    includeEnd: boolean
}

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export const taskTimeDraft = (
    planDate: string,
    startsAt: string | null,
    endsAt: string | null = null,
): TaskTimeDraft => {
    const startDay = startsAt && startsAt.slice(0, 10) > planDate ? 1 : 0
    return {
        startTime: startsAt ? scheduleTime(startsAt) : '',
        startDay,
        endTime: endsAt ? scheduleTime(endsAt) : '',
        endDay: endsAt ? (endsAt.slice(0, 10) > planDate ? 1 : 0) : startDay,
        includeEnd: Boolean(endsAt),
    }
}

// Both forms validate the plan date before resolving the local timestamps.
export const resolveTaskTime = (
    planDate: string,
    { startDay, startTime, endDay, endTime, includeEnd }: TaskTimeDraft,
):
    | { startsAt: string; endsAt: string | null }
    | { field: TaskTimeField; message: string } => {
    if (!timePattern.test(startTime)) {
        return { field: 'startTime', message: '시작 시각을 입력해 주세요.' }
    }
    if (includeEnd && !timePattern.test(endTime)) {
        return { field: 'endTime', message: '종료 시각을 입력해 주세요.' }
    }
    if (planDate === maxScheduleDate && (startDay || (includeEnd && endDay))) {
        return {
            field: startDay ? 'startTime' : 'endTime',
            message: '이 계획 날짜는 당일 시각만 지정할 수 있습니다.',
        }
    }
    const startsAt = `${shiftDate(planDate, startDay)}T${startTime}`
    const endsAt = includeEnd
        ? `${shiftDate(planDate, endDay)}T${endTime}`
        : null
    if (endsAt && endsAt <= startsAt) {
        return {
            field: 'endTime',
            message: '종료 시각은 시작 시각보다 늦어야 합니다.',
        }
    }
    return { startsAt, endsAt }
}
