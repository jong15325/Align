import { Link } from 'react-router'
import Checkbox from '@/components/ui/Checkbox'
import { dayItemKey } from '@/services/ScheduleService'
import type { LinkedTask } from '@/services/ScheduleService'
import TagList from '@/views/tags/TagList'
import type { TodayTaskCompletion } from './TodayTaskActions'

const LinkedTasksPanel = ({
    tasks,
    pendingIds,
    onCompletion,
}: {
    tasks: LinkedTask[]
    pendingIds: ReadonlySet<string>
    onCompletion: TodayTaskCompletion
}) => {
    if (!tasks.length) return null
    const completed = tasks.filter((task) => task.completedAt).length

    return (
        <details className="mt-2 min-w-0 rounded-xl border border-gray-200 p-2 dark:border-gray-600">
            <summary className="cursor-pointer rounded-md px-1 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary">
                할 일 {completed}/{tasks.length} 완료
            </summary>
            <ul className="divide-y divide-gray-200 dark:divide-gray-600">
                {tasks.map((task) => (
                    <li
                        key={task.id}
                        className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 px-1 py-2"
                    >
                        <div className="min-w-0">
                            <Checkbox
                                className="m-0 min-h-10 min-w-0"
                                checked={Boolean(task.completedAt)}
                                disabled={pendingIds.has(
                                    dayItemKey({ kind: 'TASK', id: task.id }),
                                )}
                                onChange={(checked) =>
                                    void onCompletion(task, checked)
                                }
                            >
                                <span className="min-w-0 [overflow-wrap:anywhere]">
                                    {task.title}
                                </span>
                            </Checkbox>
                            <TagList tags={task.tags} />
                        </div>
                        <Link
                            className="inline-flex min-h-10 items-center rounded-md px-2 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
                            to={'/tasks?edit=' + encodeURIComponent(task.id)}
                            aria-label={task.title + ' 상세'}
                        >
                            상세
                        </Link>
                    </li>
                ))}
            </ul>
        </details>
    )
}

export default LinkedTasksPanel
