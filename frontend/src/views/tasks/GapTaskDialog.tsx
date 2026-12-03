import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
    HiOutlineCheck,
    HiOutlinePencilSquare,
    HiOutlineXMark,
} from 'react-icons/hi2'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import Alert from '@/components/ui/Alert'
import { Form, FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import { createTask } from '@/services/TaskService'
import { scheduleErrorMessage } from '../schedule/scheduleErrors'
import {
    formatPlanDate,
    formatScheduleTime,
    isScheduleDate,
} from '../schedule/scheduleTime'
import TaskTimeFields from './TaskTimeFields'
import { resolveTaskTime, taskTimeDraft } from './taskTime'
import type { TaskTimeDraft, TaskTimeField } from './taskTime'

type Props = {
    planDate: string
    startsAt: string
    onSaved: () => Promise<void> | void
    onClose: () => void
    onAfterClose: () => void
}

type Field = 'title' | TaskTimeField

const idPrefix = 'gap-task'
const fieldId = (field: Field) => idPrefix + '-' + field
const formId = idPrefix + '-form'
const headingId = idPrefix + '-heading'
const contextId = idPrefix + '-context'
const errorId = idPrefix + '-field-error'

const GapTaskDialog = ({
    planDate,
    startsAt,
    onSaved,
    onClose,
    onAfterClose,
}: Props) => {
    const titleInput = useRef<HTMLInputElement>(null)
    const inFlight = useRef(false)
    const [title, setTitle] = useState('')
    const [draft, setDraft] = useState(() => taskTimeDraft(planDate, startsAt))
    const [saving, setSaving] = useState(false)
    const [feedback, setFeedback] = useState('')
    const [fieldError, setFieldError] = useState<{
        field: Field
        message: string
    }>()
    const validPlanDate = isScheduleDate(planDate)

    const close = () => {
        if (!inFlight.current) onClose()
    }

    const editTime = (change: Partial<TaskTimeDraft>) => {
        setDraft((previous) => ({ ...previous, ...change }))
        setFieldError(undefined)
    }

    const reject = (field: Field, message: string) => {
        setFieldError({ field, message })
        document.getElementById(fieldId(field))?.focus()
    }

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (inFlight.current || !validPlanDate) return

        const trimmedTitle = title.trim()
        if (!trimmedTitle || trimmedTitle.length > 200) {
            reject('title', '제목을 1~200자로 입력해 주세요.')
            return
        }
        const times = resolveTaskTime(planDate, draft)
        if ('field' in times) {
            reject(times.field, times.message)
            return
        }

        inFlight.current = true
        setSaving(true)
        setFeedback('')
        try {
            await createTask({ title: trimmedTitle, planDate, ...times })
        } catch (failure) {
            setFeedback(
                scheduleErrorMessage(failure, '할 일을 추가하지 못했습니다.'),
            )
            inFlight.current = false
            setSaving(false)
            return
        }

        // Finish closing after the parent refreshes, even if the refresh fails.
        await Promise.resolve()
            .then(onSaved)
            .catch(() => undefined)
        onClose()
    }

    const invalidField = fieldError?.field
    const invalidTitle = invalidField === 'title'

    return (
        <PlannerDialog
            isOpen
            aria={{
                labelledby: headingId,
                describedby: contextId,
                modal: true,
            }}
            closable={false}
            closeTimeoutMS={0}
            shouldCloseOnOverlayClick={false}
            shouldReturnFocusAfterClose={false}
            onRequestClose={close}
            onAfterOpen={() => titleInput.current?.focus()}
            onAfterClose={onAfterClose}
        >
            <div className="planner-dialog-title flex items-center gap-2 [&_h2]:text-xl">
                <span className="planner-marker">
                    <HiOutlinePencilSquare aria-hidden="true" />
                </span>
                <h2 id={headingId} className="min-w-0 flex-1">
                    할 일 추가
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
            <p id={contextId} className="mb-4 text-sm">
                {validPlanDate
                    ? `${formatPlanDate(planDate)} 계획 · 선택한 시각 ${formatScheduleTime(startsAt, planDate)}`
                    : '계획 날짜를 확인해 주세요.'}
            </p>
            <Form
                noValidate
                id={formId}
                containerClassName="planner-stack"
                aria-busy={saving}
                onSubmit={(event) => void save(event)}
            >
                <FormItem
                    className="!mb-0"
                    label="제목"
                    htmlFor={fieldId('title')}
                >
                    <Input
                        ref={titleInput}
                        required
                        id={fieldId('title')}
                        name="title"
                        value={title}
                        readOnly={saving}
                        invalid={invalidTitle}
                        aria-invalid={invalidTitle || undefined}
                        aria-describedby={invalidTitle ? errorId : undefined}
                        maxLength={200}
                        onChange={(event) => {
                            setTitle(event.currentTarget.value)
                            setFieldError(undefined)
                        }}
                        onKeyDown={(event) => {
                            if (
                                event.key === 'Enter' &&
                                event.nativeEvent.isComposing
                            ) {
                                event.preventDefault()
                            }
                        }}
                    />
                </FormItem>
                <TaskTimeFields
                    idPrefix={idPrefix}
                    planDate={planDate}
                    draft={draft}
                    disabled={saving}
                    invalidField={invalidTitle ? undefined : invalidField}
                    errorId={errorId}
                    onChange={editTime}
                />
                {fieldError && (
                    <p id={errorId} className="text-error" role="alert">
                        {fieldError.message}
                    </p>
                )}
                {feedback && (
                    <div role="alert">
                        <Alert type="danger" duration={0}>
                            {feedback}
                        </Alert>
                    </div>
                )}
                <PlannerDialogActions>
                    <PlannerButton
                        type="button"
                        disabled={saving}
                        onClick={close}
                    >
                        취소
                    </PlannerButton>
                    <PlannerButton
                        type="submit"
                        form={formId}
                        icon={<HiOutlineCheck aria-hidden="true" />}
                        variant="solid"
                        tone="accent"
                        loading={saving}
                        disabled={!validPlanDate}
                    >
                        추가
                    </PlannerButton>
                </PlannerDialogActions>
            </Form>
        </PlannerDialog>
    )
}

export default GapTaskDialog
