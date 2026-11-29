import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import { Form, FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Radio from '@/components/ui/Radio'
import Select from '@/components/ui/Select'
import type {
    Task,
    TaskParent,
    TaskPlacement,
    TaskPlacementMode,
} from '@/services/TaskService'
import TagPicker from '../tags/TagPicker'
import {
    formatPlanDate,
    isScheduleDate,
    maxScheduleDate,
    scheduleTime,
    shiftDate,
} from '../schedule/scheduleTime'
import TaskDateField from './TaskDateField'
import TaskParentPicker from './TaskParentPicker'
import { describeTaskParent, readParentUpdate } from './taskParents'
import type { ParentUpdates } from './taskParents'

type Draft = {
    title: string
    placementMode: TaskPlacementMode
    planDate: string
    startDay: 0 | 1
    startTime: string
    links: TaskParent[]
    fallbackParent?: TaskParent
    tagIds: string[]
}

export type TaskEdits = {
    title: string
    placement: TaskPlacement
    links: TaskParent[]
    fallbackParent?: TaskParent
    tagIds: string[]
}

export const taskDetailHeadingId = 'task-detail-heading'
export const taskDetailDeleteId = 'task-detail-delete'
export const taskTitleFieldId = 'task-detail-title'

const placementFieldId = 'task-detail-placement'
const tagFieldId = 'task-detail-tags'
const fieldId = (field: Field) => 'task-detail-' + field
const fieldErrorId = 'task-detail-field-error'
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

type Field = 'title' | 'planDate' | 'startTime' | 'placement'

const placementOptions: { value: TaskPlacementMode; label: string }[] = [
    { value: 'UNDATED', label: '날짜 미정' },
    { value: 'DATE_ONLY', label: '시간 미정' },
    { value: 'TIMED', label: '시간 정하기' },
    { value: 'LINKED', label: '기존 일정에 연결' },
]

const toDraft = (task: Task): Draft => ({
    title: task.title,
    placementMode: task.placementMode,
    planDate: task.planDate ?? '',
    startTime: task.startsAt ? scheduleTime(task.startsAt) : '',
    startDay:
        task.planDate &&
        task.startsAt &&
        task.startsAt.slice(0, 10) > task.planDate
            ? 1
            : 0,
    links: task.links,
    tagIds: task.tags.map(({ id }) => id),
})

const TaskDetailFields = ({
    task,
    saving,
    blocked,
    notice,
    updates,
    onSave,
    onClose,
    onDelete,
}: {
    task: Task
    saving: boolean
    blocked: boolean
    notice: ReactNode
    updates?: ParentUpdates
    onSave: (edits: TaskEdits) => void
    onClose: () => void
    onDelete: () => void
}) => {
    const titleInput = useRef<HTMLInputElement>(null)
    const [draft, setDraft] = useState<Draft>(() => toDraft(task))
    const [fieldError, setFieldError] = useState<{
        field: Field
        message: string
    }>()

    const linked = draft.placementMode === 'LINKED'
    const fallback =
        draft.placementMode === 'DATE_ONLY' ? draft.fallbackParent : undefined
    const currentFallback = fallback && readParentUpdate(updates, fallback)
    const changedFallback =
        currentFallback &&
        (currentFallback.planDate !== fallback.planDate ||
            currentFallback.version !== fallback.version)
    const changesFromLinked = task.placementMode === 'LINKED' && !linked

    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            if (
                document.activeElement?.id === taskDetailHeadingId ||
                document.activeElement === document.body
            ) {
                titleInput.current?.focus()
            }
        })
        return () => cancelAnimationFrame(frame)
    }, [])

    const edit = (change: Partial<Draft>) => {
        setDraft((previous) => ({ ...previous, ...change }))
        setFieldError(undefined)
    }

    const removeLink = (parent: TaskParent) => {
        const links = draft.links.filter(({ id }) => id !== parent.id)
        const fallbackParent = task.links.some(({ id }) => id === parent.id)
            ? parent
            : draft.fallbackParent
        if (
            links.length ||
            !fallbackParent ||
            task.placementMode !== 'LINKED'
        ) {
            edit({ links, fallbackParent })
        } else {
            edit({
                links,
                fallbackParent,
                placementMode: 'DATE_ONLY',
                planDate: fallbackParent.planDate,
            })
        }
    }

    const acceptLatestPlacement = () => {
        const current = toDraft(task)
        edit({
            placementMode: current.placementMode,
            planDate: current.planDate,
            startDay: current.startDay,
            startTime: current.startTime,
            links: current.links,
            fallbackParent: undefined,
        })
    }

    const reject = (field: Field, message: string) => {
        setFieldError({ field, message })
        document.getElementById(fieldId(field))?.focus()
    }

    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (saving || blocked) return

        const title = draft.title.trim()
        if (!title || title.length > 200) {
            reject('title', '제목을 1~200자로 입력해 주세요.')
            return
        }
        const planDate =
            linked || draft.placementMode === 'UNDATED' ? null : draft.planDate
        const placement = {
            placementMode: draft.placementMode,
            planDate,
            startsAt: null as string | null,
        }
        if (linked) {
            if (!draft.links.length) {
                reject('placement', '연결할 일정을 한 건 이상 선택해 주세요.')
                return
            }
            if (
                draft.links.some((parent) => {
                    const current = readParentUpdate(updates, parent)
                    return (
                        current === null ||
                        (current && current.version !== parent.version)
                    )
                })
            ) {
                reject(
                    'placement',
                    '바뀐 연결 일정을 확인하고 적용하거나 해제해 주세요.',
                )
                return
            }
        } else {
            if (
                draft.placementMode !== 'UNDATED' &&
                (!planDate || !isScheduleDate(planDate))
            ) {
                reject('planDate', '계획 날짜를 선택해 주세요.')
                return
            }
            if (fallback && (currentFallback === null || changedFallback)) {
                reject('placement', '마지막 연결의 최신 날짜를 확인해 주세요.')
                return
            }
            if (planDate && draft.placementMode === 'TIMED') {
                if (draft.startDay === 1 && planDate === maxScheduleDate) {
                    reject(
                        'planDate',
                        '다음 날 시각을 사용하려면 9999년 12월 30일 또는 그 이전을 선택해 주세요.',
                    )
                    return
                }
                if (!timePattern.test(draft.startTime)) {
                    reject('startTime', '시작 시각을 입력해 주세요.')
                    return
                }
                placement.startsAt =
                    shiftDate(planDate, draft.startDay) + 'T' + draft.startTime
            }
        }
        onSave({
            title,
            placement,
            fallbackParent: fallback,
            links: linked ? draft.links : [],
            tagIds: draft.tagIds,
        })
    }

    const fieldProps = (field: Field) => ({
        id: fieldId(field),
        name: field,
        'aria-invalid': fieldError?.field === field || undefined,
        'aria-describedby':
            fieldError?.field === field ? fieldErrorId : undefined,
    })

    return (
        <Form
            noValidate
            className="flex min-w-0 flex-col gap-4"
            aria-busy={saving}
            onSubmit={save}
        >
            <FormItem className="!mb-0" label="제목" htmlFor={taskTitleFieldId}>
                <Input
                    {...fieldProps('title')}
                    ref={titleInput}
                    required
                    value={draft.title}
                    readOnly={saving}
                    invalid={fieldError?.field === 'title'}
                    maxLength={200}
                    onChange={(event) =>
                        edit({ title: event.currentTarget.value })
                    }
                    onKeyDown={(event) => {
                        if (
                            event.key === 'Enter' &&
                            event.nativeEvent.isComposing
                        )
                            event.preventDefault()
                    }}
                />
            </FormItem>
            <FormItem
                className="!mb-0"
                label="시간 배치"
                htmlFor={placementFieldId}
            >
                <Select
                    inputId={placementFieldId}
                    aria-invalid={
                        fieldError?.field === 'placement' || undefined
                    }
                    aria-describedby={
                        fieldError?.field === 'placement'
                            ? fieldErrorId
                            : undefined
                    }
                    options={placementOptions}
                    value={placementOptions.find(
                        ({ value }) => value === draft.placementMode,
                    )}
                    isSearchable={false}
                    isDisabled={saving}
                    isOptionDisabled={(option) =>
                        option.value === 'DATE_ONLY' &&
                        task.placementMode === 'LINKED' &&
                        (!draft.fallbackParent || draft.links.length > 0)
                    }
                    onChange={(option) => {
                        if (!option) return
                        const placementMode = option.value
                        const planDate =
                            placementMode === 'DATE_ONLY' &&
                            draft.fallbackParent
                                ? draft.fallbackParent.planDate
                                : draft.planDate || task.displayPlanDate || ''
                        edit({ placementMode, planDate })
                    }}
                />
            </FormItem>
            {linked && task.placementMode === 'TIMED' && (
                <p className="text-sm">
                    저장하면 직접 지정한 시각을 지우고 선택한 일정에 연결합니다.
                </p>
            )}
            {linked ? (
                <TaskParentPicker
                    initialDate={draft.planDate || task.displayPlanDate || ''}
                    selected={draft.links}
                    disabled={saving}
                    updates={updates}
                    onAdd={(parent) =>
                        edit({ links: [...draft.links, parent] })
                    }
                    onRemove={removeLink}
                    onAcceptUpdate={(current) =>
                        edit({
                            links: draft.links.map((parent) =>
                                parent.id === current.id ? current : parent,
                            ),
                        })
                    }
                />
            ) : (
                <>
                    {changesFromLinked && (
                        <div className="min-w-0 text-sm">
                            <p>
                                저장하면 기존 연결 {task.links.length}건을 모두
                                해제합니다.
                                {draft.placementMode === 'UNDATED' &&
                                    ' 날짜 미정으로 옮깁니다.'}
                            </p>
                            <ul className="mt-1 list-inside list-disc [overflow-wrap:anywhere]">
                                {task.links.map((parent) => (
                                    <li key={parent.id}>
                                        {describeTaskParent(parent)}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {fallback ? (
                        <div className="min-w-0 text-sm">
                            <p>
                                마지막 연결을 해제하면{' '}
                                {formatPlanDate(fallback.planDate)}의 시간
                                미정으로 옮깁니다.
                            </p>
                            {currentFallback === null && (
                                <p className="text-error">
                                    마지막 연결이 사라졌습니다. 최신 배치를
                                    확인해 주세요.
                                </p>
                            )}
                            {changedFallback && (
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <p className="text-error">
                                        최신 일정 ·{' '}
                                        {describeTaskParent(currentFallback)}
                                    </p>
                                    <PlannerButton
                                        type="button"
                                        size="sm"
                                        disabled={saving}
                                        onClick={() =>
                                            edit({
                                                planDate:
                                                    currentFallback.planDate,
                                                fallbackParent: currentFallback,
                                            })
                                        }
                                    >
                                        최신 날짜 적용
                                    </PlannerButton>
                                </div>
                            )}
                        </div>
                    ) : (
                        !(
                            changesFromLinked &&
                            draft.placementMode === 'UNDATED'
                        ) && (
                            <TaskDateField
                                id={fieldId('planDate')}
                                label="계획 날짜"
                                value={
                                    draft.placementMode === 'UNDATED'
                                        ? ''
                                        : draft.planDate
                                }
                                disabled={saving}
                                invalid={fieldError?.field === 'planDate'}
                                errorId={fieldErrorId}
                                onChange={(planDate) =>
                                    edit({
                                        planDate,
                                        placementMode:
                                            draft.placementMode === 'UNDATED'
                                                ? 'DATE_ONLY'
                                                : draft.placementMode,
                                    })
                                }
                                onClear={() =>
                                    edit({
                                        planDate: '',
                                        placementMode: 'UNDATED',
                                        startDay: 0,
                                        startTime: '',
                                    })
                                }
                            />
                        )
                    )}
                </>
            )}
            {draft.placementMode === 'TIMED' && (
                <div className="flex flex-col gap-2">
                    <fieldset>
                        <legend className="sr-only">시작 시각 날짜</legend>
                        <Radio.Group
                            name="task-start-day"
                            value={draft.startDay}
                            disabled={saving}
                            onChange={(startDay: 0 | 1) => edit({ startDay })}
                        >
                            <Radio value={0} className="min-h-11">
                                당일
                            </Radio>
                            <Radio value={1} className="min-h-11">
                                다음 날
                            </Radio>
                        </Radio.Group>
                    </fieldset>
                    <FormItem
                        className="!mb-0 min-w-0"
                        label="시작 시각"
                        htmlFor={fieldId('startTime')}
                    >
                        <Input
                            {...fieldProps('startTime')}
                            required
                            type="time"
                            className="min-w-0 max-w-full"
                            value={draft.startTime}
                            disabled={saving}
                            invalid={fieldError?.field === 'startTime'}
                            onChange={(event) =>
                                edit({ startTime: event.currentTarget.value })
                            }
                        />
                    </FormItem>
                </div>
            )}
            <FormItem className="!mb-0" label="태그" htmlFor={tagFieldId}>
                <TagPicker
                    inputId={tagFieldId}
                    value={draft.tagIds}
                    disabled={saving}
                    onChange={(tagIds) => edit({ tagIds })}
                />
            </FormItem>
            {fieldError && (
                <p id={fieldErrorId} className="text-error" role="alert">
                    {fieldError.message}
                </p>
            )}
            {notice}
            {updates && (
                <PlannerButton
                    type="button"
                    size="sm"
                    tone="warning"
                    className="self-start"
                    disabled={saving}
                    onClick={acceptLatestPlacement}
                >
                    최신 배치 사용
                </PlannerButton>
            )}
            <div className="planner-dialog-actions">
                <PlannerButton
                    id={taskDetailDeleteId}
                    type="button"
                    tone="danger"
                    variant="plain"
                    className="mr-auto"
                    disabled={saving || blocked}
                    onClick={onDelete}
                >
                    삭제
                </PlannerButton>
                <PlannerButton
                    type="button"
                    disabled={saving}
                    onClick={onClose}
                >
                    취소
                </PlannerButton>
                <PlannerButton
                    type="submit"
                    variant="solid"
                    loading={saving}
                    disabled={blocked}
                    aria-disabled={saving || blocked}
                >
                    저장
                </PlannerButton>
            </div>
        </Form>
    )
}

export default TaskDetailFields
