import { useCallback, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import useSWR, { useSWRConfig } from 'swr'
import { HiOutlinePencilSquare, HiOutlineXMark } from 'react-icons/hi2'
import PageAddButton from '@/components/shared/planner/PageAddButton'
import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import Alert from '@/components/ui/Alert'
import Card from '@/components/ui/Card'
import Checkbox from '@/components/ui/Checkbox'
import Input from '@/components/ui/Input'
import Segment from '@/components/ui/Segment'
import Skeleton from '@/components/ui/Skeleton'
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
import {
    formatPlanDate,
    formatScheduleRange,
    formatScheduleTime,
} from '../schedule/scheduleTime'
import TagFilter from '../tags/TagFilter'
import TagList from '../tags/TagList'
import TagManagerButton from '../tags/TagManagerButton'
import TaskDetailDialog from './TaskDetailDialog'

const pageHeading = 'tasks-heading'
const listHeading = 'tasks-list-heading'
const undatedHeading = 'tasks-undated'
const datedHeading = 'tasks-dated'
const quickFormId = 'task-quick-form'
const quickErrorId = 'task-quick-error'
const quickTriggerId = 'task-quick-add'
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
    return formatScheduleRange(task)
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
                    className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 py-1.5 sm:items-center sm:gap-x-4"
                >
                    <div className="min-w-0">
                        <Checkbox
                            checked={completed}
                            readOnly={busy}
                            checkboxClass={
                                (completed
                                    ? 'text-emerald-700 dark:text-emerald-500 '
                                    : 'text-primary ') + focusRing
                            }
                            className="min-h-10 max-w-full gap-2"
                            onChange={(_, event) => {
                                onCompletion(
                                    task,
                                    !completed,
                                    event.currentTarget,
                                )
                            }}
                        >
                            <span className="font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-100">
                                {task.title}
                            </span>
                        </Checkbox>
                        {(placement || task.tags.length > 0) && (
                            <div className="mb-1 ml-7 flex min-w-0 flex-wrap gap-1">
                                {placement && (
                                    <PlannerBadge
                                        tone={
                                            task.links.length || task.startsAt
                                                ? 'info'
                                                : 'neutral'
                                        }
                                        className="max-w-full whitespace-normal"
                                    >
                                        <span className="min-w-0 [overflow-wrap:anywhere]">
                                            {placement}
                                        </span>
                                    </PlannerBadge>
                                )}
                                <TagList tags={task.tags} />
                            </div>
                        )}
                    </div>
                    <div className="flex shrink-0 gap-1 sm:gap-2">
                        {completed && (
                            <PlannerButton
                                type="button"
                                size="sm"
                                tone="warning"
                                className="whitespace-nowrap !px-2.5 sm:!px-3"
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
                            </PlannerButton>
                        )}
                        <PlannerButton
                            id={detailId(task.id)}
                            type="button"
                            size="sm"
                            className="min-w-11 whitespace-nowrap !px-2.5 sm:!px-3"
                            aria-label={task.title + ' 상세'}
                            aria-haspopup="dialog"
                            disabled={busy}
                            onClick={() => onDetail(task)}
                        >
                            상세
                        </PlannerButton>
                    </div>
                </li>
            )
        })}
    </ul>
)

const TaskSection = ({
    id,
    title,
    count,
    children,
}: {
    id: string
    title: string
    count: number
    children: ReactNode
}) => (
    <section aria-labelledby={id}>
        <Card
            header={{
                className: '!px-3 !py-2.5 sm:!px-4',
                content: (
                    <h3
                        id={id}
                        tabIndex={-1}
                        className="text-base font-semibold"
                    >
                        {title}
                    </h3>
                ),
                extra: <PlannerBadge>{count}건</PlannerBadge>,
            }}
            bodyClass="!px-3 !py-1 sm:!px-4"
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
    const [quickOpen, setQuickOpen] = useState(false)
    const [quickError, setQuickError] = useState('')
    const [completionError, setCompletionError] = useState('')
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
            setQuickOpen(false)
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
                const destination =
                    document.getElementById(fallbackId) ??
                    document.getElementById(listHeading)
                destination?.focus()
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
        const hadFocus = document.activeElement === trigger

        try {
            const saved = await updateTaskCompletion(task, done)
            await applySavedTask(saved)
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

    const changeCompletionFilter = (nextCompleted: boolean) => {
        if (nextCompleted === completed) return
        setCompletionError('')
        setParams((current) => {
            const next = new URLSearchParams(current)
            if (nextCompleted) next.set('completed', 'true')
            else next.delete('completed')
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

    const closeQuickAdd = () => {
        if (addingRef.current) return
        composing.current = false
        setTitle('')
        setQuickError('')
        setQuickOpen(false)
    }

    const quickSubmit = (
        <PlannerButton
            type="submit"
            form={quickFormId}
            variant="solid"
            tone="accent"
            className="shrink-0"
            loading={adding}
            aria-disabled={adding}
        >
            추가
        </PlannerButton>
    )

    const quickForm = (
        <form
            noValidate
            id={quickFormId}
            aria-busy={adding}
            onSubmit={(event) => void add(event)}
        >
            <div
                className={
                    quickOpen
                        ? 'planner-stack'
                        : 'flex min-w-0 items-center gap-2'
                }
            >
                <Input
                    ref={quickInput}
                    required
                    value={title}
                    className={quickOpen ? 'w-full' : 'min-w-0 flex-1'}
                    aria-label="새 할 일 제목"
                    aria-invalid={Boolean(quickError) || undefined}
                    aria-describedby={quickError ? quickErrorId : undefined}
                    placeholder="새 할 일 제목"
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
                            (event.nativeEvent.isComposing || composing.current)
                        ) {
                            event.preventDefault()
                        }
                    }}
                    onChange={(event) => {
                        setTitle(event.currentTarget.value)
                        setQuickError('')
                    }}
                />
                {quickOpen ? (
                    <PlannerDialogActions>
                        <PlannerButton
                            type="button"
                            disabled={adding}
                            onClick={closeQuickAdd}
                        >
                            취소
                        </PlannerButton>
                        {quickSubmit}
                    </PlannerDialogActions>
                ) : (
                    quickSubmit
                )}
            </div>
            {quickError && (
                <p id={quickErrorId} role="alert" className="mt-2 text-error">
                    {quickError}
                </p>
            )}
        </form>
    )

    return (
        <div
            lang="ko"
            className="planner-page-add-space flex w-full min-w-0 flex-col gap-4 pb-6"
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
                <PageAddButton
                    id={quickTriggerId}
                    label="할 일 추가"
                    onClick={() => setQuickOpen(true)}
                />
            </div>
            {quickOpen ? (
                <PlannerDialog
                    isOpen
                    aria={{ labelledby: 'task-quick-heading', modal: true }}
                    closable={false}
                    closeTimeoutMS={0}
                    shouldCloseOnOverlayClick={false}
                    shouldReturnFocusAfterClose={false}
                    onAfterOpen={() => quickInput.current?.focus()}
                    onRequestClose={closeQuickAdd}
                    onAfterClose={() => {
                        requestAnimationFrame(() => {
                            const trigger =
                                document.getElementById(quickTriggerId)
                            const destination = trigger?.getClientRects().length
                                ? trigger
                                : quickInput.current
                            destination?.focus({ preventScroll: true })
                        })
                    }}
                >
                    <div className="planner-dialog-title flex items-center gap-2 [&_h2]:text-xl">
                        <span className="planner-marker">
                            <HiOutlinePencilSquare aria-hidden="true" />
                        </span>
                        <h2 id="task-quick-heading" className="min-w-0 flex-1">
                            할 일 추가
                        </h2>
                        <PlannerButton
                            type="button"
                            variant="plain"
                            size="sm"
                            className="size-11 shrink-0"
                            aria-label="팝업 닫기"
                            icon={<HiOutlineXMark aria-hidden="true" />}
                            disabled={adding}
                            onClick={closeQuickAdd}
                        />
                    </div>
                    {quickForm}
                </PlannerDialog>
            ) : (
                <Card className="hidden lg:block" bodyClass="!p-3 sm:!p-4">
                    {quickForm}
                </Card>
            )}

            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <h2
                    id={listHeading}
                    tabIndex={-1}
                    className="text-lg font-semibold sm:self-center"
                >
                    할 일 목록
                </h2>
                <div
                    role="group"
                    aria-label="할 일 필터"
                    className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2 sm:w-auto sm:grid-cols-[auto_13rem]"
                >
                    <Segment
                        size="sm"
                        value={completed ? 'complete' : 'incomplete'}
                        onChange={(value) =>
                            changeCompletionFilter(value === 'complete')
                        }
                    >
                        <Segment.Item
                            type="button"
                            value="incomplete"
                            aria-pressed={!completed}
                            aria-disabled={adding}
                            disabled={adding}
                            className={
                                'whitespace-nowrap !px-2.5 sm:!px-3 ' +
                                focusRing +
                                (!completed
                                    ? ' !text-teal-800 dark:!text-teal-200'
                                    : '')
                            }
                        >
                            미완료
                        </Segment.Item>
                        <Segment.Item
                            type="button"
                            value="complete"
                            aria-pressed={completed}
                            aria-disabled={adding}
                            disabled={adding}
                            className={
                                'whitespace-nowrap !px-2.5 sm:!px-3 ' +
                                focusRing +
                                (completed
                                    ? ' !text-emerald-800 dark:!text-emerald-200'
                                    : '')
                            }
                        >
                            완료
                        </Segment.Item>
                    </Segment>
                    <TagFilter
                        className="min-w-0"
                        value={tagId}
                        onChange={changeTag}
                    />
                </div>
            </div>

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
                        <PlannerButton
                            type="button"
                            size="sm"
                            className="mt-2"
                            onClick={() => void refreshList()}
                        >
                            다시 불러오기
                        </PlannerButton>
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
                    <TaskSection
                        id={undatedHeading}
                        title="날짜 미정"
                        count={undated.length}
                    >
                        {undated.length ? (
                            <TaskRows tasks={undated} {...rowActions} />
                        ) : (
                            <p className="py-3 text-sm">
                                {completed
                                    ? '완료한 할 일이 없어요.'
                                    : '날짜 미정 할 일이 없어요.'}
                            </p>
                        )}
                    </TaskSection>
                    <TaskSection
                        id={datedHeading}
                        title="날짜 지정"
                        count={data.length - undated.length}
                    >
                        {orderedDates.length ? (
                            <div className="divide-y divide-gray-200 dark:divide-gray-700">
                                {orderedDates.map(([date, tasks]) => (
                                    <section
                                        key={date}
                                        aria-labelledby={'task-date-' + date}
                                        className="py-2"
                                    >
                                        <h4
                                            id={'task-date-' + date}
                                            className="py-1 text-sm font-semibold"
                                        >
                                            <time dateTime={date}>
                                                {formatPlanDate(date)}
                                            </time>
                                        </h4>
                                        <TaskRows
                                            tasks={tasks}
                                            {...rowActions}
                                        />
                                    </section>
                                ))}
                            </div>
                        ) : (
                            <p className="py-3 text-sm">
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
                    onSaved={applySavedTask}
                    onDeleted={async (deleted) => {
                        await mutate<Task[]>(
                            taskKey(completed, tagId),
                            (current) =>
                                current?.filter(({ id }) => id !== deleted.id),
                            { revalidate: false },
                        )
                        void refreshRelated()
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
