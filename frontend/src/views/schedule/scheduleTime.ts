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
const timetableStart = 6 * 60
const timetableEnd = minutesPerDay + timetableStart
export const timetableWindows = [
    {
        start: timetableStart,
        end: timetableEnd,
        label: '06:00–다음 날 06:00',
        hideLabel: true,
    },
    {
        start: timetableEnd,
        end: 2 * minutesPerDay,
        label: '다음 날 06:00 이후',
    },
    { start: 0, end: timetableStart, label: '당일 06:00 이전' },
]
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

export type TimelineRow =
    | { planDate: string; startsAt: string; endsAt: string }
    | { entry: TimedDayItem; overlaps: TimedDayItem[] }

const localTimeAtMinute = (planDate: string, minute: number) =>
    new Date(calendarTime(`${planDate}T00:00`) + minute * millisPerMinute)
        .toISOString()
        .slice(0, 16)

// Only an explicit end can open a gap, even when items overlap.
export const timelineRows = (schedule: TimedDayItem[]) => {
    const spans = schedule
        .map((entry) => scheduleTimeSpan(entry))
        .sort((left, right) => left.start - right.start)
    let lastEnd = 0
    let confirmedEnd: string | null = null
    return spans.map((span) => {
        const { entry, start, end } = span
        const gapStart: string | null = lastEnd < start ? confirmedEnd : null
        const gapStartMinute = lastEnd
        if (end > lastEnd) {
            confirmedEnd = entry.endsAt ?? null
            lastEnd = end
        } else if (end === lastEnd && entry.endsAt) {
            confirmedEnd = entry.endsAt
        }
        return { ...span, gapStart, gapStartMinute }
    })
}

export const timelineSections = (schedule: TimedDayItem[]) => {
    const spans = timelineRows(schedule)

    return timetableWindows
        .map(({ start, end, label, hideLabel }) => {
            const rows: TimelineRow[] = []
            for (const span of spans) {
                const { entry, gapStart, gapStartMinute } = span
                const { planDate } = entry
                const from = Math.max(start, gapStartMinute)
                const to = Math.min(end, span.start)
                if (gapStart && from < to) {
                    rows.push({
                        planDate,
                        startsAt:
                            from === gapStartMinute
                                ? gapStart
                                : localTimeAtMinute(planDate, from),
                        endsAt:
                            to === span.start
                                ? entry.startsAt
                                : localTimeAtMinute(planDate, to),
                    })
                }
                if (start <= span.start && span.start < end) {
                    const overlaps = spans
                        .filter(
                            (other) =>
                                other.entry !== entry &&
                                other.start < span.end &&
                                span.start < other.end,
                        )
                        .map((other) => other.entry)
                    rows.push({ entry, overlaps })
                }
            }
            return { label, hideLabel, rows }
        })
        .filter((section) => section.rows.length > 0)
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
