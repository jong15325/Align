import { useNavigate } from 'react-router'
import Button from '@/components/ui/Button'
import type { Task } from '@/services/TaskService'

export type TodayTaskCompletion = (
    task: Pick<Task, 'id' | 'title' | 'version'>,
    completed: boolean,
) => Promise<void>

const TodayTaskActions = ({
    task,
    pending,
    headingId,
    onCompletion,
}: {
    task: Task
    pending: boolean
    headingId: string
    onCompletion: TodayTaskCompletion
}) => {
    const navigate = useNavigate()
    const action = task.completedAt ? '되돌리기' : '완료'
    const detail = task.startsAt ? '상세' : '시간 정하기'

    return (
        <div
            className="mt-2 flex flex-wrap gap-2"
            role="group"
            aria-label={task.title + ' 조작'}
            aria-busy={pending}
        >
            <Button
                type="button"
                size="sm"
                aria-label={task.title + ' ' + action}
                aria-disabled={pending}
                onClick={(event) => {
                    if (pending) return
                    const button = event.currentTarget
                    const hadFocus = document.activeElement === button
                    void onCompletion(task, !task.completedAt).then(() => {
                        if (hadFocus)
                            requestAnimationFrame(() => {
                                if (
                                    !button.isConnected &&
                                    document.activeElement === document.body
                                ) {
                                    document
                                        .getElementById(headingId)
                                        ?.focus({ preventScroll: true })
                                }
                            })
                    })
                }}
            >
                {action}
            </Button>
            <Button
                type="button"
                size="sm"
                aria-label={task.title + ' ' + detail}
                onClick={() =>
                    void navigate('/tasks?edit=' + encodeURIComponent(task.id))
                }
            >
                {detail}
            </Button>
        </div>
    )
}

export default TodayTaskActions
