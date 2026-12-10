import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import { dayItemKey } from '@/services/ScheduleService'
import type { ScheduleStatus, TimedDayItem } from '@/services/ScheduleService'
import type { ScheduleShareItem } from '@/services/ScheduleShareService'
import { scheduleStatusBadge } from './schedule/scheduleStatusTone'
import {
    minutesPerDay,
    scheduleStatusLabels,
    scheduleTimeSpan,
    timetableWindows,
} from './schedule/scheduleTime'

type DialEntry = {
    key: string
    point: boolean
    status?: ScheduleStatus
    start: number
    end: number
}

const statusColors = {
    IN_PROGRESS: 'var(--timetable-progress)',
    COMPLETED: 'var(--timetable-completed)',
    SCHEDULED: 'var(--timetable-pending)',
    SKIPPED: 'var(--timetable-skipped)',
}
const statusOrder = Object.keys(statusColors) as ScheduleStatus[]
const dialStatus = (entry: TimedDayItem): ScheduleStatus =>
    entry.kind === 'TASK'
        ? entry.completedAt
            ? 'COMPLETED'
            : 'SCHEDULED'
        : entry.status

const hours = Array.from({ length: 24 }, (_, hour) => hour)
const timeTrackRadius = 36.75
const millisPerMinute = 60_000
const seoulClock = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
})

const readSeoulClock = (serverNow: string) => {
    const { year, month, day, hour, minute } = Object.fromEntries(
        seoulClock
            .formatToParts(new Date(serverNow))
            .map(({ type, value }) => [type, value]),
    )
    return {
        dayStart: Date.parse(`${year}-${month}-${day}T00:00:00Z`),
        minute: Number(hour) * 60 + Number(minute),
        time: hour + ':' + minute,
    }
}

const dialPosition = (turn: number, radius: number) => {
    const angle = turn * 2 * Math.PI

    return {
        left: `${50 + Math.sin(angle) * radius}%`,
        top: `${50 - Math.cos(angle) * radius}%`,
    }
}

const ringStyle = (radius: number, width: number) => {
    const outerRadius = radius + width / 2
    const innerStop = ((radius - width / 2) / outerRadius) * 100

    return {
        inset: `${50 - outerRadius}%`,
        maskImage: `radial-gradient(circle closest-side, transparent ${innerStop - 0.4}%, black ${innerStop}% 99.6%, transparent 100%)`,
    }
}

const placeOnRings = (entries: DialEntry[]) => {
    const rings: DialEntry[][] = []

    for (const dialEntry of entries) {
        const { start, end } = dialEntry
        const availableRing = rings.find((ring) =>
            ring.every((other) => end <= other.start || other.end <= start),
        )

        if (availableRing) availableRing.push(dialEntry)
        else rings.push([dialEntry])
    }

    return rings
}

const ScheduleDial = ({
    rings,
    label,
    hideLabel,
    start,
    end,
    clock,
    clockMinute,
    clockLabel,
}: {
    rings: DialEntry[][]
    label: string
    hideLabel?: boolean
    start: number
    end: number
    clock: ReturnType<typeof readSeoulClock>
    clockMinute: number
    clockLabel: string
}) => {
    const ringStep = Math.min(6.4, 18 / Math.max(1, rings.length))
    const width = ringStep * 0.78
    const outerRadius = 32
    const pointSize = `${Math.min(4.5, ringStep * 0.84)}%`
    const showCurrentTime = clockMinute >= start && clockMinute < end
    const duration = end - start
    const elapsedTurn =
        Math.min(duration, Math.max(0, clockMinute - start)) / minutesPerDay
    const endTurn = duration / minutesPerDay
    const startHour = start / 60

    return (
        <figure aria-label={`${label} 24시간 원형 시간표`} className="min-w-0">
            <div
                aria-hidden="true"
                className="pointer-events-none relative mx-auto aspect-square w-full max-w-90 tabular-nums"
            >
                <div
                    className="absolute"
                    style={{
                        ...ringStyle(timeTrackRadius, 2.25),
                        backgroundImage: `conic-gradient(var(--timetable-elapsed) 0turn ${elapsedTurn}turn, var(--timetable-upcoming) ${elapsedTurn}turn ${endTurn}turn, transparent ${endTurn}turn 1turn)`,
                    }}
                />
                <div
                    className="absolute bg-gray-200 dark:bg-gray-700"
                    style={ringStyle(outerRadius, width)}
                />
                {hours.map((hour) => (
                    <span
                        key={hour}
                        className={`absolute w-px rounded-full ${hour % 3 === 0 ? 'h-[2.5%] bg-gray-500 dark:bg-gray-400' : 'h-[1.5%] bg-gray-300 dark:bg-gray-600'}`}
                        style={{
                            ...dialPosition(hour / 24, 40.25),
                            transform: `translate(-50%, -50%) rotate(${hour * 15}deg)`,
                        }}
                    />
                ))}
                {hours
                    .filter((hour) => hour % 3 === 0)
                    .map((hour) => (
                        <span
                            key={hour}
                            className="absolute -translate-1/2 text-xs font-semibold text-gray-700 dark:text-gray-200 sm:text-sm"
                            style={dialPosition(hour / 24, 46)}
                        >
                            {String((hour + startHour) % 24).padStart(2, '0')}
                        </span>
                    ))}
                <div className="absolute inset-[34%] flex flex-col items-center justify-center gap-0.5 text-center text-sm font-bold text-gray-700 dark:text-gray-200 sm:text-base">
                    {!hideLabel && label}
                    {showCurrentTime && (
                        <span className="whitespace-nowrap text-base text-sky-800 sm:text-xl dark:text-sky-200">
                            {clock.time}
                        </span>
                    )}
                </div>
                {rings.flatMap((ring, index) => {
                    const radius = outerRadius - index * ringStep

                    return ring.map(({ key, point, status, start, end }) => {
                        const fill = statusColors[status ?? 'SCHEDULED']

                        if (point) {
                            return (
                                <span
                                    key={key}
                                    className="absolute -translate-1/2 rounded-full"
                                    style={{
                                        ...dialPosition(
                                            start / minutesPerDay,
                                            radius,
                                        ),
                                        width: pointSize,
                                        height: pointSize,
                                        backgroundColor: fill,
                                    }}
                                />
                            )
                        }

                        return (
                            <span
                                key={key}
                                className="absolute"
                                style={{
                                    ...ringStyle(radius, width),
                                    backgroundImage: `conic-gradient(transparent 0turn ${start / minutesPerDay}turn, ${fill} ${start / minutesPerDay}turn ${end / minutesPerDay}turn, transparent ${end / minutesPerDay}turn 1turn)`,
                                }}
                            />
                        )
                    })
                })}
                {showCurrentTime && (
                    <span
                        className="absolute size-[4.25%] -translate-1/2 rounded-full border-2 border-gray-50 bg-sky-700 dark:border-gray-900 dark:bg-sky-300"
                        style={dialPosition(elapsedTurn, timeTrackRadius)}
                    />
                )}
            </div>
            {showCurrentTime && (
                <figcaption className="sr-only">
                    {clockLabel} {clock.time}
                </figcaption>
            )}
        </figure>
    )
}

const CircularTimetable = ({
    schedule,
    sharedItems,
    planDate,
    serverNow,
}: (
    | {
          schedule: TimedDayItem[]
          sharedItems?: never
      }
    | {
          schedule?: never
          sharedItems: ScheduleShareItem[]
      }
) & {
    planDate: string
    serverNow: string
}) => {
    const clock = readSeoulClock(serverNow)
    const dayStart = Date.parse(`${planDate}T00:00:00Z`)
    const clockMinute =
        (clock.dayStart - dayStart) / millisPerMinute + clock.minute
    const spans: DialEntry[] = sharedItems
        ? sharedItems.map((item, index) => {
              const { start, end } = scheduleTimeSpan({ ...item, planDate })
              return { key: String(index), point: !item.endsAt, start, end }
          })
        : schedule.map((item) => {
              const { start, end } = scheduleTimeSpan(item)
              return {
                  key: dayItemKey(item),
                  point: !item.endsAt,
                  status: dialStatus(item),
                  start,
                  end,
              }
          })
    const clockLabel = sharedItems ? '기준 시각' : '현재 시각'
    const windows = sharedItems
        ? [
              { start: 0, end: minutesPerDay, label: '당일' },
              {
                  start: minutesPerDay,
                  end: 2 * minutesPerDay,
                  label: '다음 날',
              },
          ]
        : timetableWindows
    const dials = windows.map((window) => {
        const entries = spans
            .filter(({ start, end, point }) =>
                point
                    ? window.start <= start && start < window.end
                    : start < window.end && window.start < end,
            )
            .map(({ start, end, ...entry }) => ({
                ...entry,
                start: Math.max(0, start - window.start),
                end: Math.min(window.end, end) - window.start,
            }))
        return { ...window, rings: placeOnRings(entries) }
    })
    const statuses = new Set(spans.map(({ status }) => status).filter(Boolean))

    return (
        <div
            className="mb-5 grid touch-pan-y touch-pinch-zoom gap-3 rounded-xl border border-gray-200 bg-gray-50 px-2 py-3 sm:grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] sm:px-4 dark:border-gray-700 dark:bg-gray-900/50
                [--timetable-elapsed:var(--color-sky-700)] [--timetable-upcoming:var(--gray-300)]
                [--timetable-progress:var(--color-emerald-500)] [--timetable-completed:var(--color-emerald-800)] [--timetable-pending:var(--color-sky-700)] [--timetable-skipped:var(--gray-600)]
                dark:[--timetable-elapsed:var(--color-sky-300)] dark:[--timetable-upcoming:var(--gray-700)]
                dark:[--timetable-progress:var(--color-emerald-200)] dark:[--timetable-completed:var(--color-emerald-500)] dark:[--timetable-pending:var(--color-sky-400)] dark:[--timetable-skipped:var(--gray-400)]"
        >
            {dials
                .filter(({ rings }, index) => index === 0 || rings.length > 0)
                .map((dial) => (
                    <ScheduleDial
                        key={dial.label}
                        {...dial}
                        clock={clock}
                        clockMinute={clockMinute}
                        clockLabel={clockLabel}
                    />
                ))}
            <div className="col-span-full grid justify-items-center gap-2 text-center text-sm text-gray-700 dark:text-gray-300">
                <ul
                    className="flex flex-wrap justify-center gap-2"
                    aria-label="바깥 시간 띠"
                >
                    <li>
                        <PlannerBadge tone="info">
                            <span
                                aria-hidden="true"
                                className="size-2 rounded-sm bg-(--timetable-elapsed)"
                            />
                            지난 시간
                        </PlannerBadge>
                    </li>
                    <li>
                        <PlannerBadge>
                            <span
                                aria-hidden="true"
                                className="size-2 rounded-sm border border-gray-400 bg-(--timetable-upcoming)"
                            />
                            남은 시간
                        </PlannerBadge>
                    </li>
                </ul>
                {statuses.size > 0 && (
                    <ul
                        className="flex flex-wrap justify-center gap-2"
                        aria-label="일정 상태"
                    >
                        {statusOrder
                            .filter((status) => statuses.has(status))
                            .map((status) => (
                                <li key={status}>
                                    <PlannerBadge
                                        {...scheduleStatusBadge[status]}
                                    >
                                        {scheduleStatusLabels[status]}
                                    </PlannerBadge>
                                </li>
                            ))}
                    </ul>
                )}
                {dials.some(({ rings }) => rings.length > 1) && (
                    <p>안쪽 일정 띠는 겹친 일정입니다.</p>
                )}
            </div>
        </div>
    )
}

export default CircularTimetable
