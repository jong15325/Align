import { useEffect, useRef, useState } from 'react'
import Alert from '@/components/ui/Alert'
import Button from '@/components/shared/planner/PlannerButton'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import Segment from '@/components/ui/Segment'
import Skeleton from '@/components/ui/Skeleton'
import { getSchedule } from '@/services/ScheduleService'
import type { NewSchedule, Schedule } from '@/services/ScheduleService'
import type { ScheduleAction } from './ScheduleActions'
import ScheduleFields from './ScheduleFields'
import type { DatedTaskDraft } from './ScheduleFields'
import { scheduleErrorMessage, scheduleErrorStatus } from './scheduleErrors'
import {
    formatPlanDate,
    formatScheduleRange,
    scheduleStatusLabels,
} from './scheduleTime'

export type ScheduleDialogTarget =
    | { action: 'create'; date: string }
    | { action: ScheduleAction; entry: Schedule }

type Props = {
    target: ScheduleDialogTarget
    onAdd: (draft: NewSchedule) => Promise<void>
    onAddTask: (draft: DatedTaskDraft) => Promise<void>
    onEdit: (
        entry: Schedule,
        draft: NewSchedule,
        reselectAutoStart: boolean,
    ) => Promise<void>
    onDelete: (entry: Schedule) => Promise<void>
    onMissing: () => void
    onClose: () => void
    onAfterClose: () => void
}

type TextField = 'title' | 'planDate' | 'startsAt' | 'endsAt'

const headings = {
    create: '일정 추가',
    edit: '일정 편집',
    move: '일정 날짜 이동',
    delete: '일정 삭제',
}

const fieldId = (name: TextField) => `schedule-form-${name}`
const headingId = 'schedule-form-heading'
const closeId = 'schedule-form-cancel'
const kindButtonClass =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

const ScheduleDialog = ({
    target,
    onAdd,
    onAddTask,
    onEdit,
    onDelete,
    onMissing,
    onClose,
    onAfterClose,
}: Props) => {
    const entryId = target.action === 'create' ? undefined : target.entry.id
    const [latest, setLatest] = useState<Schedule>()
    const [attempt, setAttempt] = useState(0)
    const [feedback, setFeedback] = useState('')
    const [conflict, setConflict] = useState<'retry' | 'review' | 'missing'>()
    const [saving, setSaving] = useState(false)
    const [createKind, setCreateKind] = useState<'schedule' | 'task'>(
        'schedule',
    )
    const addingTask = target.action === 'create' && createKind === 'task'
    const inFlight = useRef(false)
    const heading = useRef<HTMLHeadingElement>(null)

    useEffect(() => {
        if (!entryId) return
        let active = true
        void getSchedule(entryId).then(
            (entry) => {
                if (active) setLatest(entry)
            },
            (error: unknown) => {
                if (!active) return
                if (scheduleErrorStatus(error) === 404) {
                    setConflict('missing')
                    onMissing()
                }
                setFeedback(
                    scheduleErrorMessage(
                        error,
                        '일정 상세를 불러오지 못했습니다.',
                    ),
                )
            },
        )
        return () => {
            active = false
        }
    }, [entryId, attempt, onMissing])

    const closeIfIdle = () => {
        if (!inFlight.current) onClose()
    }

    const refreshConflict = async () => {
        if (!entryId) return
        try {
            setLatest(await getSchedule(entryId))
            setConflict('review')
        } catch (error) {
            if (scheduleErrorStatus(error) === 404) {
                setConflict('missing')
                onMissing()
            } else {
                setConflict('retry')
            }
            setFeedback(
                scheduleErrorMessage(error, '최신 일정을 불러오지 못했습니다.'),
            )
        }
    }

    const run = async (action: () => Promise<void>, closeAfter = true) => {
        if (inFlight.current) return
        inFlight.current = true
        setSaving(true)
        setFeedback('')
        try {
            await action()
            if (closeAfter) onClose()
        } catch (error) {
            const code = scheduleErrorStatus(error)
            if (entryId && code === 409) {
                await refreshConflict()
            } else if (entryId && code === 404) {
                setConflict('missing')
                setFeedback('일정을 찾을 수 없습니다.')
            } else {
                setFeedback(
                    scheduleErrorMessage(
                        error,
                        addingTask
                            ? '할 일을 추가하지 못했습니다.'
                            : '일정을 저장하지 못했습니다.',
                    ),
                )
            }
        } finally {
            inFlight.current = false
            setSaving(false)
        }
    }

    const save = (draft: NewSchedule, reselectAutoStart: boolean) =>
        run(() =>
            latest ? onEdit(latest, draft, reselectAutoStart) : onAdd(draft),
        )
    const saveTask = (draft: DatedTaskDraft) => run(() => onAddTask(draft))

    const saveBlocked = conflict === 'retry' || conflict === 'missing'
    const notices = (
        <>
            {conflict === 'review' && latest && (
                <div className="mt-4" role="alert">
                    <Alert type="warning" duration={0}>
                        <p className="font-semibold">
                            일정이 먼저 변경되었습니다.
                        </p>
                        <p className="[overflow-wrap:anywhere]">
                            최신 일정 · {latest.title}
                        </p>
                        <p>
                            {formatPlanDate(latest.planDate)} ·{' '}
                            {formatScheduleRange(latest)}
                        </p>
                        <p>
                            {scheduleStatusLabels[latest.status]} ·{' '}
                            {latest.autoStart ? '자동 시작' : '직접 시작'}
                        </p>
                        <p className="mt-2">
                            {target.action === 'delete'
                                ? '최신 일정을 확인한 뒤 다시 삭제할 수 있습니다.'
                                : '최신 일정을 확인한 뒤 현재 입력으로 다시 저장할 수 있습니다.'}
                        </p>
                    </Alert>
                </div>
            )}
            {feedback && (
                <div className="mt-3" role="alert">
                    <Alert type="danger" duration={0}>
                        {feedback}
                    </Alert>
                </div>
            )}
            {conflict === 'retry' && (
                <Button
                    type="button"
                    size="sm"
                    className="mt-2"
                    loading={saving}
                    onClick={() => void run(refreshConflict, false)}
                >
                    최신 일정 다시 불러오기
                </Button>
            )}
        </>
    )

    return (
        <PlannerDialog
            isOpen
            aria={{ labelledby: headingId, modal: true }}
            closable={false}
            closeTimeoutMS={0}
            shouldCloseOnOverlayClick={false}
            shouldReturnFocusAfterClose={false}
            onAfterOpen={() => {
                const firstId =
                    target.action === 'delete'
                        ? closeId
                        : fieldId(
                              target.action === 'move' ? 'planDate' : 'title',
                          )
                const firstField =
                    document.getElementById(firstId) ?? heading.current
                firstField?.focus()
            }}
            onAfterClose={onAfterClose}
            onRequestClose={closeIfIdle}
        >
            <h2
                ref={heading}
                id={headingId}
                tabIndex={-1}
                className="planner-dialog-title"
            >
                {addingTask ? '할 일 추가' : headings[target.action]}
            </h2>
            {target.action === 'create' && (
                <Segment
                    className="mb-4"
                    role="group"
                    aria-label="추가할 항목 종류"
                    value={createKind}
                    onChange={(kind) => {
                        if (kind === 'schedule' || kind === 'task') {
                            setCreateKind(kind)
                            setFeedback('')
                        }
                    }}
                >
                    <Segment.Item
                        type="button"
                        value="schedule"
                        className={kindButtonClass}
                        aria-pressed={!addingTask}
                        disabled={saving}
                    >
                        일정
                    </Segment.Item>
                    <Segment.Item
                        type="button"
                        value="task"
                        className={kindButtonClass}
                        aria-pressed={addingTask}
                        disabled={saving}
                    >
                        할 일
                    </Segment.Item>
                </Segment>
            )}
            {entryId && !latest ? (
                <>
                    {notices}
                    {!feedback && (
                        <div role="status">
                            <span className="sr-only">
                                일정을 불러오는 중입니다.
                            </span>
                            <Skeleton
                                className="block"
                                height={42}
                                width="100%"
                            />
                        </div>
                    )}
                    <PlannerDialogActions>
                        <Button
                            id={closeId}
                            type="button"
                            onClick={closeIfIdle}
                        >
                            닫기
                        </Button>
                        {feedback && conflict !== 'missing' && (
                            <Button
                                type="button"
                                onClick={() => {
                                    setFeedback('')
                                    setAttempt((value) => value + 1)
                                }}
                            >
                                다시 불러오기
                            </Button>
                        )}
                    </PlannerDialogActions>
                </>
            ) : target.action === 'delete' && latest ? (
                <>
                    <p className="[overflow-wrap:anywhere]">
                        <strong>{latest.title}</strong> 일정을 삭제할까요?
                    </p>
                    <p className="mt-1 text-sm">
                        {formatPlanDate(latest.planDate)} ·{' '}
                        {formatScheduleRange(latest)}
                    </p>
                    {latest.linkedTasks.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-start gap-2 text-sm">
                            <PlannerBadge tone="warning">
                                연결된 할 일 {latest.linkedTasks.length}건
                            </PlannerBadge>
                            <p className="basis-full">
                                마지막 연결이 해제되는 할 일은 이 계획 날짜의
                                시간 미정으로 이동하고 완료 상태는 유지됩니다.
                            </p>
                        </div>
                    )}
                    {notices}
                    <PlannerDialogActions>
                        <Button
                            id={closeId}
                            type="button"
                            disabled={saving}
                            onClick={closeIfIdle}
                        >
                            취소
                        </Button>
                        <Button
                            type="button"
                            variant="solid"
                            tone="danger"
                            loading={saving}
                            disabled={saveBlocked}
                            aria-disabled={saving || saveBlocked}
                            onClick={() => void run(() => onDelete(latest))}
                        >
                            삭제
                        </Button>
                    </PlannerDialogActions>
                </>
            ) : (
                <ScheduleFields
                    idPrefix="schedule-form"
                    planDate={
                        target.action === 'create'
                            ? target.date
                            : (latest?.planDate ?? target.entry.planDate)
                    }
                    entry={latest}
                    moveOnly={target.action === 'move'}
                    saving={saving}
                    saveBlocked={saveBlocked}
                    feedback={notices}
                    {...(addingTask
                        ? { kind: 'task', onSave: saveTask }
                        : { kind: 'schedule', onSave: save })}
                    onClose={closeIfIdle}
                />
            )}
        </PlannerDialog>
    )
}

export default ScheduleDialog
