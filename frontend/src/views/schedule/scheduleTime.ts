import type {
    DayItem,
    ScheduleStatus,
    TimedDayItem,
} from '@/services/ScheduleService'

export const scheduleStatusLabels: Record<ScheduleStatus, string> = {
    SCHEDULED: '예정',
    IN_PROGRESS: '진행 중',
    COMPLETED: '완료',
    SKIPPED: '건너뜀',
}

export const minutesPerDay = 24 * 60
const millisPerMinute = 60_000
const seoulOffset = 9 * 60 * millisPerMinute
export const minScheduleDate = '1000-01-01'
export const maxScheduleDate = '9999-12-31'

const seoulFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
})

const headingFormatter = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
})

const calendarTime = (localDateTime: string) =>
    new Date(`${localDateTime}Z`).getTime()

export const getSeoulDate = () => {
    const parts = Object.fromEntries(
        seoulFormatter.formatToParts().map(({ type, value }) => [type, value]),
    )
    return `${parts.year}-${parts.month}-${parts.day}`
}

export const shiftDate = (date: string, days: number) => {
    const shifted = new Date(`${date}T00:00:00Z`)
    shifted.setUTCDate(shifted.getUTCDate() + days)
    return shifted.toISOString().slice(0, 10)
}

export const millisUntilSeoulMidnight = (today: string) =>
    Math.max(
        0,
        calendarTime(`${shiftDate(today, 1)}T00:00`) - seoulOffset - Date.now(),
    )

export const isScheduleDate = (date: string) => {
    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date < minScheduleDate ||
        date > maxScheduleDate
    )
        return false
    const parsed = new Date(`${date}T00:00:00Z`)
    return (
        Number.isFinite(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date
    )
}

export const formatPlanDate = (date: string) =>
    headingFormatter.format(calendarTime(`${date}T00:00`))

export const scheduleTime = (dateTime: string) => dateTime.slice(11, 16)

export const scheduleTimeSpan = <
    Item extends Pick<TimedDayItem, 'planDate' | 'startsAt' | 'endsAt'>,
>(
    entry: Item,
    date = entry.planDate,
) => {
    const origin = calendarTime(`${date}T00:00`)
    const start = (calendarTime(entry.startsAt) - origin) / millisPerMinute
    const { endsAt } = entry
    return {
        entry,
        start,
        end: endsAt
            ? (calendarTime(endsAt) - origin) / millisPerMinute
            : start + 1,
    }
}

// Only an explicit end can open a gap, even when several items overlap.
export const timelineRows = (schedule: TimedDayItem[]) => {
    let lastEnd = 0
    let confirmedEnd: string | null = null
    return schedule.map((entry) => {
        const { start, end } = scheduleTimeSpan(entry)
        const gapStart: string | null = lastEnd < start ? confirmedEnd : null
        if (end > lastEnd) {
            confirmedEnd = entry.endsAt ?? null
            lastEnd = end
        } else if (end === lastEnd && entry.endsAt) {
            confirmedEnd = entry.endsAt
        }
        return { entry, start, end, gapStart }
    })
}

export const formatScheduleTime = (dateTime: string, planDate: string) =>
    `${dateTime.slice(0, 10) > planDate ? '다음 날 ' : ''}${scheduleTime(dateTime)}`

export const formatScheduleRange = ({
    planDate,
    startsAt,
    endsAt,
}: Pick<DayItem, 'planDate' | 'startsAt' | 'endsAt'>) => {
    if (!startsAt || !planDate) return '시간 미정'
    const start = formatScheduleTime(startsAt, planDate)
    return endsAt ? `${start}–${formatScheduleTime(endsAt, planDate)}` : start
}
