import { useCallback, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import useSWR, { useSWRConfig } from 'swr'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Checkbox from '@/components/ui/Checkbox'
import Input from '@/components/ui/Input'
import Skeleton from '@/components/ui/Skeleton'
import Tag from '@/components/ui/Tag'
import {
    createTask,
    getTasks,
    isTaskRelatedKey,
    taskKey,
    updateTaskCompletion,
} from '@/services/TaskService'
import type { Task } from '@/services/TaskService'
import {
    scheduleErrorMessage,
    scheduleErrorStatus,
} from '../schedule/scheduleErrors'
import { formatPlanDate, formatScheduleTime } from '../schedule/scheduleTime'
import TagFilter from '../tags/TagFilter'
import TagList from '../tags/TagList'
import TagManagerButton from '../tags/TagManagerButton'
import TaskDetailDialog from './TaskDetailDialog'

const pageHeading = 'tasks-heading'
const undatedHeading = 'tasks-undated'
const datedHeading = 'tasks-dated'
const quickErrorId = 'task-quick-error'
const detailId = (taskId: string) => 'task-open-' + taskId
const placementLabel = (task: Task) => {
    const parent =
        task.links.find(
            ({ planDate, status }) =>
                planDate === task.displayPlanDate && status === 'SCHEDULED',
        ) ??
        task.links.find(({ planDate }) => planDate === task.displayPlanDate) ??
        task.links[0]
    if (parent) {
        const time = parent.startsAt
            ? formatScheduleTime(parent.startsAt, parent.planDate) + ' '
            : ''
        const additional =
            task.links.length > 1 ? ' 외 ' + (task.links.length - 1) + '건' : ''
        return time + parent.title + '에 연결' + additional
    }
    if (!task.planDate) return ''
    return task.startsAt
        ? formatScheduleTime(task.startsAt, task.planDate)
        : '시간 미정'
}
const focusRing =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

type TaskRowsProps = {
    tasks: Task[]
    pending: ReadonlySet<string>
    onCompletion: (task: Task, completed: boolean, trigger: HTMLElement) => void
    onDetail: (task: Task) => void
}

const TaskRows = ({
    tasks,
    pending,
    onCompletion,
    onDetail,
}: TaskRowsProps) => (
    <ul className="divide-y divide-gray-200 dark:divide-gray-700">
        {tasks.map((task) => {
            const completed = Boolean(task.completedAt)
            const busy = pending.has(task.id)
            const placement = placementLabel(task)

            return (
                <li
                    key={task.id}
                    aria-busy={busy}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2 sm:flex-nowrap"
                >
                    <div className="min-w-0 grow basis-36">
                        <Checkbox
                            checked={completed}
                            readOnly={busy}
                            checkboxClass={'text-primary ' + focusRing}
                            className="min-h-11 max-w-full gap-2"
                            onChange={(_, event) => {
                                onCompletion(
                                    task,
                                    !completed,
                                    event.currentTarget,
                                )
                            }}
                        >
                            <span className="font-semibold [overflow-wrap:anywhere]">
                                {task.title}
                            </span>
                        </Checkbox>
                        {(placement || task.tags.length > 0) && (
                            <div className="ml-7 flex min-w-0 flex-wrap gap-1">
                                {placement && (
                                    <Tag className="max-w-full !whitespace-normal">
                                        <span className="min-w-0 [overflow-wrap:anywhere]">
                                            {placement}
                                        </span>
                                    </Tag>
                                )}
                                <TagList tags={task.tags} />
                            </div>
                        )}
                    </div>
                    <div className="ml-auto flex shrink-0 gap-1">
                        {completed && (
                            <Button
                                type="button"
                                size="sm"
                                className={focusRing}
                                aria-label={task.title + ' 되돌리기'}
                                aria-disabled={busy}
                                loading={busy}
                                onClick={(event) =>
                                    onCompletion(
                                        task,
                                        false,
                                        event.currentTarget,
                                    )
                                }
                            >
                                되돌리기
                            </Button>
                        )}
                        <Button
                            id={detailId(task.id)}
                            type="button"
                            size="sm"
                            className={focusRing}
                            aria-label={task.title + ' 상세'}
                            aria-haspopup="dialog"
                            disabled={busy}
                            onClick={() => onDetail(task)}
                        >
                            상세
                        </Button>
                    </div>
                </li>
            )
        })}
    </ul>
)

const TaskSection = ({
    id,
    title,
    children,
}: {
    id: string
    title: string
    children: ReactNode
}) => (
    <section aria-labelledby={id}>
        <Card
            header={{
                className: '!px-4 sm:!px-6',
                content: (
                    <h2
                        id={id}
                        tabIndex={-1}
                        className="text-base font-semibold"
                    >
                        {title}
                    </h2>
                ),
            }}
            bodyClass="!px-4 sm:!px-6"
        >
            {children}
        </Card>
    </section>
)

const Tasks = () => {
    const [params, setParams] = useSearchParams()
    const completed = params.get('completed') === 'true'
    const editId = params.get('edit')
    const tagId = params.get('tag') || null
    const {
        data,
        error,
        mutate: refreshList,
    } = useSWR(taskKey(completed, tagId), getTasks)
    const { mutate } = useSWRConfig()
    const [title, setTitle] = useState('')
    const [adding, setAdding] = useState(false)
    const [quickError, setQuickError] = useState('')
    const [completionError, setCompletionError] = useState('')
    const [notice, setNotice] = useState('')
    const [detail, setDetail] = useState<string>()
    const pending = useRef(new Set<string>())
    const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set())
    const addingRef = useRef(false)
    const quickInput = useRef<HTMLInputElement>(null)
    const composing = useRef(false)
    const dialogHeading = useRef(pageHeading)
    const openTaskId = detail ?? editId
    const undated = (data ?? []).filter((task) => !task.displayPlanDate)
    const dated = new Map<string, Task[]>()
    for (const task of data ?? []) {
        const date = task.displayPlanDate
        if (!date) continue
        const group = dated.get(date)
        if (group) group.push(task)
        else dated.set(date, [task])
    }
    const orderedDates = [...dated.entries()].sort(([first], [second]) =>
        first.localeCompare(second),
    )

    const refreshRelated = useCallback(() => mutate(isTaskRelatedKey), [mutate])

    const applySavedTask = async (saved: Task) => {
        await Promise.all(
            Array.from(new Set([null, tagId])).flatMap((filter) =>
                [false, true].map((done) =>
                    mutate<Task[]>(
                        taskKey(done, filter),
                        (current) => {
                            if (!current) return current
                            const matches =
                                Boolean(saved.completedAt) === done &&
                                (!filter ||
                                    saved.tags.some(({ id }) => id === filter))
                            if (!matches)
                                return current.filter(
                                    ({ id }) => id !== saved.id,
                                )
                            return current.some(({ id }) => id === saved.id)
                                ? current.map((task) =>
                                      task.id === saved.id ? saved : task,
                                  )
                                : [...current, saved]
                        },
                        { revalidate: false },
                    ),
                ),
            ),
        )
        void refreshRelated()
    }

    const add = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (addingRef.current || composing.current) return
        const newTitle = title.trim()
        if (!newTitle || newTitle.length > 200) {
            setQuickError('제목을 1~200자로 입력해 주세요.')
            quickInput.current?.focus()
            return
        }
        addingRef.current = true
        setAdding(true)
        setQuickError('')
        setNotice('')
        try {
            const saved = await createTask({ title: newTitle })
            await applySavedTask(saved)
            if (completed) {
                setParams(
                    (current) => {
                        const next = new URLSearchParams(current)
                        next.delete('completed')
                        return next
                    },
                    { replace: true },
                )
            }
            setTitle('')
            setNotice(
                saved.title +
                    ' 추가' +
                    (tagId
                        ? ' · 모든 태그에서 새 할 일을 확인할 수 있습니다.'
                        : ''),
            )
        } catch (failure) {
            setQuickError(
                scheduleErrorMessage(failure, '할 일을 추가하지 못했습니다.'),
            )
        } finally {
            addingRef.current = false
            setAdding(false)
            quickInput.current?.focus()
        }
    }

    const moveFocusIfRemoved = (trigger: HTMLElement, fallbackId: string) => {
        requestAnimationFrame(() => {
            if (
                !trigger.isConnected &&
                document.activeElement === document.body
            ) {
                document.getElementById(fallbackId)?.focus()
            }
        })
    }

    const changeCompletion = async (
        task: Task,
        done: boolean,
        trigger: HTMLElement,
    ) => {
        if (pending.current.has(task.id)) return
        pending.current.add(task.id)
        setPendingIds(new Set(pending.current))
        setCompletionError('')
        setNotice('')
        const hadFocus = document.activeElement === trigger

        try {
            const saved = await updateTaskCompletion(task, done)
            await applySavedTask(saved)
            setNotice(saved.title + (done ? ' 완료' : ' 완료 되돌리기'))
        } catch (failure) {
            const status = scheduleErrorStatus(failure)
            if (status === 409 || status === 404) {
                await refreshRelated()
            }
            setCompletionError(
                status === 409
                    ? '할 일이 먼저 변경되었습니다. 최신 목록을 확인한 뒤 다시 시도해 주세요.'
                    : scheduleErrorMessage(
                          failure,
                          '할 일의 완료 상태를 저장하지 못했습니다.',
                      ),
            )
        } finally {
            pending.current.delete(task.id)
            setPendingIds(new Set(pending.current))
            if (hadFocus)
                moveFocusIfRemoved(
                    trigger,
                    task.displayPlanDate ? datedHeading : undatedHeading,
                )
        }
    }

    const closeDetail = () => {
        if (detail) {
            setDetail(undefined)
        } else {
            setParams(
                (current) => {
                    const next = new URLSearchParams(current)
                    next.delete('edit')
                    return next
                },
                { replace: true },
            )
        }
    }

    const rowActions = {
        pending: pendingIds,
        onCompletion: (task: Task, done: boolean, trigger: HTMLElement) => {
            void changeCompletion(task, done, trigger)
        },
        onDetail: (task: Task) => {
            dialogHeading.current = task.displayPlanDate
                ? datedHeading
                : undatedHeading
            setDetail(task.id)
        },
    }

    const toggleCompleted = () => {
        setCompletionError('')
        setParams((current) => {
            const next = new URLSearchParams(current)
            if (completed) next.delete('completed')
            else next.set('completed', 'true')
            return next
        })
    }

    const changeTag = (nextTag: string | null) => {
        if (nextTag === tagId) return
        setCompletionError('')
        setParams((current) => {
            const next = new URLSearchParams(current)
            if (nextTag) next.set('tag', nextTag)
            else next.delete('tag')
            return next
        })
    }

    return (
        <div
            lang="ko"
            className="flex w-full max-w-3xl min-w-0 flex-col gap-4 pb-6"
        >
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <h1
                    id={pageHeading}
                    tabIndex={-1}
                    className="text-2xl font-bold sm:text-3xl"
                >
                    할 일
                </h1>
                <TagManagerButton />
            </div>
            <Card bodyClass="!px-4 sm:!px-6 flex flex-col gap-3">
                <form
                    noValidate
                    aria-busy={adding}
                    onSubmit={(event) => void add(event)}
                >
                    <div className="flex min-w-0 items-center gap-2">
                        <Input
                            ref={quickInput}
                            required
                            value={title}
                            className="min-w-0"
                            aria-label="새 할 일 제목"
                            aria-invalid={Boolean(quickError) || undefined}
                            aria-describedby={
                                quickError ? quickErrorId : undefined
                            }
                            placeholder="할 일 제목"
                            invalid={Boolean(quickError)}
                            readOnly={adding}
                            maxLength={200}
                            onCompositionStart={() => {
                                composing.current = true
                            }}
                            onCompositionEnd={() => {
                                composing.current = false
                            }}
                            onKeyDown={(event) => {
                                if (
                                    event.key === 'Enter' &&
                                    (event.nativeEvent.isComposing ||
                                        composing.current)
                                ) {
                                    event.preventDefault()
                                }
                            }}
                            onChange={(event) => {
                                setTitle(event.currentTarget.value)
                                setQuickError('')
                            }}
                        />
                        <Button
                            type="submit"
                            variant="solid"
                            className={'shrink-0 ' + focusRing}
                            loading={adding}
                            aria-disabled={adding}
                        >
                            추가
                        </Button>
                    </div>
                    {quickError && (
                        <p
                            id={quickErrorId}
                            role="alert"
                            className="mt-2 text-error"
                        >
                            {quickError}
                        </p>
                    )}
                </form>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <TagFilter value={tagId} onChange={changeTag} />
                    <Button
                        type="button"
                        active={completed}
                        aria-pressed={completed}
                        disabled={adding}
                        className={'ml-auto ' + focusRing}
                        onClick={toggleCompleted}
                    >
                        완료 보기
                    </Button>
                </div>
            </Card>

            <span
                className={
                    notice
                        ? 'text-sm font-semibold [overflow-wrap:anywhere]'
                        : 'sr-only'
                }
                role="status"
            >
                {notice}
            </span>
            {completionError && (
                <div role="alert">
                    <Alert type="danger" duration={0}>
                        {completionError}
                    </Alert>
                </div>
            )}
            {error && (
                <div role="alert">
                    <Alert type="danger" duration={0}>
                        <p>
                            {scheduleErrorMessage(
                                error,
                                '할 일 목록을 불러오지 못했습니다.',
                            )}
                        </p>
                        <Button
                            type="button"
                            size="sm"
                            className="mt-2"
                            onClick={() => void refreshList()}
                        >
                            다시 불러오기
                        </Button>
                    </Alert>
                </div>
            )}
            {!data && !error && (
                <div role="status">
                    <span className="sr-only">
                        할 일 목록을 불러오는 중입니다.
                    </span>
                    <Skeleton className="block" height={64} width="100%" />
                </div>
            )}
            {data && (
                <>
                    <TaskSection id={undatedHeading} title="날짜 미정">
                        {undated.length ? (
                            <TaskRows tasks={undated} {...rowActions} />
                        ) : (
                            <p>
                                {completed
                                    ? '완료한 할 일이 없어요.'
                                    : '날짜 미정 할 일이 없어요.'}
                            </p>
                        )}
                    </TaskSection>
                    <TaskSection id={datedHeading} title="날짜 지정">
                        {orderedDates.length ? (
                            <div className="flex flex-col gap-5">
                                {orderedDates.map(([date, tasks]) => (
                                    <section
                                        key={date}
                                        aria-labelledby={'task-date-' + date}
                                    >
                                        <h3
                                            id={'task-date-' + date}
                                            className="text-base font-semibold"
                                        >
                                            <time dateTime={date}>
                                                {formatPlanDate(date)}
                                            </time>
                                        </h3>
                                        <TaskRows
                                            tasks={tasks}
                                            {...rowActions}
                                        />
                                    </section>
                                ))}
                            </div>
                        ) : (
                            <p>
                                {completed
                                    ? '완료한 할 일이 없어요.'
                                    : '날짜를 지정한 할 일이 없어요.'}
                            </p>
                        )}
                    </TaskSection>
                </>
            )}
            {openTaskId && (
                <TaskDetailDialog
                    key={openTaskId}
                    id={openTaskId}
                    onSaved={async (saved) => {
                        await applySavedTask(saved)
                        setNotice(saved.title + ' 저장')
                    }}
                    onDeleted={async (deleted) => {
                        await mutate<Task[]>(
                            taskKey(completed, tagId),
                            (current) =>
                                current?.filter(({ id }) => id !== deleted.id),
                            { revalidate: false },
                        )
                        void refreshRelated()
                        setNotice(deleted.title + ' 삭제')
                    }}
                    onRefresh={refreshRelated}
                    onClose={closeDetail}
                    onAfterClose={() => {
                        const heading = detail
                            ? dialogHeading.current
                            : pageHeading
                        requestAnimationFrame(() => {
                            const trigger = detail
                                ? document.getElementById(detailId(openTaskId))
                                : null
                            const destination =
                                trigger ??
                                document.getElementById(heading) ??
                                document.getElementById(pageHeading)
                            destination?.focus()
                        })
                    }}
                />
            )}
        </div>
    )
}

export default Tasks
