import { useState } from 'react'
import {
    HiOutlineCalendarDays,
    HiOutlineChevronDown,
    HiOutlinePlus,
} from 'react-icons/hi2'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Card from '@/components/ui/Card'
import { dayItemKey } from '@/services/ScheduleService'
import {
    formatPlanDate,
    formatScheduleRange,
    timelineRows,
} from '../schedule/scheduleTime'
import useDaySchedules from '../schedule/useDaySchedules'

const TaskSchedulePreview = ({
    planDate,
    taskId,
    disabled,
    onSelect,
}: {
    planDate: string
    taskId: string
    disabled: boolean
    onSelect: (startsAt: string) => void
}) => {
    const [expanded, setExpanded] = useState(false)
    const { data, error, mutate } = useDaySchedules(planDate)
    const schedule = data?.timeline.filter(
        (item) => item.kind !== 'TASK' || item.id !== taskId,
    )
    const previewId = 'task-schedule-preview'

    return (
        <aside className="min-w-0">
            <PlannerButton
                type="button"
                className="mb-2 min-h-11 w-full md:hidden"
                size="sm"
                aria-expanded={expanded}
                aria-controls={previewId}
                onClick={() => setExpanded(!expanded)}
            >
                <span className="flex items-center gap-2">
                    <HiOutlineCalendarDays aria-hidden="true" />
                    시간표 보기
                    <HiOutlineChevronDown
                        aria-hidden="true"
                        className={expanded ? 'rotate-180' : ''}
                    />
                </span>
            </PlannerButton>
            <div
                id={previewId}
                className={expanded ? 'block' : 'hidden md:block'}
            >
                <Card className="planner-side" bodyClass="!p-3 sm:!p-4">
                    <div className="planner-aside-head">
                        <span className="planner-marker">
                            <HiOutlineCalendarDays aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-sm">
                                {formatPlanDate(planDate)}
                            </h3>
                            <p className="text-xs font-normal">시간표</p>
                        </div>
                    </div>
                    {error ? (
                        <div className="mt-3 space-y-2">
                            <p role="alert">시간표를 불러오지 못했습니다.</p>
                            <PlannerButton
                                type="button"
                                size="sm"
                                onClick={() => void mutate()}
                            >
                                다시 불러오기
                            </PlannerButton>
                        </div>
                    ) : !schedule ? (
                        <p className="mt-3 text-sm" role="status">
                            시간표를 불러오는 중입니다.
                        </p>
                    ) : !schedule.length ? (
                        <p className="mt-3 text-sm">
                            이 날짜에 다른 일정이 없습니다.
                        </p>
                    ) : (
                        <ol className="mt-3 grid min-w-0 gap-2">
                            {timelineRows(schedule).map(
                                ({ entry, gapStart }) => (
                                    <li
                                        key={dayItemKey(entry)}
                                        className="grid min-w-0 gap-2"
                                    >
                                        {gapStart && (
                                            <PlannerButton
                                                type="button"
                                                size="sm"
                                                tone="accent"
                                                className="h-auto! min-h-11 w-full min-w-0 border-dashed px-2! py-2 text-start whitespace-normal"
                                                disabled={disabled}
                                                onClick={() => {
                                                    setExpanded(false)
                                                    onSelect(gapStart)
                                                }}
                                            >
                                                <span className="flex items-center gap-2">
                                                    <HiOutlinePlus
                                                        aria-hidden="true"
                                                        className="shrink-0"
                                                    />
                                                    <span className="grid gap-0.5">
                                                        <strong>
                                                            빈 시간 선택
                                                        </strong>
                                                        <span className="text-xs tabular-nums">
                                                            {formatScheduleRange(
                                                                {
                                                                    planDate,
                                                                    startsAt:
                                                                        gapStart,
                                                                    endsAt: entry.startsAt,
                                                                },
                                                            )}
                                                        </span>
                                                    </span>
                                                </span>
                                            </PlannerButton>
                                        )}
                                        <div className="min-w-0 rounded-lg border-l-4 border-teal-500 bg-gray-50 px-3 py-2 dark:bg-gray-900">
                                            <p className="text-xs tabular-nums">
                                                {formatScheduleRange(entry)}
                                            </p>
                                            <p className="font-semibold [overflow-wrap:anywhere]">
                                                {entry.title}
                                            </p>
                                        </div>
                                    </li>
                                ),
                            )}
                        </ol>
                    )}
                </Card>
            </div>
        </aside>
    )
}

export default TaskSchedulePreview
