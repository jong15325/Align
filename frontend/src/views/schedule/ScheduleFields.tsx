import { useEffect, useState } from 'react'
import { HiOutlineCalendarDays } from 'react-icons/hi2'
import { PlannerDialogActions } from '@/components/shared/planner/PlannerDialog'
import PlannerDatePicker from '@/components/shared/planner/PlannerDatePicker'
import PlannerTimeField from '@/components/shared/planner/PlannerTimeField'
import Button from '@/components/shared/planner/PlannerButton'
import Checkbox from '@/components/ui/Checkbox'
import { Form, FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Switcher from '@/components/ui/Switcher'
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
    scheduleTime,
    shiftDate,
} from './scheduleTime'

type TextField = 'title' | 'planDate' | 'startsAt' | 'endsAt'
type ItemKind = 'schedule' | 'task' | 'occurrence'
type FieldError = { field: TextField; message: string; kind: ItemKind }
type DateOffset = 0 | 1

export type DatedTaskDraft = Omit<ScheduleInput, 'autoStart'>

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
    includeTime: entry ? !!entry.startsAt : undefined,
    autoStart: entry?.autoStart ?? false,
    tagIds: entry?.tags.map(({ id }) => id) ?? [],
    tagsEdited: false,
})

type Props = {
    idPrefix: string
    planDate: string
    entry?: ScheduledItem
    moveOnly?: boolean
    actionsVisible?: boolean
    saving: boolean
    saveBlocked: boolean
    feedback: ReactNode
    onClose: () => void
} & (
    | {
          kind: 'occurrence'
          onSave: (
              draft: ScheduleInput,
              reselectAutoStart: boolean,
          ) => Promise<void>
      }
    | {
          kind: 'task'
          onSave: (draft: DatedTaskDraft) => Promise<void>
      }
    | {
          kind: 'schedule'
          onSave: (
              draft: NewSchedule,
              reselectAutoStart: boolean,
          ) => Promise<void>
      }
)

const ScheduleFields = (props: Props) => {
    const {
        idPrefix,
        kind,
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
    const [error, setFieldError] = useState<FieldError>()
    const fieldError = error?.kind === kind ? error : undefined
    const timed = kind === 'schedule' || (draft.includeTime ?? !!draft.startsAt)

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
        setFieldError({ field, message, kind })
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
            tagIds: values.tagsEdited ? values.tagIds : undefined,
        }
        if (props.kind === 'task') {
            void props.onSave({ ...placement, startsAt })
        } else if (props.kind === 'occurrence') {
            void props.onSave(
                {
                    ...placement,
                    startsAt,
                    autoStart: timed && values.autoStart,
                },
                timed && reselectAutoStart,
            )
        } else if (startsAt) {
            void props.onSave(
                { ...placement, startsAt, autoStart: values.autoStart },
                reselectAutoStart,
            )
        }
    }

    const formId = idPrefix + '-fields'
    const update = (change: Partial<typeof draft>) => {
        setDraft((current) => ({ ...current, ...change }))
        setFieldError(undefined)
    }

    const inputProps = (field: TextField) => ({
        id: fieldId(field),
        name: field,
        value: draft[field],
        disabled: saving,
        invalid: fieldError?.field === field,
        'aria-invalid': fieldError?.field === field || undefined,
        'aria-describedby': fieldError?.field === field ? errorId : undefined,
    })

    const renderError = (field: TextField) =>
        fieldError?.field === field && (
            <p id={errorId} className="mt-1 text-error" role="alert">
                {fieldError.message}
            </p>
        )

    return (
        <Form
            noValidate
            id={formId}
            containerClassName="planner-stack"
            aria-busy={saving}
            onSubmit={handleSubmit}
        >
            {moveOnly && entry ? (
                <div className="[overflow-wrap:anywhere]">
                    <p className="font-semibold">{entry.title}</p>
                    <p>
                        {entry.planDate} 계획 · {formatScheduleRange(entry)}
                    </p>
                </div>
            ) : (
                <FormItem
                    label="제목"
                    htmlFor={fieldId('title')}
                    className="!mb-0"
                >
                    <Input
                        {...inputProps('title')}
                        required
                        maxLength={200}
                        onChange={(event) =>
                            update({ title: event.currentTarget.value })
                        }
                    />
                    {renderError('title')}
                </FormItem>
            )}
            <section className="planner-section">
                <h3>
                    <span className="planner-marker">
                        <HiOutlineCalendarDays aria-hidden="true" />
                    </span>
                    시간표 배치
                </h3>
                <FormItem
                    label={moveOnly ? '이동할 계획 날짜' : '계획 날짜'}
                    htmlFor={fieldId('planDate')}
                    className="!mb-0 min-w-0"
                >
                    <PlannerDatePicker
                        {...inputProps('planDate')}
                        onChange={(planDate) => update({ planDate })}
                    />
                    {renderError('planDate')}
                </FormItem>
                {kind !== 'schedule' && (
                    <Checkbox
                        name="includeTime"
                        className="min-h-10"
                        checked={timed}
                        disabled={saving}
                        onChange={(_, event) =>
                            update({ includeTime: event.currentTarget.checked })
                        }
                    >
                        시간 정하기
                    </Checkbox>
                )}
                {!moveOnly && timed && (
                    <>
                        <div
                            className="planner-time-grid"
                            data-has-end={draft.includeEnd}
                        >
                            <PlannerTimeField
                                {...inputProps('startsAt')}
                                label="시작 시각"
                                day={draft.startDay}
                                errorId={errorId}
                                disableNextDay={
                                    draft.planDate === maxScheduleDate
                                }
                                onChange={(startsAt) => update({ startsAt })}
                                onDayChange={(startDay) => update({ startDay })}
                            />
                            <PlannerTimeField
                                {...inputProps('endsAt')}
                                label="종료 시각"
                                day={draft.endDay}
                                errorId={errorId}
                                enabled={draft.includeEnd}
                                disableNextDay={
                                    draft.planDate === maxScheduleDate
                                }
                                heading={
                                    <Checkbox
                                        name="includeEnd"
                                        className="planner-end-toggle"
                                        checked={draft.includeEnd}
                                        disabled={saving}
                                        onChange={(_, event) =>
                                            update({
                                                includeEnd:
                                                    event.currentTarget.checked,
                                            })
                                        }
                                    >
                                        종료 시각 지정
                                    </Checkbox>
                                }
                                onChange={(endsAt) => update({ endsAt })}
                                onDayChange={(endDay) => update({ endDay })}
                            />
                        </div>
                        {renderError('startsAt')}
                        {renderError('endsAt')}
                        {kind !== 'task' && (
                            <div className="planner-switch">
                                <span>시작 시각에 자동으로 시작</span>
                                <Switcher
                                    name="autoStart"
                                    aria-label="시작 시각에 자동으로 시작"
                                    checked={draft.autoStart}
                                    disabled={saving}
                                    onChange={(_, event) => {
                                        const autoStart =
                                            event.currentTarget.checked
                                        setDraft((current) => ({
                                            ...current,
                                            autoStart,
                                        }))
                                        setReselectAutoStart(autoStart)
                                    }}
                                />
                            </div>
                        )}
                    </>
                )}
            </section>
            {!moveOnly && (
                <FormItem
                    label="태그"
                    htmlFor={`${idPrefix}-tags`}
                    className="!mb-0 min-w-0"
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
                    {kind === 'occurrence' && (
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
            {feedback}
            <PlannerDialogActions visible={props.actionsVisible}>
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
                    form={formId}
                    variant="solid"
                    tone={moveOnly ? 'info' : 'accent'}
                    loading={saving}
                    disabled={saveBlocked}
                    aria-disabled={saving || saveBlocked}
                >
                    {moveOnly ? '이동' : '저장'}
                </Button>
            </PlannerDialogActions>
        </Form>
    )
}

export default ScheduleFields
