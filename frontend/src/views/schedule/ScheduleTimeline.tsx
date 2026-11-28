import Tag from '@/components/ui/Tag'
import Timeline from '@/components/ui/Timeline'
import { dayItemKey } from '@/services/ScheduleService'
import type { TimedDayItem } from '@/services/ScheduleService'
import TagList from '@/views/tags/TagList'
import LinkedTasksPanel from './LinkedTasksPanel'
import ScheduleActions from './ScheduleActions'
import type { ScheduleActionHandlers } from './ScheduleActions'
import TodayTaskActions from './TodayTaskActions'
import type { TodayTaskCompletion } from './TodayTaskActions'
import {
    formatPlanDate,
    formatPlanMinute,
    formatScheduleRange,
    scheduleStatusLabels,
    scheduleTimeSpan,
} from './scheduleTime'

const statusStyles = {
    IN_PROGRESS:
        'border-primary-subtle bg-primary-subtle text-gray-900 dark:text-gray-50',
    COMPLETED:
        'border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
    SCHEDULED: '',
    SKIPPED: '',
}

const ScheduleTimeline = ({
    schedule,
    pendingIds,
    headingId,
    onStatusChange,
    onOpen,
    onTaskCompletion,
}: ScheduleActionHandlers & {
    schedule: TimedDayItem[]
    pendingIds: ReadonlySet<string>
    headingId: string
    onTaskCompletion: TodayTaskCompletion
}) => {
    const rows = schedule.map((entry) => scheduleTimeSpan(entry))
    let lastEnd = 0
    let hasLastEnd = false

    return (
        <Timeline className="[&_.timeline-item-content]:min-w-0">
            {rows.flatMap(({ entry, start, end }) => {
                const key = dayItemKey(entry)
                const overlaps = rows.filter(
                    (other) =>
                        other.entry !== entry &&
                        other.start < end &&
                        start < other.end,
                )
                const gap =
                    hasLastEnd && lastEnd < start
                        ? `${formatPlanMinute(lastEnd, entry.planDate)}–${formatPlanMinute(start, entry.planDate)}`
                        : undefined
                if (end >= lastEnd) {
                    hasLastEnd =
                        (entry.kind !== 'TASK' && !!entry.endsAt) ||
                        (hasLastEnd && end === lastEnd)
                    lastEnd = end
                }

                const row = (
                    <Timeline.Item
                        key={key}
                        media={
                            entry.kind !== 'TASK' &&
                            entry.status === 'IN_PROGRESS' ? (
                                <span className="block size-4 rounded-full bg-primary" />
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
                                <Tag
                                    className={
                                        entry.completedAt
                                            ? statusStyles.COMPLETED
                                            : ''
                                    }
                                >
                                    {entry.completedAt ? '완료' : '미완료'}
                                </Tag>
                            ) : (
                                <Tag className={statusStyles[entry.status]}>
                                    {scheduleStatusLabels[entry.status]}
                                </Tag>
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
                                <Tag className="border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
                                    겹침
                                </Tag>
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

                return gap
                    ? [
                          <Timeline.Item key={`gap-${key}`}>
                              <p className="text-sm tabular-nums">
                                  {gap} 비어 있음
                              </p>
                          </Timeline.Item>,
                          row,
                      ]
                    : [row]
            })}
        </Timeline>
    )
}

export default ScheduleTimeline
