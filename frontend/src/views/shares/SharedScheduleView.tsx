import { useState } from 'react'
import { HiOutlineChartPie, HiOutlineListBullet } from 'react-icons/hi2'
import Card from '@/components/ui/Card'
import Segment from '@/components/ui/Segment'
import type { ScheduleShareItem } from '@/services/ScheduleShareService'
import CircularTimetable from '../CircularTimetable'
import {
    formatScheduleRange,
    minutesPerDay,
    scheduleTimeSpan,
} from '../schedule/scheduleTime'

const viewChoices = [
    { view: 'list', label: '목록', Icon: HiOutlineListBullet },
    { view: 'round', label: '원형', Icon: HiOutlineChartPie },
] as const

type ShareView = (typeof viewChoices)[number]['view']

function formatDuration(minutes: number) {
    const hours = Math.floor(minutes / 60)
    const remainder = minutes % 60
    if (!hours) return `${remainder}분`
    return remainder ? `${hours}시간 ${remainder}분` : `${hours}시간`
}

function DayStrip({ spans }: { spans: { start: number; end: number }[] }) {
    const offsets = spans.some(({ end }) => end > minutesPerDay)
        ? [0, minutesPerDay]
        : [0]
    return (
        <div
            aria-hidden="true"
            className="mt-4 mb-2 space-y-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 pt-3.5 pb-2 dark:border-gray-700 dark:bg-gray-900/50"
        >
            {offsets.map((offset) => (
                <div key={offset}>
                    {offsets.length > 1 && (
                        <p className="mb-1 text-xs">
                            {offset ? '다음 날' : '당일'}
                        </p>
                    )}
                    <div className="relative h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                        {spans.map(({ start, end }, index) => {
                            const from = Math.max(start - offset, 0)
                            const to = Math.min(end - offset, minutesPerDay)
                            if (from >= to) return null
                            return (
                                <span
                                    key={index}
                                    className="absolute h-full min-w-px rounded-sm bg-sky-700 dark:bg-sky-400"
                                    style={{
                                        left: `${(from / minutesPerDay) * 100}%`,
                                        width: `${((to - from) / minutesPerDay) * 100}%`,
                                    }}
                                />
                            )
                        })}
                    </div>
                    <div className="mt-1 flex justify-between text-xs tabular-nums">
                        {['00', '06', '12', '18', '24'].map((hour) => (
                            <span key={hour}>{hour}</span>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    )
}

export default function SharedScheduleView({
    planDate,
    serverNow,
    items,
    heading = '하루 시간표',
}: {
    planDate: string
    serverNow: string
    items: ScheduleShareItem[]
    heading?: string
}) {
    const [view, setView] = useState<ShareView>('list')
    const spans = items.map((item) => scheduleTimeSpan({ ...item, planDate }))
    const totalMinutes = Math.round(
        spans.reduce(
            (total, { start, end, entry }) =>
                total + (entry.endsAt ? end - start : 0),
            0,
        ),
    )
    return (
        <Card className="min-w-0 rounded-2xl" bodyClass="p-4! sm:p-6!">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{heading}</h2>
                <div role="group" aria-label="공유 시간표 보기">
                    <Segment
                        size="sm"
                        value={view}
                        className="gap-0.5 p-1"
                        onChange={(value) => {
                            if (value === 'list' || value === 'round')
                                setView(value)
                        }}
                    >
                        {viewChoices.map(({ view: choice, label, Icon }) => (
                            <Segment.Item
                                key={choice}
                                type="button"
                                value={choice}
                                aria-pressed={view === choice}
                                className="flex items-center gap-1 whitespace-nowrap px-2! focus-visible:outline-2 focus-visible:outline-primary"
                            >
                                <Icon aria-hidden="true" className="size-4" />
                                {label}
                            </Segment.Item>
                        ))}
                    </Segment>
                </div>
            </div>
            <p className="mt-1 text-sm">
                일정 {items.length}개 <span aria-hidden="true">·</span> 총{' '}
                {formatDuration(totalMinutes)}
            </p>
            {view === 'round' ? (
                <div className="mx-auto mt-4 max-w-90">
                    <CircularTimetable
                        sharedItems={items}
                        planDate={planDate}
                        serverNow={serverNow}
                    />
                </div>
            ) : (
                !!items.length && <DayStrip spans={spans} />
            )}
            {items.length ? (
                <ol
                    aria-label="시간순 일정"
                    className="divide-y divide-gray-200 dark:divide-gray-700"
                >
                    {items.map((item, index) => (
                        <li
                            key={index}
                            className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 py-3"
                        >
                            <span className="font-semibold tabular-nums">
                                {formatScheduleRange({ ...item, planDate })}
                            </span>
                            <span className="min-w-0 flex-1 basis-24 [overflow-wrap:anywhere]">
                                {item.title ?? '일정 있음'}
                            </span>
                        </li>
                    ))}
                </ol>
            ) : (
                <p className="mt-4 text-sm">공유할 시간 일정이 없습니다.</p>
            )}
        </Card>
    )
}
