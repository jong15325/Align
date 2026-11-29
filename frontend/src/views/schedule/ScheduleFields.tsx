import { useEffect, useState } from 'react'
import Button from '@/components/shared/planner/PlannerButton'
import Checkbox from '@/components/ui/Checkbox'
import { Form, FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Radio from '@/components/ui/Radio'
import TagPicker from '@/views/tags/TagPicker'
import type {
    NewSchedule,
    ScheduledItem,
    ScheduleInput,
} from '@/services/ScheduleService'
import type { FormEvent, ReactNode } from 'react'
import {
    formatScheduleRange,
    isScheduleDate,
    maxScheduleDate,
    minScheduleDate,
    scheduleTime,
    shiftDate,
} from './scheduleTime'

type TextField = 'title' | 'planDate' | 'startsAt' | 'endsAt'
type TimeField = 'startsAt' | 'endsAt'
type FieldError = { field: TextField; message: string }
type DateOffset = 0 | 1

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

const initialDraft = (planDate: string, entry?: ScheduledItem) => ({
    title: entry?.title ?? '',
    planDate,
    startsAt: entry?.startsAt ? scheduleTime(entry.startsAt) : '',
    endsAt: entry?.endsAt ? scheduleTime(entry.endsAt) : '',
    startDay: (entry?.startsAt && entry.startsAt.slice(0, 10) > planDate
        ? 1
        : 0) as DateOffset,
    endDay: (entry?.endsAt && entry.endsAt.slice(0, 10) > planDate
        ? 1
        : 0) as DateOffset,
    includeEnd: !!entry?.endsAt,
    includeTime: entry ? !!entry.startsAt : true,
    autoStart: entry?.autoStart ?? false,
    tagIds: entry?.tags.map(({ id }) => id) ?? [],
    tagsEdited: false,
})

type Props = {
    idPrefix: string
    planDate: string
    entry?: ScheduledItem
    moveOnly?: boolean
    saving: boolean
    saveBlocked: boolean
    feedback: ReactNode
    onClose: () => void
} & (
    | {
          allowUntimed: true
          onSave: (
              draft: ScheduleInput,
              reselectAutoStart: boolean,
          ) => Promise<void>
      }
    | {
          allowUntimed?: false
          onSave: (
              draft: NewSchedule,
              reselectAutoStart: boolean,
          ) => Promise<void>
      }
)

const ScheduleFields = (props: Props) => {
    const {
        idPrefix,
        planDate,
        entry,
        moveOnly,
        saving,
        saveBlocked,
        feedback,
        onClose,
    } = props
    const fieldId = (name: TextField) => `${idPrefix}-${name}`
    const errorId = `${idPrefix}-field-error`
    const closeId = `${idPrefix}-cancel`
    const [draft, setDraft] = useState(() => initialDraft(planDate, entry))
    const [reselectAutoStart, setReselectAutoStart] = useState(false)
    const [fieldError, setFieldError] = useState<FieldError>()

    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            if (
                document.activeElement?.id === `${idPrefix}-heading` ||
                document.activeElement === document.body
            ) {
                document
                    .getElementById(
                        `${idPrefix}-${moveOnly ? 'planDate' : 'title'}`,
                    )
                    ?.focus()
            }
        })
        return () => cancelAnimationFrame(frame)
    }, [idPrefix, moveOnly])

    const rejectField = (field: TextField, message: string) => {
        setFieldError({ field, message })
        document.getElementById(fieldId(field))?.focus()
    }

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (saving || saveBlocked) return
        const values =
            moveOnly && entry
                ? {
                      ...initialDraft(entry.planDate, entry),
                      planDate: draft.planDate,
                  }
                : draft
        const title = values.title.trim()
        if (!title || title.length > 200) {
            rejectField('title', '제목을 1~200자로 입력해 주세요.')
            return
        }
        if (!isScheduleDate(values.planDate)) {
            rejectField('planDate', '계획 날짜를 확인해 주세요.')
            return
        }
        const timed = !props.allowUntimed || values.includeTime
        if (
            timed &&
            values.planDate === maxScheduleDate &&
            (values.startDay === 1 ||
                (values.includeEnd && values.endDay === 1))
        ) {
            rejectField(
                'planDate',
                '다음 날 시각을 사용하려면 9999년 12월 30일 또는 그 이전을 선택해 주세요.',
            )
            return
        }
        if (timed && !timePattern.test(values.startsAt)) {
            rejectField('startsAt', '시작 시각을 입력해 주세요.')
            return
        }
        if (timed && values.includeEnd && !timePattern.test(values.endsAt)) {
            rejectField('endsAt', '종료 시각을 입력해 주세요.')
            return
        }
        const localTime = (offset: DateOffset, time: string) =>
            `${offset ? shiftDate(values.planDate, offset) : values.planDate}T${time}`
        const startsAt = timed
            ? localTime(values.startDay, values.startsAt)
            : null
        const endsAt =
            timed && values.includeEnd
                ? localTime(values.endDay, values.endsAt)
                : null
        if (startsAt && endsAt && endsAt <= startsAt) {
            rejectField('endsAt', '종료 시각은 시작 시각보다 늦어야 합니다.')
            return
        }

        setFieldError(undefined)
        const placement = {
            title,
            planDate: values.planDate,
            endsAt,
            autoStart: timed && values.autoStart,
            tagIds: values.tagsEdited ? values.tagIds : undefined,
        }
        if (props.allowUntimed) {
            void props.onSave(
                { ...placement, startsAt },
                timed && reselectAutoStart,
            )
        } else if (startsAt) {
            void props.onSave({ ...placement, startsAt }, reselectAutoStart)
        }
    }

    const inputProps = (field: TextField) => ({
        id: fieldId(field),
        name: field,
        value: draft[field],
        disabled: saving,
        'aria-invalid': fieldError?.field === field || undefined,
        'aria-describedby': fieldError?.field === field ? errorId : undefined,
        onChange: ({
            currentTarget,
        }: FormEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            setDraft((current) => ({
                ...current,
                [field]: currentTarget.value,
            }))
            if (fieldError?.field === field) setFieldError(undefined)
        },
    })

    const fieldProps = (field: TextField) => ({
        htmlFor: fieldId(field),
        invalid: fieldError?.field === field,
        errorMessage:
            fieldError?.field === field ? fieldError.message : undefined,
    })

    const renderTimeField = (
        field: TimeField,
        label: string,
        dayField: 'startDay' | 'endDay',
    ) => (
        <FormItem label={label} {...fieldProps(field)} className="min-w-0">
            <fieldset className="min-w-0">
                <legend className="sr-only">{label} 날짜</legend>
                <Radio.Group
                    className="mb-2 flex flex-wrap gap-y-1"
                    name={dayField}
                    value={draft[dayField]}
                    disabled={saving}
                    onChange={(day: DateOffset) => {
                        setDraft((current) => ({ ...current, [dayField]: day }))
                        setFieldError(undefined)
                    }}
                >
                    <Radio value={0}>당일</Radio>
                    <Radio value={1}>다음 날</Radio>
                </Radio.Group>
            </fieldset>
            <Input
                {...inputProps(field)}
                required
                className="min-w-0"
                type="time"
            />
        </FormItem>
    )

    return (
        <Form noValidate aria-busy={saving} onSubmit={handleSubmit}>
            {moveOnly && entry ? (
                <div className="mb-4 [overflow-wrap:anywhere]">
                    <p className="font-semibold">{entry.title}</p>
                    <p>
                        {entry.planDate} 계획 · {formatScheduleRange(entry)}
                    </p>
                </div>
            ) : (
                <FormItem label="제목" {...fieldProps('title')}>
                    <Input {...inputProps('title')} required maxLength={200} />
                </FormItem>
            )}
            <FormItem
                label={moveOnly ? '이동할 계획 날짜' : '계획 날짜'}
                {...fieldProps('planDate')}
            >
                <Input
                    {...inputProps('planDate')}
                    required
                    type="date"
                    min={minScheduleDate}
                    max={maxScheduleDate}
                />
            </FormItem>
            {props.allowUntimed && (
                <Checkbox
                    name="includeTime"
                    className="mb-3 min-h-10"
                    checked={draft.includeTime}
                    disabled={saving}
                    onChange={(includeTime) => {
                        setDraft((current) => ({ ...current, includeTime }))
                        setFieldError(undefined)
                    }}
                >
                    시간 정하기
                </Checkbox>
            )}
            {!moveOnly && (!props.allowUntimed || draft.includeTime) && (
                <>
                    {renderTimeField('startsAt', '시작 시각', 'startDay')}
                    <Checkbox
                        name="includeEnd"
                        className="mb-3 min-h-10"
                        checked={draft.includeEnd}
                        disabled={saving}
                        onChange={(includeEnd) => {
                            setDraft((current) => ({ ...current, includeEnd }))
                            setFieldError(undefined)
                        }}
                    >
                        종료 시각 지정 (선택)
                    </Checkbox>
                    {draft.includeEnd &&
                        renderTimeField('endsAt', '종료 시각', 'endDay')}
                    <Checkbox
                        name="autoStart"
                        className="flex min-h-10"
                        checked={draft.autoStart}
                        disabled={saving}
                        onChange={(autoStart) => {
                            setDraft((current) => ({ ...current, autoStart }))
                            setReselectAutoStart(autoStart)
                        }}
                    >
                        시작 시각에 자동으로 시작
                    </Checkbox>
                </>
            )}
            {!moveOnly && (
                <FormItem
                    label="태그"
                    htmlFor={`${idPrefix}-tags`}
                    className="min-w-0"
                >
                    <TagPicker
                        inputId={`${idPrefix}-tags`}
                        value={draft.tagIds}
                        disabled={saving}
                        onChange={(tagIds) =>
                            setDraft((current) => ({
                                ...current,
                                tagIds,
                                tagsEdited: true,
                            }))
                        }
                    />
                    {props.allowUntimed && (
                        <Button
                            type="button"
                            size="sm"
                            variant="plain"
                            disabled={saving}
                            onClick={() =>
                                setDraft((current) => ({
                                    ...current,
                                    tagIds: [],
                                    tagsEdited: true,
                                }))
                            }
                        >
                            이 회차의 태그 비우기
                        </Button>
                    )}
                </FormItem>
            )}
            <span id={errorId} className="sr-only" aria-live="polite">
                {fieldError?.message}
            </span>
            {feedback}
            <div className="planner-dialog-actions">
                <Button
                    id={closeId}
                    type="button"
                    disabled={saving}
                    onClick={onClose}
                >
                    취소
                </Button>
                <Button
                    type="submit"
                    variant="solid"
                    tone={moveOnly ? 'info' : 'accent'}
                    loading={saving}
                    disabled={saveBlocked}
                    aria-disabled={saving || saveBlocked}
                >
                    {moveOnly ? '이동' : '저장'}
                </Button>
            </div>
        </Form>
    )
}

export default ScheduleFields
