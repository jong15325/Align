import { dayItemKey } from '@/services/ScheduleService'
import type { ScheduleStatus, TimedDayItem } from '@/services/ScheduleService'
import {
    minutesPerDay,
    scheduleStatusLabels,
    scheduleTimeSpan,
} from './schedule/scheduleTime'

type DialEntry = ReturnType<typeof scheduleTimeSpan>

const statusColors = {
    IN_PROGRESS: 'var(--timetable-progress)',
    COMPLETED: 'var(--timetable-completed)',
    SCHEDULED: 'var(--timetable-pending)',
    SKIPPED: 'var(--timetable-skipped)',
}
const statusOrder = Object.keys(statusColors) as (keyof typeof statusColors)[]
const dialStatus = (entry: TimedDayItem): ScheduleStatus =>
    entry.kind === 'TASK'
        ? entry.completedAt
            ? 'COMPLETED'
            : 'SCHEDULED'
        : entry.status

const hours = Array.from({ length: 24 }, (_, hour) => hour)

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
    entries,
    label,
}: {
    entries: DialEntry[]
    label: string
}) => {
    const rings = placeOnRings(entries)
    const ringStep = Math.min(6.4, 18 / Math.max(1, rings.length))
    const width = ringStep * 0.78
    const outerRadius = 34.5
    const pointSize = `${Math.min(4.5, ringStep * 0.84)}%`
    const statuses = new Set(entries.map(({ entry }) => dialStatus(entry)))

    return (
        <figure aria-label={`${label} 24시간 원형 시간표`} className="min-w-0">
            <div
                aria-hidden="true"
                className="relative mx-auto aspect-square w-full max-w-90 tabular-nums"
            >
                <div
                    className="absolute bg-gray-200 dark:bg-gray-700"
                    style={ringStyle(outerRadius, width)}
                />
                {hours.map((hour) => (
                    <span
                        key={hour}
                        className={`absolute w-px rounded-full ${hour % 3 === 0 ? 'h-[2.5%] bg-gray-500 dark:bg-gray-400' : 'h-[1.5%] bg-gray-300 dark:bg-gray-600'}`}
                        style={{
                            ...dialPosition(hour / 24, 39.25),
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
                            style={dialPosition(hour / 24, 45)}
                        >
                            {String(hour).padStart(2, '0')}
                        </span>
                    ))}
                <div className="absolute inset-[29%] grid place-items-center text-center text-sm font-bold text-gray-700 dark:text-gray-200 sm:text-lg">
                    {label}
                </div>
                {rings.flatMap((ring, index) => {
                    const radius = outerRadius - index * ringStep

                    return ring.map(({ entry, start, end }) => {
                        const fill = statusColors[dialStatus(entry)]

                        if (entry.kind === 'TASK' || !entry.endsAt) {
                            return (
                                <span
                                    key={dayItemKey(entry)}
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
                                key={dayItemKey(entry)}
                                className="absolute"
                                style={{
                                    ...ringStyle(radius, width),
                                    backgroundImage: `conic-gradient(transparent 0turn ${start / minutesPerDay}turn, ${fill} ${start / minutesPerDay}turn ${end / minutesPerDay}turn, transparent ${end / minutesPerDay}turn 1turn)`,
                                }}
                            />
                        )
                    })
                })}
            </div>
            <figcaption className="mt-1 grid justify-items-center gap-1.5 text-center text-xs text-gray-600 dark:text-gray-300 sm:text-sm">
                <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1">
                    {statusOrder
                        .filter((status) => statuses.has(status))
                        .map((status) => (
                            <li
                                key={status}
                                className="inline-flex items-center gap-1.5"
                            >
                                <span
                                    aria-hidden="true"
                                    className="size-2 rounded-full"
                                    style={{
                                        backgroundColor: statusColors[status],
                                    }}
                                />
                                {scheduleStatusLabels[status]}
                            </li>
                        ))}
                </ul>
                {rings.length > 1 && <p>안쪽 띠는 겹친 일정입니다.</p>}
            </figcaption>
        </figure>
    )
}

const CircularTimetable = ({ schedule }: { schedule: TimedDayItem[] }) => {
    const spans = schedule.map((entry) => scheduleTimeSpan(entry))
    const days = [0, minutesPerDay].map((offset) =>
        spans
            .filter(
                ({ start, end }) =>
                    start < offset + minutesPerDay && end > offset,
            )
            .map(({ entry, start, end }) => ({
                entry,
                start: Math.max(0, start - offset),
                end: Math.min(minutesPerDay, end - offset),
            })),
    )

    return (
        <div
            className="mb-5 grid gap-3 rounded-xl border border-gray-200 bg-gray-50 px-2 py-3 sm:grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] sm:px-4 dark:border-gray-700 dark:bg-gray-900/50
                [--timetable-progress:var(--primary-deep)] [--timetable-completed:var(--color-emerald-700)] [--timetable-pending:var(--gray-700)] [--timetable-skipped:var(--gray-500)]
                dark:[--timetable-progress:var(--primary-mild)] dark:[--timetable-completed:var(--color-emerald-300)] dark:[--timetable-pending:var(--gray-200)] dark:[--timetable-skipped:var(--gray-400)]"
        >
            {days[0].length > 0 && (
                <ScheduleDial entries={days[0]} label="당일" />
            )}
            {days[1].length > 0 && (
                <ScheduleDial entries={days[1]} label="다음 날" />
            )}
        </div>
    )
}

export default CircularTimetable
