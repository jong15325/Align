import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import Timeline from '@/components/ui/Timeline'
import { dayItemKey } from '@/services/ScheduleService'
import type { TimedDayItem } from '@/services/ScheduleService'
import TagList from '@/views/tags/TagList'
import LinkedTasksPanel from './LinkedTasksPanel'
import ScheduleActions from './ScheduleActions'
import type { ScheduleActionHandlers } from './ScheduleActions'
import ScheduleGapActions from './ScheduleGapActions'
import type { GapItemKind } from './ScheduleGapActions'
import TodayTaskActions from './TodayTaskActions'
import type { TodayTaskCompletion } from './TodayTaskActions'
import { scheduleStatusBadge } from './scheduleStatusTone'
import {
    formatPlanDate,
    formatScheduleRange,
    scheduleStatusLabels,
    scheduleTimeSpan,
} from './scheduleTime'

const ScheduleTimeline = ({
    schedule,
    pendingIds,
    headingId,
    onStatusChange,
    onOpen,
    onGapOpen,
    onTaskCompletion,
}: ScheduleActionHandlers & {
    schedule: TimedDayItem[]
    pendingIds: ReadonlySet<string>
    headingId: string
    onGapOpen: (kind: GapItemKind, startsAt: string, triggerId: string) => void
    onTaskCompletion: TodayTaskCompletion
}) => {
    const rows = schedule.map((entry) => scheduleTimeSpan(entry))
    let lastEnd = 0
    let confirmedEnd: string | null = null

    return (
        <Timeline className="[&_.timeline-item-content]:min-w-0 [&_.timeline-item-wrapper]:min-w-0">
            {rows.flatMap(({ entry, start, end }) => {
                const key = dayItemKey(entry)
                const overlaps = rows.filter(
                    (other) =>
                        other.entry !== entry &&
                        other.start < end &&
                        start < other.end,
                )
                const gapStart = lastEnd < start ? confirmedEnd : null
                if (end > lastEnd) {
                    confirmedEnd = entry.endsAt ?? null
                    lastEnd = end
                } else if (end === lastEnd && entry.endsAt) {
                    confirmedEnd = entry.endsAt
                }

                const row = (
                    <Timeline.Item
                        key={key}
                        media={
                            entry.kind !== 'TASK' &&
                            entry.status === 'IN_PROGRESS' ? (
                                <span
                                    aria-hidden="true"
                                    className="block size-4 rounded-full bg-emerald-600 dark:bg-emerald-400"
                                />
                            ) : undefined
                        }
                    >
                        <p className="text-sm font-medium tabular-nums">
                            {formatScheduleRange(entry)}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <p className="py-1 text-base font-semibold [overflow-wrap:anywhere]">
                                {entry.title}
                            </p>
                            {entry.kind === 'TASK' ? (
                                <PlannerBadge
                                    tone={
                                        entry.completedAt
                                            ? 'success'
                                            : 'neutral'
                                    }
                                >
                                    {entry.completedAt ? '완료' : '미완료'}
                                </PlannerBadge>
                            ) : (
                                <PlannerBadge
                                    {...scheduleStatusBadge[entry.status]}
                                >
                                    {scheduleStatusLabels[entry.status]}
                                </PlannerBadge>
                            )}
                        </div>
                        <TagList tags={entry.tags} />
                        {entry.kind === 'ROUTINE_OCCURRENCE' &&
                            entry.originalPlanDate !== entry.planDate && (
                                <p className="text-sm">
                                    원래 계획 날짜{' '}
                                    {formatPlanDate(entry.originalPlanDate)}
                                </p>
                            )}
                        {overlaps.length > 0 && (
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                <PlannerBadge tone="warning">겹침</PlannerBadge>
                                <span className="min-w-0 [overflow-wrap:anywhere]">
                                    {overlaps
                                        .map(({ entry: other }) => other.title)
                                        .join(', ')}
                                </span>
                            </div>
                        )}
                        {entry.kind === 'TASK' ? (
                            <TodayTaskActions
                                task={entry}
                                pending={pendingIds.has(key)}
                                headingId={headingId}
                                onCompletion={onTaskCompletion}
                            />
                        ) : (
                            <ScheduleActions
                                entry={entry}
                                pending={pendingIds.has(key)}
                                headingId={headingId}
                                onStatusChange={onStatusChange}
                                onOpen={onOpen}
                            />
                        )}
                        {entry.kind !== 'TASK' && (
                            <LinkedTasksPanel
                                tasks={entry.linkedTasks}
                                pendingIds={pendingIds}
                                onCompletion={onTaskCompletion}
                            />
                        )}
                    </Timeline.Item>
                )

                if (!gapStart) return [row]

                const range = formatScheduleRange({
                    planDate: entry.planDate,
                    startsAt: gapStart,
                    endsAt: entry.startsAt,
                })
                const label = `${range} 비어 있음`
                return [
                    <Timeline.Item
                        key={`gap-${gapStart.slice(0, 16)}-${entry.startsAt.slice(0, 16)}`}
                    >
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <p className="text-sm tabular-nums">{label}</p>
                            <ScheduleGapActions
                                label={label}
                                onOpen={(kind, triggerId) =>
                                    onGapOpen(kind, gapStart, triggerId)
                                }
                            />
                        </div>
                    </Timeline.Item>,
                    row,
                ]
            })}
        </Timeline>
    )
}

export default ScheduleTimeline
