import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import Alert from '@/components/ui/Alert'
import Button from '@/components/shared/planner/PlannerButton'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import { Form } from '@/components/ui/Form'
import Radio from '@/components/ui/Radio'
import Skeleton from '@/components/ui/Skeleton'
import { getOccurrence, getRoutine } from '@/services/RoutineService'
import type { Routine, RoutineRuleInput } from '@/services/RoutineService'
import type {
    RoutineOccurrence,
    ScheduleInput,
} from '@/services/ScheduleService'
import RoutineRuleFields from '@/views/routines/RoutineRuleFields'
import { useRoutineTimePicker } from '@/views/routines/useRoutineTimePicker'
import {
    formatRoutineRange,
    formatRoutineWeekdays,
    toRoutineRuleDraft,
    validateRoutineRule,
} from '@/views/routines/routineRule'
import type {
    RoutineRuleDraft,
    RoutineRuleFieldError,
} from '@/views/routines/routineRule'
import ScheduleFields from './ScheduleFields'
import { scheduleErrorMessage, scheduleErrorStatus } from './scheduleErrors'
import {
    formatPlanDate,
    formatScheduleRange,
    scheduleStatusLabels,
} from './scheduleTime'

type Scope = 'once' | 'forward'
type Props = {
    occurrence: RoutineOccurrence
    today: string
    onEdit: (
        entry: RoutineOccurrence,
        draft: ScheduleInput,
        reselectAutoStart: boolean,
    ) => Promise<unknown>
    onApplyForward: (
        entry: RoutineOccurrence,
        routineVersion: number,
        rule: RoutineRuleInput,
    ) => Promise<unknown>
    onMissing: () => void
    onClose: () => void
    onAfterClose: () => void
}

const headingId = 'occurrence-form-heading'

const OccurrenceDialog = ({
    occurrence,
    today,
    onEdit,
    onApplyForward,
    onMissing,
    onClose,
    onAfterClose,
}: Props) => {
    const { id, originalPlanDate, routineId } = occurrence
    const [scope, setScope] = useState<Scope>('once')
    const [latest, setLatest] = useState<RoutineOccurrence>()
    const [routine, setRoutine] = useState<Routine>()
    const [ruleDraft, setRuleDraft] = useState<RoutineRuleDraft>()
    const [ruleFieldError, setRuleFieldError] =
        useState<RoutineRuleFieldError>()
    const [detailAttempt, setDetailAttempt] = useState(0)
    const [ruleAttempt, setRuleAttempt] = useState(0)
    const [detailError, setDetailError] = useState('')
    const [ruleError, setRuleError] = useState('')
    const [feedback, setFeedback] = useState('')
    const [conflict, setConflict] = useState<{
        state: 'retry' | 'review' | 'missing'
        scope: Scope
    }>()
    const [saving, setSaving] = useState(false)
    const timePicker = useRoutineTimePicker()
    const heading = useRef<HTMLHeadingElement>(null)
    const inFlight = useRef(false)
    const past = originalPlanDate < today
    const needsRule = !!latest && scope === 'forward' && !past && !routine
    const keepsOccurrenceTime =
        latest &&
        (latest.status !== 'SCHEDULED' ||
            latest.originalPlanDate !== latest.planDate)

    useEffect(() => {
        let active = true
        void getOccurrence(id).then(
            (entry) => {
                if (active) setLatest(entry)
            },
            (error: unknown) => {
                if (!active) return
                if (scheduleErrorStatus(error) === 404) {
                    setConflict({ state: 'missing', scope: 'once' })
                    onMissing()
                }
                setDetailError(
                    scheduleErrorMessage(error, '회차를 불러오지 못했습니다.'),
                )
            },
        )
        return () => {
            active = false
        }
    }, [id, detailAttempt, onMissing])

    useEffect(() => {
        if (!needsRule) return
        let active = true
        void getRoutine(routineId, originalPlanDate).then(
            (value) => {
                if (!active) return
                setRoutine(value)
                setRuleDraft(toRoutineRuleDraft(value.rule))
                setRuleError('')
            },
            (error: unknown) => {
                if (!active) return
                setRuleError(
                    scheduleErrorMessage(
                        error,
                        '반복 규칙을 불러오지 못했습니다.',
                    ),
                )
            },
        )
        return () => {
            active = false
        }
    }, [needsRule, originalPlanDate, routineId, ruleAttempt])

    const closeIfIdle = () => {
        if (!inFlight.current && !timePicker.close()) onClose()
    }

    const refreshConflict = async (targetScope: Scope) => {
        try {
            const [entry, rule] = await Promise.all([
                getOccurrence(id),
                targetScope === 'forward'
                    ? getRoutine(routineId, originalPlanDate)
                    : undefined,
            ])
            setLatest(entry)
            if (rule) setRoutine(rule)
            setConflict({ state: 'review', scope: targetScope })
        } catch (error) {
            const missing = scheduleErrorStatus(error) === 404
            setConflict({
                state: missing ? 'missing' : 'retry',
                scope: targetScope,
            })
            if (missing) onMissing()
            setFeedback(
                scheduleErrorMessage(error, '최신 값을 불러오지 못했습니다.'),
            )
        }
    }

    const run = async (action: () => Promise<unknown>, closeAfter = true) => {
        if (inFlight.current) return
        inFlight.current = true
        setSaving(true)
        setFeedback('')
        try {
            await action()
            if (closeAfter) onClose()
        } catch (error) {
            const code = scheduleErrorStatus(error)
            if (code === 409) {
                await refreshConflict(scope)
            } else if (code === 404) {
                setConflict({ state: 'missing', scope })
                setFeedback('회차 또는 반복 규칙을 찾을 수 없습니다.')
            } else {
                setFeedback(
                    scheduleErrorMessage(error, '변경을 저장하지 못했습니다.'),
                )
            }
        } finally {
            inFlight.current = false
            setSaving(false)
        }
    }

    const saveBlocked =
        conflict?.state === 'retry' || conflict?.state === 'missing'
    const submitRule = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (
            !latest ||
            !routine ||
            !ruleDraft ||
            past ||
            routine.status === 'ENDED' ||
            saveBlocked ||
            saving ||
            timePicker.field
        )
            return

        const result = validateRoutineRule(ruleDraft)
        if ('error' in result) {
            setRuleFieldError(result.error)
            return
        }
        void run(() => onApplyForward(latest, routine.version, result.rule))
    }

    const notice = (
        <div className="space-y-2">
            {conflict?.state === 'review' && latest && (
                <Alert type="warning" duration={0}>
                    <div role="alert">
                        <p className="font-semibold">
                            회차 또는 반복 규칙이 먼저 변경되었습니다.
                        </p>
                        <p className="[overflow-wrap:anywhere]">
                            최신 회차 · {latest.title}
                        </p>
                        <p>
                            {formatPlanDate(latest.planDate)} ·{' '}
                            {formatScheduleRange(latest)} ·{' '}
                            {scheduleStatusLabels[latest.status]}
                            {latest.startsAt &&
                                (latest.autoStart
                                    ? ' · 자동 시작'
                                    : ' · 직접 시작')}
                        </p>
                        {conflict.scope === 'forward' && routine && (
                            <>
                                <p className="mt-2 [overflow-wrap:anywhere]">
                                    기준일의 최신 반복 규칙 ·{' '}
                                    {routine.rule.title}
                                </p>
                                <p>
                                    {formatRoutineWeekdays(
                                        routine.rule.weekdays,
                                    )}{' '}
                                    · {formatRoutineRange(routine.rule)}
                                    {routine.rule.start &&
                                        (routine.rule.autoStart
                                            ? ' · 자동 시작'
                                            : ' · 직접 시작')}
                                </p>
                            </>
                        )}
                        <p className="mt-2">
                            최신 값을 확인한 뒤 현재 입력으로 다시 저장할 수
                            있습니다.
                        </p>
                    </div>
                </Alert>
            )}
            {feedback && (
                <Alert type="danger" duration={0}>
                    <div role="alert">{feedback}</div>
                </Alert>
            )}
            {conflict?.state === 'retry' && (
                <Button
                    type="button"
                    size="sm"
                    loading={saving}
                    onClick={() =>
                        void run(() => refreshConflict(conflict.scope), false)
                    }
                >
                    최신 값 다시 불러오기
                </Button>
            )}
        </div>
    )

    const closeButton = (
        <Button type="button" disabled={saving} onClick={closeIfIdle}>
            {latest ? '취소' : '닫기'}
        </Button>
    )

    return (
        <PlannerDialog
            isOpen
            width={scope === 'forward' && ruleDraft ? 850 : undefined}
            aria={{ labelledby: headingId, modal: true }}
            closable={false}
            closeTimeoutMS={0}
            shouldCloseOnOverlayClick={false}
            shouldReturnFocusAfterClose={false}
            onAfterOpen={() => heading.current?.focus()}
            onAfterClose={onAfterClose}
            onRequestClose={closeIfIdle}
        >
            <h2
                ref={heading}
                id={headingId}
                tabIndex={-1}
                className="planner-dialog-title"
            >
                반복 회차 편집
            </h2>
            {!latest ? (
                <>
                    {detailError ? (
                        <Alert type="danger" duration={0}>
                            <div role="alert">{detailError}</div>
                        </Alert>
                    ) : (
                        <div role="status">
                            <span className="sr-only">
                                회차를 불러오는 중입니다.
                            </span>
                            <Skeleton
                                className="block"
                                height={42}
                                width="100%"
                            />
                        </div>
                    )}
                    <PlannerDialogActions>
                        {closeButton}
                        {detailError && conflict?.state !== 'missing' && (
                            <Button
                                type="button"
                                onClick={() => {
                                    setDetailError('')
                                    setDetailAttempt((value) => value + 1)
                                }}
                            >
                                다시 불러오기
                            </Button>
                        )}
                    </PlannerDialogActions>
                </>
            ) : (
                <>
                    <fieldset disabled={saving} className="mb-4 min-w-0">
                        <legend className="mb-1 font-semibold">
                            적용 범위
                        </legend>
                        <Radio.Group
                            name="occurrence-scope"
                            value={scope}
                            className="flex flex-wrap gap-y-1"
                            onChange={(value: Scope) => {
                                timePicker.close(false)
                                setScope(value)
                                if (!conflict) setFeedback('')
                            }}
                        >
                            <Radio className="min-h-10" value="once">
                                이번만
                            </Radio>
                            <Radio className="min-h-10" value="forward">
                                이후에도 적용
                            </Radio>
                        </Radio.Group>
                    </fieldset>
                    <div hidden={scope !== 'once'}>
                        {latest.originalPlanDate !== latest.planDate && (
                            <p className="mb-3 text-sm">
                                원래 계획 날짜{' '}
                                {formatPlanDate(latest.originalPlanDate)}
                            </p>
                        )}
                        <ScheduleFields
                            kind="occurrence"
                            actionsVisible={scope === 'once'}
                            idPrefix="occurrence-form"
                            entry={latest}
                            planDate={latest.planDate}
                            saving={saving}
                            saveBlocked={saveBlocked}
                            feedback={notice}
                            onSave={(draft, reselectAutoStart) =>
                                run(() =>
                                    onEdit(latest, draft, reselectAutoStart),
                                )
                            }
                            onClose={closeIfIdle}
                        />
                    </div>
                    {scope === 'forward' && (
                        <Form
                            noValidate
                            id="occurrence-rule-form"
                            aria-busy={saving}
                            onSubmit={submitRule}
                        >
                            <div className="mb-4 space-y-1">
                                <p className="font-semibold">
                                    적용 기준일{' '}
                                    {formatPlanDate(originalPlanDate)}
                                </p>
                                <p className="text-sm">
                                    회차의 원래 계획 날짜부터 반복 규칙을
                                    바꿉니다. 진행 중·완료·건너뜀 기록과 개별
                                    편집 회차는 각자의 시각을 유지합니다.
                                </p>
                                <p className="text-sm">
                                    제외되는 회차의 할 일은 다른 연결을
                                    유지합니다. 마지막 연결이 사라지면 그 회차
                                    날짜의 시간 미정으로 이동합니다.
                                </p>
                            </div>
                            {!past &&
                                routine?.status !== 'ENDED' &&
                                keepsOccurrenceTime && (
                                    <Alert
                                        className="mb-4"
                                        type="info"
                                        duration={0}
                                    >
                                        이 회차의 시각은 그대로입니다. 시각도
                                        바꾸려면 ‘이번만’을 선택해 저장해
                                        주세요.
                                    </Alert>
                                )}
                            {past ? (
                                <Alert type="warning" duration={0}>
                                    반복 루틴 화면에서 오늘 이후의 날짜를 선택해
                                    변경해 주세요.
                                </Alert>
                            ) : routine?.status === 'ENDED' ? (
                                <Alert type="warning" duration={0}>
                                    종료된 루틴입니다. 이 회차는 이번만 편집할
                                    수 있습니다.
                                </Alert>
                            ) : ruleDraft ? (
                                <RoutineRuleFields
                                    value={ruleDraft}
                                    disabled={saving}
                                    error={ruleFieldError}
                                    timePicker={timePicker}
                                    onChange={(draft) => {
                                        setRuleDraft(draft)
                                        setRuleFieldError(undefined)
                                    }}
                                />
                            ) : ruleError ? (
                                <div className="space-y-2">
                                    <Alert type="danger" duration={0}>
                                        <div role="alert">{ruleError}</div>
                                    </Alert>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            setRuleError('')
                                            setRuleAttempt((value) => value + 1)
                                        }}
                                    >
                                        반복 규칙 다시 불러오기
                                    </Button>
                                </div>
                            ) : (
                                <div role="status">
                                    <span className="sr-only">
                                        반복 규칙을 불러오는 중입니다.
                                    </span>
                                    <Skeleton
                                        className="block"
                                        height={42}
                                        width="100%"
                                    />
                                </div>
                            )}
                            <div className="mt-3">{notice}</div>
                            <PlannerDialogActions visible={!timePicker.field}>
                                {closeButton}
                                {!past &&
                                    routine?.status !== 'ENDED' &&
                                    ruleDraft && (
                                        <Button
                                            type="submit"
                                            form="occurrence-rule-form"
                                            variant="solid"
                                            tone="accent"
                                            loading={saving}
                                            disabled={saveBlocked}
                                        >
                                            저장
                                        </Button>
                                    )}
                            </PlannerDialogActions>
                        </Form>
                    )}
                </>
            )}
        </PlannerDialog>
    )
}

export default OccurrenceDialog
