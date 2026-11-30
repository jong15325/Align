import { useEffect, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import {
    HiChevronLeft,
    HiChevronRight,
    HiOutlineCalendar,
} from 'react-icons/hi'
import useSWR from 'swr'
import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Alert from '@/components/ui/Alert'
import Card from '@/components/ui/Card'
import Skeleton from '@/components/ui/Skeleton'
import { getWeek, weekKey } from '@/services/WeekService'
import type { WeekDay } from '@/services/WeekService'
import { scheduleErrorMessage } from './schedule/scheduleErrors'
import {
    formatScheduleRange,
    formatScheduleTime,
    isScheduleDate,
    shiftDate,
} from './schedule/scheduleTime'
import useSeoulDate from './schedule/useSeoulDate'

const weekdays = [
    '월요일',
    '화요일',
    '수요일',
    '목요일',
    '금요일',
    '토요일',
    '일요일',
]
const dateLabel = (date: string) =>
    Number(date.slice(5, 7)) + '월 ' + Number(date.slice(8, 10)) + '일'
const dayLinkId = (date: string) => 'week-day-' + date

const firstDayOfWeek = (date: string) =>
    shiftDate(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7))

const supportedWeek = (start: string) =>
    isScheduleDate(start) && isScheduleDate(shiftDate(start, 6))

const weekRange = (start: string, end: string) => {
    if (start.slice(0, 4) !== end.slice(0, 4)) {
        return (
            start.slice(0, 4) +
            '년 ' +
            dateLabel(start) +
            ' – ' +
            end.slice(0, 4) +
            '년 ' +
            dateLabel(end)
        )
    }
    return (
        dateLabel(start) +
        ' – ' +
        (start.slice(5, 7) === end.slice(5, 7)
            ? Number(end.slice(8, 10)) + '일'
            : dateLabel(end))
    )
}

const WeekDayCard = ({
    day,
    weekday,
    today,
    startDate,
}: {
    day: WeekDay
    weekday: string
    today: string
    startDate: string
}) => {
    const { planDate, timelineCount, untimedCount, items, additionalCount } =
        day
    const countsId = dayLinkId(planDate) + '-counts'
    const agendaId = dayLinkId(planDate) + '-agenda'
    const isToday = planDate === today

    return (
        <li className="min-w-0">
            <Link
                id={dayLinkId(planDate)}
                to={'/home/' + planDate}
                state={{ fromWeek: startDate, sourceDate: planDate }}
                className="group block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                aria-label={dateLabel(planDate) + ' ' + weekday + ' 열기'}
                aria-describedby={countsId + ' ' + agendaId}
                aria-current={isToday ? 'date' : undefined}
            >
                <Card
                    className={
                        'h-full transition-colors group-hover:border-blue-400 dark:group-hover:border-blue-500 ' +
                        (isToday ? 'border-blue-300 dark:border-blue-700' : '')
                    }
                    bodyClass="flex min-w-0 flex-col gap-3 p-4 xl:p-3"
                >
                    <div>
                        <div className="flex min-h-6 flex-wrap items-center justify-between gap-1 text-sm">
                            <span className="font-medium">{weekday}</span>
                            {isToday && (
                                <PlannerBadge tone="info">오늘</PlannerBadge>
                            )}
                        </div>
                        <h2 className="mt-1 text-lg tabular-nums">
                            <time dateTime={planDate}>
                                {dateLabel(planDate)}
                            </time>
                        </h2>
                    </div>
                    <div
                        id={countsId}
                        className="flex flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums xl:flex-col"
                    >
                        <span>
                            일정 <strong>{timelineCount}건</strong>
                        </span>
                        <span>
                            시간 미정 <strong>{untimedCount}건</strong>
                        </span>
                    </div>
                    <div
                        id={agendaId}
                        className="border-t border-gray-200 pt-3 dark:border-gray-700"
                    >
                        {items.length ? (
                            <ul className="flex flex-col gap-2 text-sm">
                                {items.map((item) => (
                                    <li
                                        key={item.kind + ':' + item.id}
                                        className="flex min-w-0 flex-wrap gap-x-2 xl:flex-col"
                                    >
                                        <time
                                            className="tabular-nums"
                                            dateTime={item.startsAt}
                                        >
                                            {item.kind === 'TASK'
                                                ? formatScheduleRange(item)
                                                : formatScheduleTime(
                                                      item.startsAt,
                                                      planDate,
                                                  )}
                                        </time>
                                        <span className="min-w-0 font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-100">
                                            {item.title}
                                        </span>
                                    </li>
                                ))}
                                {additionalCount > 0 && (
                                    <li>외 {additionalCount}건</li>
                                )}
                            </ul>
                        ) : (
                            <p className="text-sm">
                                {untimedCount > 0
                                    ? '시간표가 비어 있어요.'
                                    : '등록된 일정이 없어요.'}
                            </p>
                        )}
                    </div>
                </Card>
            </Link>
        </li>
    )
}

const Weekly = () => {
    const [query, setQuery] = useSearchParams()
    const location = useLocation()
    const requested = query.get('week')
    const today = useSeoulDate()
    const current = firstDayOfWeek(today)
    const parsed =
        requested && isScheduleDate(requested)
            ? firstDayOfWeek(requested)
            : current
    const startDate = supportedWeek(parsed) ? parsed : current
    const previous = shiftDate(startDate, -7)
    const next = shiftDate(startDate, 7)
    const { data, error, isValidating, mutate } = useSWR(
        weekKey(startDate),
        getWeek,
    )
    const restored = useRef<string | null>(null)
    const focusDate = (location.state as { focusDate?: string } | null)
        ?.focusDate

    useEffect(() => {
        if (requested !== null && requested !== startDate) {
            setQuery({ week: startDate }, { replace: true })
        }
    }, [requested, setQuery, startDate])

    useEffect(() => {
        if (!data || !focusDate || restored.current === location.key) return
        const link = document.getElementById(dayLinkId(focusDate))
        if (link) {
            link.focus()
            restored.current = location.key
        }
    }, [data, focusDate, location.key])

    return (
        <section
            aria-labelledby="weekly-heading"
            className="flex min-w-0 flex-col gap-4 pb-6"
            lang="ko"
        >
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <h1 id="weekly-heading" className="text-2xl font-bold">
                        주간
                    </h1>
                    <p
                        className="mt-1 font-medium tabular-nums"
                        aria-live="polite"
                    >
                        {weekRange(startDate, shiftDate(startDate, 6))}
                    </p>
                </div>
                <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="주 이동"
                >
                    <div className="flex gap-1.5">
                        <PlannerButton
                            type="button"
                            tone="info"
                            aria-label="이전 주"
                            icon={<HiChevronLeft aria-hidden="true" />}
                            disabled={!supportedWeek(previous)}
                            aria-disabled={!supportedWeek(previous)}
                            onClick={() => setQuery({ week: previous })}
                        />
                        <PlannerButton
                            type="button"
                            tone="info"
                            aria-label="다음 주"
                            icon={<HiChevronRight aria-hidden="true" />}
                            disabled={!supportedWeek(next)}
                            aria-disabled={!supportedWeek(next)}
                            onClick={() => setQuery({ week: next })}
                        />
                    </div>
                    <PlannerButton
                        type="button"
                        tone="info"
                        icon={<HiOutlineCalendar aria-hidden="true" />}
                        onClick={() => setQuery({ week: current })}
                    >
                        이번 주
                    </PlannerButton>
                </div>
            </header>
            {error && (
                <div role="alert">
                    <Alert type="danger" duration={0}>
                        <p>
                            {scheduleErrorMessage(
                                error,
                                '주간 일정을 불러오지 못했습니다.',
                            )}
                        </p>
                        <PlannerButton
                            type="button"
                            size="sm"
                            className="mt-2"
                            loading={isValidating}
                            onClick={() => void mutate()}
                        >
                            다시 시도
                        </PlannerButton>
                    </Alert>
                </div>
            )}
            {!data && !error && (
                <div role="status">
                    <span className="sr-only">
                        주간 일정을 불러오는 중입니다.
                    </span>
                    <Skeleton height={132} width="100%" />
                </div>
            )}
            {data && (
                <>
                    {data.days.every(
                        (day) =>
                            day.timelineCount === 0 && day.untimedCount === 0,
                    ) && <p>이 주에 일정이 없어요.</p>}
                    <ol
                        className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7"
                        aria-label="날짜별 주간 요약"
                    >
                        {data.days.map((day, index) => (
                            <WeekDayCard
                                key={day.planDate}
                                day={day}
                                weekday={weekdays[index]}
                                today={today}
                                startDate={data.startDate}
                            />
                        ))}
                    </ol>
                </>
            )}
        </section>
    )
}

export default Weekly
