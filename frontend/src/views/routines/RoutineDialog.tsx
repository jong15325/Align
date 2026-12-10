import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode, Ref } from 'react'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import Alert from '@/components/ui/Alert'
import { Form, FormItem } from '@/components/ui/Form'
import PlannerDatePicker from '@/components/shared/planner/PlannerDatePicker'
import Skeleton from '@/components/ui/Skeleton'
import {
    createRoutine,
    deleteRoutine,
    getRoutine,
    updateRoutine,
    updateRoutineLifecycle,
} from '@/services/RoutineService'
import type {
    Routine,
    RoutineLifecycleAction,
    RoutineRuleInput,
    RoutineTime,
} from '@/services/RoutineService'
import {
    scheduleErrorMessage,
    scheduleErrorStatus,
} from '../schedule/scheduleErrors'
import {
    isScheduleDate,
    maxScheduleDate,
    minScheduleDate,
} from '../schedule/scheduleTime'
import RoutineRuleFields from './RoutineRuleFields'
import { useRoutineTimePicker } from './useRoutineTimePicker'
import type { RoutineTimePickerState } from './useRoutineTimePicker'
import {
    canDeleteRoutine,
    formatRoutineRange,
    formatRoutineWeekdays,
    toRoutineRuleDraft,
    validateRoutineRule,
} from './routineRule'
import type { RoutineRuleFieldError } from './routineRule'
import TagList from '@/views/tags/TagList'

type RoutinePlacement = { planDate: string; start: RoutineTime }

export type RoutineDialogTarget =
    | { action: 'create'; placement?: RoutinePlacement }
    | { action: 'edit' | 'delete' | RoutineLifecycleAction; id: string }

type RoutineAction = RoutineDialogTarget['action']
type RoutineFormAction = Exclude<RoutineAction, 'delete'>
type Feedback =
    | { kind: 'error' | 'missing' | 'conflict'; message: string }
    | { kind: 'reload'; message: string; date?: string }
type DateRuleFeedback = { date: string } & (
    | { routine: Routine }
    | { message: string }
)

type Props = {
    target: RoutineDialogTarget
    today: string
    onSaved: (routine: Routine) => Promise<void> | void
    onDeleted: (id: string) => Promise<void>
    onRefresh: () => void
    onClose: () => void
    onAfterClose: () => void
}

const headings: Record<RoutineAction, string> = {
    create: '루틴 추가',
    edit: '루틴 편집',
    pause: '루틴 일시정지',
    resume: '루틴 재개',
    end: '루틴 종료',
    delete: '루틴 삭제',
}

const dateLabels: Record<RoutineFormAction, string> = {
    create: '시작 날짜',
    edit: '적용 시작일',
    pause: '일시정지 시작일',
    resume: '재개일',
    end: '종료일',
}

const scope: Record<Exclude<RoutineFormAction, 'create'>, string> = {
    edit: '적용 시작일부터 기본 회차와 이후에 예약한 규칙을 바꿉니다. 이전 기록과 진행 중·완료·건너뜀 또는 개별 편집한 회차는 각자의 시각을 유지합니다.',
    pause: '일시정지 시작일부터 기본 회차 생성을 멈춥니다. 이전 기록과 개별 수정 회차는 유지됩니다.',
    resume: '재개일부터 기본 회차를 다시 생성합니다. 일시정지 기간의 기본 회차는 소급해서 만들지 않습니다.',
    end: '종료일부터 기본 회차 생성을 끝냅니다. 이전 기록과 개별 수정 회차는 유지됩니다.',
}

const actionLabels: Record<RoutineFormAction, string> = {
    create: '저장',
    edit: '저장',
    pause: '일시정지',
    resume: '재개',
    end: '루틴 종료',
}

const actionTones = {
    create: 'accent',
    edit: 'accent',
    pause: 'warning',
    resume: 'success',
    end: 'danger',
} as const

const headingId = 'routine-dialog-heading'
const dateId = 'routine-dialog-date'
const dateErrorId = 'routine-dialog-date-error'
const canPerform = (action: RoutineFormAction, routine?: Routine) => {
    if (action === 'create') return true
    if (!routine || routine.status === 'ENDED') return false
    if (action === 'pause') return routine.status === 'ACTIVE'
    if (action === 'resume')
        return routine.status === 'PAUSED' && !routine.resumedOn
    return true
}

const RoutineSummary = ({
    routine,
    details,
}: {
    routine: Routine
    details?: boolean
}) => (
    <div className="space-y-1 [overflow-wrap:anywhere]">
        <p className="font-semibold text-gray-900 dark:text-gray-100">
            {routine.rule.title}
        </p>
        <p>
            {formatRoutineWeekdays(routine.rule.weekdays)} ·{' '}
            {formatRoutineRange(routine.rule)}
        </p>
        <TagList tags={routine.rule.tags} />
        {details && (
            <dl className="space-y-1 pt-2">
                <div className="flex flex-wrap gap-x-2">
                    <dt className="font-semibold">시작 날짜</dt>
                    <dd>{routine.startsOn}</dd>
                </div>
                <div className="flex flex-wrap gap-x-2">
                    <dt className="font-semibold">규칙 적용일</dt>
                    <dd>{routine.rule.effectiveFrom}</dd>
                </div>
                {routine.rule.start && (
                    <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold">시작 방식</dt>
                        <dd>
                            {routine.rule.autoStart ? '자동 시작' : '직접 시작'}
                        </dd>
                    </div>
                )}
                {routine.pausedFrom && (
                    <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold">일시정지 시작일</dt>
                        <dd>{routine.pausedFrom}</dd>
                    </div>
                )}
                {routine.resumedOn && (
                    <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold">재개 예정일</dt>
                        <dd>{routine.resumedOn}</dd>
                    </div>
                )}
                {routine.endsBefore && (
                    <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold">종료일</dt>
                        <dd>{routine.endsBefore}</dd>
                    </div>
                )}
            </dl>
        )}
    </div>
)

const RoutineForm = ({
    action,
    routine,
    placement,
    today,
    saving,
    blocked,
    message,
    titleRef,
    onRuleLoaded,
    onSave,
    onClose,
    timePicker,
}: {
    action: RoutineFormAction
    routine?: Routine
    placement?: RoutinePlacement
    today: string
    saving: boolean
    blocked: boolean
    message: ReactNode
    titleRef: Ref<HTMLInputElement>
    onRuleLoaded: (routine: Routine) => void
    onSave: (date: string, rule?: RoutineRuleInput) => void
    onClose: () => void
    timePicker: RoutineTimePickerState
}) => {
    const ruleForm = action === 'create' || action === 'edit'
    const earliestDate =
        action === 'resume'
            ? (routine?.pausedFrom ?? routine?.startsOn)
            : routine?.startsOn
    const firstDay = earliestDate && earliestDate > today ? earliestDate : today
    const minDate = action === 'create' ? minScheduleDate : firstDay
    const [date, setDate] = useState(placement?.planDate ?? firstDay)
    const [loadedDate, setLoadedDate] = useState(firstDay)
    const [draft, setDraft] = useState(() => {
        const initial = toRoutineRuleDraft(routine?.rule)
        if (!placement) return initial
        return {
            ...initial,
            timed: true,
            startTime: placement.start.time,
            startDay: placement.start.dayOffset,
            endDay: placement.start.dayOffset,
        }
    })
    const [dirty, setDirty] = useState(false)
    const [ruleLookup, setRuleLookup] = useState<DateRuleFeedback>()
    const [ruleLoadAttempt, setRuleLoadAttempt] = useState(0)
    const [dateError, setDateError] = useState('')
    const [ruleError, setRuleError] = useState<RoutineRuleFieldError>()
    const routineId = routine?.id
    const changingRuleDate = action === 'edit' && date !== loadedDate
    const validDate = isScheduleDate(date) && date >= minDate
    const dateRuleFeedback = ruleLookup?.date === date ? ruleLookup : undefined

    useEffect(() => {
        if (!routineId || !changingRuleDate || !validDate) return
        let active = true
        void getRoutine(routineId, date).then(
            (selected) => {
                if (!active) return
                if (dirty) {
                    setRuleLookup({ date, routine: selected })
                } else {
                    onRuleLoaded(selected)
                    setDraft(toRoutineRuleDraft(selected.rule))
                    setLoadedDate(date)
                }
            },
            (failure: unknown) => {
                if (!active) return
                setRuleLookup({
                    date,
                    message: scheduleErrorMessage(
                        failure,
                        '적용 날짜의 규칙을 불러오지 못했습니다.',
                    ),
                })
            },
        )
        return () => {
            active = false
        }
    }, [
        routineId,
        changingRuleDate,
        validDate,
        date,
        ruleLoadAttempt,
        dirty,
        onRuleLoaded,
    ])

    const acceptRuleDate = (selected: Routine, useSelectedRule: boolean) => {
        if (useSelectedRule) {
            setDraft(toRoutineRuleDraft(selected.rule))
            setDirty(false)
            setRuleError(undefined)
        }
        onRuleLoaded(selected)
        setLoadedDate(date)
        setRuleLookup(undefined)
    }

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (saving || blocked || timePicker.field) return
        if (!validDate) {
            setDateError(
                action === 'create'
                    ? '시작 날짜를 확인해 주세요.'
                    : `${minDate} 또는 그 이후의 날짜를 선택해 주세요.`,
            )
            document.getElementById(dateId)?.focus()
            return
        }
        if (changingRuleDate) return
        if (!ruleForm) {
            onSave(date)
            return
        }
        const result = validateRoutineRule(draft)
        if ('error' in result) {
            setRuleError(result.error)
            return
        }
        onSave(date, result.rule)
    }

    const dateField = (
        <div className="min-w-0 space-y-3">
            <FormItem
                className="!mb-0 min-w-0"
                label={dateLabels[action]}
                htmlFor={dateId}
            >
                <PlannerDatePicker
                    id={dateId}
                    className="min-w-0 max-w-full"
                    value={date}
                    min={minDate}
                    max={maxScheduleDate}
                    disabled={saving}
                    invalid={Boolean(dateError)}
                    aria-invalid={Boolean(dateError) || undefined}
                    aria-describedby={dateError ? dateErrorId : undefined}
                    onChange={(nextDate) => {
                        timePicker.close(false)
                        setDate(nextDate)
                        setDateError('')
                        setRuleLookup(undefined)
                    }}
                />
                {dateError && (
                    <p
                        id={dateErrorId}
                        className="mt-1 text-error"
                        role="alert"
                    >
                        {dateError}
                    </p>
                )}
            </FormItem>
            {action !== 'create' && (
                <div className="space-y-2 rounded-xl bg-gray-50 px-3 py-2.5 text-sm dark:bg-gray-900/50">
                    <p>{scope[action]}</p>
                    {action === 'edit' && (
                        <p>
                            오늘 회차의 시각도 바꾸려면 오늘 시간표에서 해당
                            항목의 더보기 → 편집 → 이번만을 선택해 주세요.
                        </p>
                    )}
                    {action !== 'resume' && (
                        <p>
                            제외되는 회차의 할 일은 다른 연결을 유지합니다.
                            마지막 연결이 사라지면 그 회차 날짜의 시간 미정으로
                            이동합니다.
                        </p>
                    )}
                </div>
            )}
            {changingRuleDate &&
                validDate &&
                (dateRuleFeedback ? (
                    'routine' in dateRuleFeedback ? (
                        <div
                            className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-700"
                            role="status"
                        >
                            <p className="font-semibold">
                                {date}에 적용되는 규칙
                            </p>
                            <RoutineSummary
                                routine={dateRuleFeedback.routine}
                            />
                            <p>
                                이 날짜의 규칙으로 시작하거나, 지금까지 입력한
                                내용을 적용할 수 있습니다.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <PlannerButton
                                    type="button"
                                    onClick={() =>
                                        acceptRuleDate(
                                            dateRuleFeedback.routine,
                                            true,
                                        )
                                    }
                                >
                                    이 날짜의 규칙 불러오기
                                </PlannerButton>
                                <PlannerButton
                                    type="button"
                                    onClick={() =>
                                        acceptRuleDate(
                                            dateRuleFeedback.routine,
                                            false,
                                        )
                                    }
                                >
                                    현재 입력 유지
                                </PlannerButton>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2" role="alert">
                            <Alert type="danger" duration={0}>
                                {dateRuleFeedback.message}
                            </Alert>
                            <PlannerButton
                                type="button"
                                onClick={() => {
                                    setRuleLookup(undefined)
                                    setRuleLoadAttempt((attempt) => attempt + 1)
                                }}
                            >
                                이 날짜의 규칙 다시 불러오기
                            </PlannerButton>
                        </div>
                    )
                ) : (
                    <p role="status">적용 날짜의 규칙을 불러오는 중입니다.</p>
                ))}
        </div>
    )

    return (
        <Form
            noValidate
            id="routine-rule-form"
            containerClassName="space-y-4"
            aria-busy={saving}
            onSubmit={handleSubmit}
        >
            {routine &&
                (action === 'edit' ? (
                    <p className="text-sm tabular-nums">
                        불러온 규칙 적용일{' '}
                        <time dateTime={routine.rule.effectiveFrom}>
                            {routine.rule.effectiveFrom}
                        </time>
                    </p>
                ) : (
                    <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                        <RoutineSummary routine={routine} />
                    </div>
                ))}
            {action === 'edit' && dateField}
            {ruleForm ? (
                <RoutineRuleFields
                    value={draft}
                    titleRef={titleRef}
                    startDateField={action === 'create' ? dateField : undefined}
                    disabled={saving || changingRuleDate}
                    error={ruleError}
                    timePicker={timePicker}
                    onChange={(next) => {
                        setDraft(next)
                        setDirty(true)
                        setRuleError(undefined)
                    }}
                />
            ) : (
                dateField
            )}
            {message}
            <PlannerDialogActions visible={!timePicker.field}>
                <PlannerButton
                    type="button"
                    disabled={saving}
                    onClick={onClose}
                >
                    취소
                </PlannerButton>
                <PlannerButton
                    type="submit"
                    form="routine-rule-form"
                    variant="solid"
                    tone={actionTones[action]}
                    loading={saving}
                    disabled={blocked || (changingRuleDate && validDate)}
                    aria-disabled={
                        saving || blocked || (changingRuleDate && validDate)
                    }
                >
                    {actionLabels[action]}
                </PlannerButton>
            </PlannerDialogActions>
        </Form>
    )
}

const RoutineDialog = ({
    target,
    today,
    onSaved,
    onDeleted,
    onRefresh,
    onClose,
    onAfterClose,
}: Props) => {
    const { action } = target
    const id = 'id' in target ? target.id : undefined
    const placement = action === 'create' ? target.placement : undefined
    const [routine, setRoutine] = useState<Routine>()
    const [loadAttempt, setLoadAttempt] = useState(0)
    const [feedback, setFeedback] = useState<Feedback>()
    const [saving, setSaving] = useState(false)
    const timePicker = useRoutineTimePicker()
    const inFlight = useRef(false)
    const heading = useRef<HTMLHeadingElement>(null)
    const titleInput = useRef<HTMLInputElement>(null)
    const formReady = action !== 'delete' && canPerform(action, routine)
    const canDelete =
        action === 'delete' && routine && canDeleteRoutine(routine, today)
    const blocked = feedback?.kind === 'reload' || feedback?.kind === 'missing'

    useEffect(() => {
        const appElement = document.getElementById('root')
        if (!appElement) return
        const previousInert = appElement.inert
        const wasScrollLocked =
            document.body.classList.contains('overflow-hidden')
        appElement.inert = true
        document.body.classList.add('overflow-hidden')
        return () => {
            appElement.inert = previousInert
            document.body.classList.toggle('overflow-hidden', wasScrollLocked)
        }
    }, [])

    useEffect(() => {
        if (!id) return
        let active = true
        void getRoutine(id).then(
            (latest) => {
                if (active) setRoutine(latest)
            },
            (failure: unknown) => {
                if (!active) return
                if (scheduleErrorStatus(failure) === 404) {
                    setFeedback({
                        kind: 'missing',
                        message: '루틴을 찾을 수 없습니다.',
                    })
                    onRefresh()
                } else {
                    setFeedback({
                        kind: 'error',
                        message: scheduleErrorMessage(
                            failure,
                            '루틴을 불러오지 못했습니다.',
                        ),
                    })
                }
            },
        )
        return () => {
            active = false
        }
    }, [id, loadAttempt, onRefresh])

    useEffect(() => {
        if (!formReady) return
        const frame = requestAnimationFrame(() => {
            if (document.activeElement === heading.current) {
                const firstField =
                    action === 'create'
                        ? titleInput.current
                        : document.getElementById(dateId)
                firstField?.focus()
            }
        })
        return () => cancelAnimationFrame(frame)
    }, [action, formReady])

    const close = () => {
        if (!inFlight.current && !timePicker.close()) onClose()
    }

    const refreshConflict = async (date?: string) => {
        if (!id) return
        onRefresh()
        try {
            const latest = await getRoutine(id, date)
            setRoutine(latest)
            setFeedback({
                kind: 'conflict',
                message: '루틴이 먼저 변경되었습니다.',
            })
        } catch (failure) {
            if (scheduleErrorStatus(failure) === 404) {
                setFeedback({
                    kind: 'missing',
                    message: '루틴을 찾을 수 없습니다.',
                })
            } else {
                setFeedback({
                    kind: 'reload',
                    date,
                    message: scheduleErrorMessage(
                        failure,
                        '최신 루틴을 불러오지 못했습니다.',
                    ),
                })
            }
        }
    }

    const run = async (operation: () => Promise<void>) => {
        if (inFlight.current) return
        inFlight.current = true
        setSaving(true)
        setFeedback(undefined)
        try {
            await operation()
        } finally {
            inFlight.current = false
            setSaving(false)
        }
    }

    const reportMutationFailure = async (
        failure: unknown,
        fallback: string,
        date?: string,
    ) => {
        const status = scheduleErrorStatus(failure)
        if (status === 409 && routine) {
            await refreshConflict(date)
        } else if (status === 404 && routine) {
            setFeedback({
                kind: 'missing',
                message: '루틴을 찾을 수 없습니다.',
            })
            onRefresh()
        } else {
            setFeedback({
                kind: 'error',
                message: scheduleErrorMessage(failure, fallback),
            })
        }
    }

    const save = (date: string, rule?: RoutineRuleInput) => {
        if (action === 'delete') return
        void run(async () => {
            try {
                let saved: Routine
                if (action === 'create' && rule) {
                    saved = await createRoutine({ startsOn: date, ...rule })
                } else if (action === 'edit' && routine && rule) {
                    saved = await updateRoutine(routine.id, {
                        effectiveFrom: date,
                        version: routine.version,
                        ...rule,
                    })
                } else if (
                    action !== 'create' &&
                    action !== 'edit' &&
                    routine
                ) {
                    saved = await updateRoutineLifecycle(routine.id, action, {
                        effectiveDate: date,
                        version: routine.version,
                    })
                } else {
                    return
                }
                await onSaved(saved)
                onClose()
            } catch (failure) {
                await reportMutationFailure(
                    failure,
                    '변경을 저장하지 못했습니다.',
                    action === 'edit' ? date : undefined,
                )
            }
        })
    }

    const remove = () => {
        if (!canDelete || !routine || blocked) return
        void run(async () => {
            try {
                await deleteRoutine(routine.id, routine.version)
                await onDeleted(routine.id)
                onClose()
            } catch (failure) {
                await reportMutationFailure(
                    failure,
                    '루틴을 삭제하지 못했습니다.',
                )
            }
        })
    }

    const message = feedback && (
        <div className="space-y-2" role="alert">
            <Alert
                type={feedback.kind === 'conflict' ? 'warning' : 'danger'}
                duration={0}
            >
                <p>{feedback.message}</p>
                {feedback.kind === 'conflict' && routine && (
                    <div className="mt-2 space-y-2">
                        <RoutineSummary details routine={routine} />
                        <p>
                            {formReady &&
                                '최신 규칙과 기록을 확인한 뒤 현재 입력으로 다시 저장할 수 있습니다.'}
                            {canDelete &&
                                '최신 규칙과 기록을 확인한 뒤 다시 삭제할 수 있습니다.'}
                            {!formReady &&
                                !canDelete &&
                                '현재 루틴 상태에서 이 작업을 진행할 수 없습니다.'}
                        </p>
                    </div>
                )}
            </Alert>
            {feedback.kind === 'reload' && (
                <PlannerButton
                    type="button"
                    loading={saving}
                    onClick={() =>
                        void run(() => refreshConflict(feedback.date))
                    }
                >
                    최신 루틴 다시 불러오기
                </PlannerButton>
            )}
        </div>
    )

    return (
        <PlannerDialog
            isOpen
            width={
                formReady && (action === 'create' || action === 'edit')
                    ? 850
                    : undefined
            }
            aria={{ labelledby: headingId, modal: true }}
            closable={false}
            closeTimeoutMS={0}
            shouldCloseOnOverlayClick={false}
            shouldReturnFocusAfterClose={false}
            onRequestClose={close}
            onAfterOpen={() => {
                const firstField =
                    action === 'create'
                        ? titleInput.current
                        : document.getElementById(dateId)
                const initialFocus = firstField ?? heading.current
                initialFocus?.focus()
            }}
            onAfterClose={onAfterClose}
        >
            <h2
                ref={heading}
                id={headingId}
                tabIndex={-1}
                className="planner-dialog-title"
            >
                {placement
                    ? '반복 루틴 추가'
                    : action === 'edit' && routine?.status === 'ENDED'
                      ? '루틴 상세'
                      : headings[action]}
            </h2>
            {formReady ? (
                <RoutineForm
                    action={action}
                    routine={routine}
                    placement={placement}
                    today={today}
                    titleRef={titleInput}
                    saving={saving}
                    blocked={blocked}
                    message={message}
                    timePicker={timePicker}
                    onRuleLoaded={setRoutine}
                    onSave={save}
                    onClose={close}
                />
            ) : canDelete && routine ? (
                <div className="space-y-4" aria-busy={saving}>
                    {feedback?.kind !== 'conflict' && (
                        <RoutineSummary routine={routine} />
                    )}
                    <p>
                        이 루틴을 목록에서 삭제할까요? 이전 회차 기록은
                        유지됩니다.
                    </p>
                    {message}
                    <PlannerDialogActions>
                        <PlannerButton
                            type="button"
                            disabled={saving}
                            onClick={close}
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
                            삭제
                        </PlannerButton>
                    </PlannerDialogActions>
                </div>
            ) : (
                <div className="space-y-4">
                    {message}
                    {!feedback && routine && (
                        <>
                            <RoutineSummary details routine={routine} />
                            {action !== 'edit' && (
                                <p role="alert">
                                    현재 루틴 상태에서 이 작업을 진행할 수
                                    없습니다.
                                </p>
                            )}
                        </>
                    )}
                    {!feedback && !routine && (
                        <div role="status">
                            <span className="sr-only">
                                루틴을 불러오는 중입니다.
                            </span>
                            <Skeleton
                                className="block"
                                height={44}
                                width="100%"
                            />
                        </div>
                    )}
                    <PlannerDialogActions>
                        {!routine && feedback?.kind === 'error' && (
                            <PlannerButton
                                type="button"
                                onClick={() => {
                                    setFeedback(undefined)
                                    setLoadAttempt((attempt) => attempt + 1)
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

export default RoutineDialog
