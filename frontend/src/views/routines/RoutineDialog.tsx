import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode, Ref } from 'react'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import { Form, FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Skeleton from '@/components/ui/Skeleton'
import {
    createRoutine,
    getRoutine,
    updateRoutine,
    updateRoutineLifecycle,
} from '@/services/RoutineService'
import type {
    Routine,
    RoutineLifecycleAction,
    RoutineRuleInput,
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
import {
    formatRoutineRange,
    formatRoutineWeekdays,
    toRoutineRuleDraft,
    validateRoutineRule,
} from './routineRule'
import type { RoutineRuleFieldError } from './routineRule'
import TagList from '@/views/tags/TagList'

export type RoutineDialogTarget =
    | { action: 'create' }
    | { action: 'edit' | RoutineLifecycleAction; id: string }

type RoutineAction = RoutineDialogTarget['action']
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
    onSaved: (routine: Routine, message: string) => void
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
}

const dateLabels: Record<RoutineAction, string> = {
    create: '시작 날짜',
    edit: '적용 시작일',
    pause: '일시정지 시작일',
    resume: '재개일',
    end: '종료일',
}

const scope: Record<Exclude<RoutineAction, 'create'>, string> = {
    edit: '적용 시작일부터 기본 회차에 새 규칙을 적용합니다. 그 이후에 예약한 규칙도 새 규칙으로 바뀝니다. 이전 기록, 개별 수정 회차와 진행 중·완료·건너뜀 회차는 유지됩니다.',
    pause: '일시정지 시작일부터 기본 회차 생성을 멈춥니다. 이전 기록과 개별 수정 회차는 유지됩니다.',
    resume: '재개일부터 기본 회차를 다시 생성합니다. 일시정지 기간의 기본 회차는 소급해서 만들지 않습니다.',
    end: '종료일부터 기본 회차 생성을 끝냅니다. 이전 기록과 개별 수정 회차는 유지됩니다.',
}

const completed: Record<RoutineAction, string> = {
    create: '루틴을 추가했습니다.',
    edit: '루틴 규칙을 저장했습니다.',
    pause: '루틴 일시정지를 저장했습니다.',
    resume: '루틴 재개를 저장했습니다.',
    end: '루틴 종료를 저장했습니다.',
}

const actionLabels: Record<RoutineAction, string> = {
    create: '저장',
    edit: '저장',
    pause: '일시정지',
    resume: '재개',
    end: '루틴 종료',
}

const headingId = 'routine-dialog-heading'
const dateId = 'routine-dialog-date'
const dateErrorId = 'routine-dialog-date-error'
const canPerform = (action: RoutineAction, routine?: Routine) => {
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
    today,
    saving,
    blocked,
    message,
    titleRef,
    onRuleLoaded,
    onSave,
    onClose,
}: {
    action: RoutineAction
    routine?: Routine
    today: string
    saving: boolean
    blocked: boolean
    message: ReactNode
    titleRef: Ref<HTMLInputElement>
    onRuleLoaded: (routine: Routine) => void
    onSave: (date: string, rule?: RoutineRuleInput) => void
    onClose: () => void
}) => {
    const ruleForm = action === 'create' || action === 'edit'
    const earliestDate =
        action === 'resume'
            ? (routine?.pausedFrom ?? routine?.startsOn)
            : routine?.startsOn
    const firstDay = earliestDate && earliestDate > today ? earliestDate : today
    const minDate = action === 'create' ? minScheduleDate : firstDay
    const [date, setDate] = useState(firstDay)
    const [loadedDate, setLoadedDate] = useState(firstDay)
    const [draft, setDraft] = useState(() => toRoutineRuleDraft(routine?.rule))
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
        if (saving || blocked) return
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
        <>
            <FormItem
                className="!mb-0 min-w-0"
                label={dateLabels[action]}
                htmlFor={dateId}
            >
                <Input
                    required
                    id={dateId}
                    type="date"
                    className="min-w-0 max-w-full"
                    value={date}
                    min={minDate}
                    max={maxScheduleDate}
                    disabled={saving}
                    invalid={Boolean(dateError)}
                    aria-invalid={Boolean(dateError) || undefined}
                    aria-describedby={dateError ? dateErrorId : undefined}
                    onChange={(event) => {
                        setDate(event.currentTarget.value)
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
            {action !== 'create' && <p>{scope[action]}</p>}
            {(action === 'edit' || action === 'pause' || action === 'end') && (
                <p>
                    제외되는 회차의 할 일은 다른 연결을 유지합니다. 마지막
                    연결이 사라지면 그 회차 날짜의 시간 미정으로 이동합니다.
                </p>
            )}
            {changingRuleDate &&
                validDate &&
                (dateRuleFeedback ? (
                    'routine' in dateRuleFeedback ? (
                        <div className="space-y-2" role="status">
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
                                <Button
                                    type="button"
                                    onClick={() =>
                                        acceptRuleDate(
                                            dateRuleFeedback.routine,
                                            true,
                                        )
                                    }
                                >
                                    이 날짜의 규칙 불러오기
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() =>
                                        acceptRuleDate(
                                            dateRuleFeedback.routine,
                                            false,
                                        )
                                    }
                                >
                                    현재 입력 유지
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2" role="alert">
                            <Alert type="danger" duration={0}>
                                {dateRuleFeedback.message}
                            </Alert>
                            <Button
                                type="button"
                                onClick={() => {
                                    setRuleLookup(undefined)
                                    setRuleLoadAttempt((attempt) => attempt + 1)
                                }}
                            >
                                이 날짜의 규칙 다시 불러오기
                            </Button>
                        </div>
                    )
                ) : (
                    <p role="status">적용 날짜의 규칙을 불러오는 중입니다.</p>
                ))}
        </>
    )

    return (
        <Form
            noValidate
            containerClassName="space-y-4"
            aria-busy={saving}
            onSubmit={handleSubmit}
        >
            {routine &&
                (action === 'edit' ? (
                    <p>
                        불러온 규칙 적용일{' '}
                        <time dateTime={routine.rule.effectiveFrom}>
                            {routine.rule.effectiveFrom}
                        </time>
                    </p>
                ) : (
                    <RoutineSummary routine={routine} />
                ))}
            {action === 'edit' && dateField}
            {ruleForm ? (
                <RoutineRuleFields
                    value={draft}
                    titleRef={titleRef}
                    afterTitle={action === 'create' ? dateField : undefined}
                    disabled={saving || changingRuleDate}
                    error={ruleError}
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
            <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" disabled={saving} onClick={onClose}>
                    취소
                </Button>
                <Button
                    type="submit"
                    variant="solid"
                    loading={saving}
                    disabled={blocked || (changingRuleDate && validDate)}
                    aria-disabled={
                        saving || blocked || (changingRuleDate && validDate)
                    }
                >
                    {actionLabels[action]}
                </Button>
            </div>
        </Form>
    )
}

const RoutineDialog = ({
    target,
    today,
    onSaved,
    onRefresh,
    onClose,
    onAfterClose,
}: Props) => {
    const { action } = target
    const id = 'id' in target ? target.id : undefined
    const [routine, setRoutine] = useState<Routine>()
    const [loadAttempt, setLoadAttempt] = useState(0)
    const [feedback, setFeedback] = useState<Feedback>()
    const [saving, setSaving] = useState(false)
    const inFlight = useRef(false)
    const heading = useRef<HTMLHeadingElement>(null)
    const titleInput = useRef<HTMLInputElement>(null)
    const canSave = canPerform(action, routine)
    const formReady = canSave && (action === 'create' || Boolean(routine))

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
        if (!inFlight.current) onClose()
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

    const save = (date: string, rule?: RoutineRuleInput) => {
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
                onSaved(
                    saved,
                    `${completed[action]} ${dateLabels[action]} ${date}`,
                )
                onClose()
            } catch (failure) {
                const status = scheduleErrorStatus(failure)
                if (status === 409 && routine) {
                    await refreshConflict(action === 'edit' ? date : undefined)
                } else if (status === 404 && routine) {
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
                            '변경을 저장하지 못했습니다.',
                        ),
                    })
                }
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
                            {canSave
                                ? '최신 규칙과 기록을 확인한 뒤 현재 입력으로 다시 저장할 수 있습니다.'
                                : '현재 루틴 상태에서 이 작업을 진행할 수 없습니다.'}
                        </p>
                    </div>
                )}
            </Alert>
            {feedback.kind === 'reload' && (
                <Button
                    type="button"
                    loading={saving}
                    onClick={() =>
                        void run(() => refreshConflict(feedback.date))
                    }
                >
                    최신 루틴 다시 불러오기
                </Button>
            )}
        </div>
    )

    return (
        <Dialog
            isOpen
            aria={{ labelledby: headingId, modal: true }}
            overlayClassName="overflow-y-auto overscroll-contain"
            contentClassName="!my-4 !p-4 sm:!my-8 sm:!p-6"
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
                className="mb-4 text-xl"
            >
                {action === 'edit' && routine?.status === 'ENDED'
                    ? '루틴 상세'
                    : headings[action]}
            </h2>
            {formReady ? (
                <RoutineForm
                    action={action}
                    routine={routine}
                    today={today}
                    titleRef={titleInput}
                    saving={saving}
                    blocked={
                        feedback?.kind === 'reload' ||
                        feedback?.kind === 'missing'
                    }
                    message={message}
                    onRuleLoaded={setRoutine}
                    onSave={save}
                    onClose={close}
                />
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
                    <div className="flex flex-wrap justify-end gap-2">
                        {!routine && feedback?.kind === 'error' && (
                            <Button
                                type="button"
                                onClick={() => {
                                    setFeedback(undefined)
                                    setLoadAttempt((attempt) => attempt + 1)
                                    heading.current?.focus()
                                }}
                            >
                                다시 불러오기
                            </Button>
                        )}
                        <Button type="button" onClick={close}>
                            닫기
                        </Button>
                    </div>
                </div>
            )}
        </Dialog>
    )
}

export default RoutineDialog
