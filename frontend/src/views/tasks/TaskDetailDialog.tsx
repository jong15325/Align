import { useEffect, useRef, useState } from 'react'
import {
    HiOutlinePencilSquare,
    HiOutlineTrash,
    HiOutlineXMark,
} from 'react-icons/hi2'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import Alert from '@/components/ui/Alert'
import Skeleton from '@/components/ui/Skeleton'
import {
    deleteTask,
    getTask,
    getTaskParent,
    setTaskPlacement,
    updateTask,
} from '@/services/TaskService'
import type { Task, TaskParent } from '@/services/TaskService'
import {
    scheduleErrorMessage,
    scheduleErrorStatus,
} from '../schedule/scheduleErrors'
import { formatPlanDate, formatScheduleRange } from '../schedule/scheduleTime'
import TagList from '../tags/TagList'
import TaskDetailFields, {
    taskDetailDeleteId,
    taskDetailHeadingId,
    taskTitleFieldId,
} from './TaskDetailFields'
import type { TaskEdits } from './TaskDetailFields'
import { describeTaskParent } from './taskParents'
import type { ParentUpdates } from './taskParents'

type Props = {
    id: string
    onSaved: (task: Task) => Promise<void>
    onDeleted: (task: Task) => Promise<void>
    onRefresh: () => void
    onClose: () => void
    onAfterClose: () => void
}

const displayPlacement = (task: Task) => {
    if (task.placementMode === 'LINKED')
        return '기존 일정 ' + task.links.length + '건에 연결'
    if (!task.planDate) return '날짜 미정'
    return formatPlanDate(task.planDate) + ' · ' + formatScheduleRange(task)
}

const refreshParent = async (
    parent: TaskParent,
    task: Task,
): Promise<TaskParent | null> => {
    const linked = task.links.find(({ id }) => parent.id === id)
    if (linked) return linked
    try {
        const current = await getTaskParent(parent)
        return current.status === 'SKIPPED' ? null : current
    } catch (failure) {
        if (scheduleErrorStatus(failure) === 404) return null
        throw failure
    }
}

const sameIds = (first: string[], second: string[]) =>
    first.length === second.length && first.every((id) => second.includes(id))

const TaskDetailDialog = ({
    id,
    onSaved,
    onDeleted,
    onRefresh,
    onClose,
    onAfterClose,
}: Props) => {
    const heading = useRef<HTMLHeadingElement>(null)
    const deleteCancel = useRef<HTMLButtonElement>(null)
    const inFlight = useRef(false)
    const attemptedParents = useRef<TaskParent[]>([])
    const [task, setTask] = useState<Task>()
    const [attempt, setAttempt] = useState(0)
    const [saving, setSaving] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [error, setError] = useState('')
    const [conflict, setConflict] = useState<'refresh' | 'review' | 'missing'>()
    const [updates, setUpdates] = useState<ParentUpdates>()
    const blocked = conflict === 'refresh' || conflict === 'missing'

    useEffect(() => {
        let active = true
        void getTask(id).then(
            (entry) => {
                if (active) setTask(entry)
            },
            (failure: unknown) => {
                if (!active) return
                if (scheduleErrorStatus(failure) === 404) {
                    setConflict('missing')
                    setError('할 일을 찾을 수 없습니다.')
                    onRefresh()
                } else {
                    setError(
                        scheduleErrorMessage(
                            failure,
                            '할 일 상세를 불러오지 못했습니다.',
                        ),
                    )
                }
            },
        )
        return () => {
            active = false
        }
    }, [id, attempt, onRefresh])

    const cancelDelete = () => {
        setDeleting(false)
        if (conflict === undefined) setError('')
        requestAnimationFrame(() =>
            document.getElementById(taskDetailDeleteId)?.focus(),
        )
    }

    const close = () => {
        if (inFlight.current) return
        if (deleting) cancelDelete()
        else onClose()
    }

    const refreshConflict = async () => {
        try {
            const current = await getTask(id)
            const parents = await Promise.all(
                attemptedParents.current.map(
                    async (parent) =>
                        [
                            parent.id,
                            {
                                attemptedVersion: parent.version,
                                current: await refreshParent(parent, current),
                            },
                        ] as const,
                ),
            )
            setTask(current)
            setUpdates(new Map(parents))
            setConflict('review')
        } catch (failure) {
            if (scheduleErrorStatus(failure) === 404) {
                setConflict('missing')
                setError('할 일을 찾을 수 없습니다.')
            } else {
                setConflict('refresh')
                setError(
                    scheduleErrorMessage(
                        failure,
                        '최신 할 일과 연결 일정을 불러오지 못했습니다.',
                    ),
                )
            }
        }
    }

    const run = async (action: () => Promise<void>) => {
        if (inFlight.current) return
        inFlight.current = true
        setSaving(true)
        setError('')
        try {
            await action()
        } finally {
            inFlight.current = false
            setSaving(false)
        }
    }

    const handleWriteError = async (failure: unknown, fallback: string) => {
        const status = scheduleErrorStatus(failure)
        if (status === 409) {
            onRefresh()
            await refreshConflict()
        } else if (status === 404) {
            setConflict('missing')
            setError('할 일을 찾을 수 없습니다.')
            onRefresh()
        } else {
            setError(scheduleErrorMessage(failure, fallback))
        }
    }

    const save = ({
        title,
        placement,
        links,
        fallbackParent,
        tagIds,
    }: TaskEdits) => {
        if (!task || blocked) return
        void run(async () => {
            attemptedParents.current = fallbackParent ? [fallbackParent] : links
            try {
                const changedPlacement =
                    placement.placementMode !== task.placementMode ||
                    placement.planDate !== task.planDate ||
                    placement.startsAt !==
                        (task.startsAt?.slice(0, 16) ?? null) ||
                    placement.endsAt !== (task.endsAt?.slice(0, 16) ?? null) ||
                    !sameIds(
                        links.map(({ id }) => id),
                        task.links.map(({ id }) => id),
                    )
                const patch = {
                    title,
                    tagIds: sameIds(
                        tagIds,
                        task.tags.map(({ id }) => id),
                    )
                        ? undefined
                        : tagIds,
                }
                const saved = changedPlacement
                    ? await setTaskPlacement(task, {
                          ...placement,
                          ...patch,
                          fallbackLink:
                              task.placementMode === 'LINKED' && fallbackParent
                                  ? {
                                        id: fallbackParent.id,
                                        version: fallbackParent.version,
                                    }
                                  : undefined,
                          links:
                              placement.placementMode === 'LINKED'
                                  ? links.map(({ id, version }) => ({
                                        id,
                                        version,
                                    }))
                                  : undefined,
                      })
                    : await updateTask(task, patch)
                await onSaved(saved)
                onClose()
            } catch (failure) {
                await handleWriteError(failure, '할 일을 저장하지 못했습니다.')
            }
        })
    }

    const remove = () => {
        if (!task || blocked) return
        void run(async () => {
            attemptedParents.current = []
            try {
                await deleteTask(task)
                await onDeleted(task)
                onClose()
            } catch (failure) {
                await handleWriteError(failure, '할 일을 삭제하지 못했습니다.')
            }
        })
    }

    const notice = (
        <>
            {conflict === 'review' && task && (
                <div role="alert">
                    <Alert type="warning" duration={0}>
                        <p className="font-semibold">
                            할 일이나 연결 일정이 먼저 변경되었습니다.
                        </p>
                        <p className="[overflow-wrap:anywhere]">
                            최신 제목 · {task.title}
                        </p>
                        <p>
                            {displayPlacement(task)} ·{' '}
                            {task.completedAt ? '완료' : '미완료'}
                        </p>
                        {!deleting && task.links.length > 0 && (
                            <ul className="list-inside list-disc [overflow-wrap:anywhere]">
                                {task.links.map((parent) => (
                                    <li key={parent.id}>
                                        {describeTaskParent(parent)}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <TagList tags={task.tags} />
                        <p className="mt-2">
                            {deleting
                                ? '최신 연결을 확인한 뒤 다시 삭제할 수 있습니다.'
                                : '최신 값과 연결 일정을 확인한 뒤 현재 입력을 다시 저장할 수 있습니다.'}
                        </p>
                    </Alert>
                </div>
            )}
            {error && (
                <div role="alert">
                    <Alert type="danger" duration={0}>
                        {error}
                    </Alert>
                </div>
            )}
            {conflict === 'refresh' && (
                <PlannerButton
                    type="button"
                    tone="warning"
                    loading={saving}
                    onClick={() => void run(refreshConflict)}
                >
                    최신 할 일 다시 불러오기
                </PlannerButton>
            )}
        </>
    )

    return (
        <PlannerDialog
            isOpen
            width={deleting ? 520 : 850}
            aria={{ labelledby: taskDetailHeadingId, modal: true }}
            closable={false}
            closeTimeoutMS={0}
            shouldCloseOnOverlayClick={false}
            shouldReturnFocusAfterClose={false}
            onRequestClose={close}
            onAfterOpen={() => {
                const destination =
                    document.getElementById(taskTitleFieldId) ?? heading.current
                destination?.focus()
            }}
            onAfterClose={onAfterClose}
        >
            <div className="planner-dialog-title flex items-center gap-2 [&_h2]:text-xl">
                <span className="planner-marker">
                    {deleting ? (
                        <HiOutlineTrash aria-hidden="true" />
                    ) : (
                        <HiOutlinePencilSquare aria-hidden="true" />
                    )}
                </span>
                <h2
                    ref={heading}
                    id={taskDetailHeadingId}
                    tabIndex={-1}
                    className="min-w-0 flex-1"
                >
                    {deleting ? '할 일 삭제' : '할 일 상세'}
                </h2>
                <PlannerButton
                    type="button"
                    variant="plain"
                    size="sm"
                    className="size-11 shrink-0"
                    aria-label="팝업 닫기"
                    icon={<HiOutlineXMark aria-hidden="true" />}
                    disabled={saving}
                    onClick={close}
                />
            </div>
            {task ? (
                <>
                    <div hidden={deleting}>
                        <TaskDetailFields
                            task={task}
                            visible={!deleting}
                            saving={saving}
                            blocked={blocked}
                            notice={deleting ? null : notice}
                            updates={updates}
                            onSave={save}
                            onClose={close}
                            onDelete={() => {
                                setError('')
                                setDeleting(true)
                                requestAnimationFrame(() =>
                                    deleteCancel.current?.focus(),
                                )
                            }}
                        />
                    </div>
                    {deleting && (
                        <div
                            className="flex min-w-0 flex-col gap-3"
                            aria-busy={saving}
                        >
                            <p className="font-semibold [overflow-wrap:anywhere]">
                                {task.title}
                            </p>
                            <p>
                                {task.links.length > 0
                                    ? '할 일을 삭제하면 연결된 일정 ' +
                                      task.links.length +
                                      '건에서 이 할 일이 사라집니다. 일정은 유지됩니다.'
                                    : '이 할 일을 삭제하시겠습니까?'}
                            </p>
                            {task.links.length > 0 && (
                                <ul className="list-inside list-disc [overflow-wrap:anywhere]">
                                    {task.links.map((parent) => (
                                        <li key={parent.id}>
                                            {describeTaskParent(parent)}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {notice}
                            <PlannerDialogActions>
                                <PlannerButton
                                    ref={deleteCancel}
                                    type="button"
                                    disabled={saving}
                                    onClick={cancelDelete}
                                >
                                    취소
                                </PlannerButton>
                                <PlannerButton
                                    type="button"
                                    variant="solid"
                                    tone="danger"
                                    loading={saving}
                                    disabled={blocked}
                                    onClick={remove}
                                >
                                    할 일 삭제
                                </PlannerButton>
                            </PlannerDialogActions>
                        </div>
                    )}
                </>
            ) : (
                <div className="flex flex-col gap-3">
                    {notice}
                    {!error && (
                        <div role="status">
                            <span className="sr-only">
                                할 일 상세를 불러오는 중입니다.
                            </span>
                            <Skeleton
                                className="block"
                                height={44}
                                width="100%"
                            />
                        </div>
                    )}
                    <PlannerDialogActions>
                        {error && conflict !== 'missing' && (
                            <PlannerButton
                                type="button"
                                onClick={() => {
                                    setError('')
                                    setAttempt((value) => value + 1)
                                    heading.current?.focus()
                                }}
                            >
                                다시 불러오기
                            </PlannerButton>
                        )}
                        <PlannerButton type="button" onClick={close}>
                            닫기
                        </PlannerButton>
                    </PlannerDialogActions>
                </div>
            )}
        </PlannerDialog>
    )
}

export default TaskDetailDialog
