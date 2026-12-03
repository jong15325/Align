import { useState } from 'react'
import useSWR from 'swr'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Checkbox from '@/components/ui/Checkbox'
import { getTaskParents, taskParentsKey } from '@/services/TaskService'
import type { TaskParent } from '@/services/TaskService'
import { getSeoulDate } from '../schedule/scheduleTime'
import TaskDateField from './TaskDateField'
import {
    describeTaskParent,
    parentSummary,
    readParentUpdate,
} from './taskParents'
import type { ParentUpdates } from './taskParents'

const dateId = 'task-detail-candidate-date'

const TaskParentPicker = ({
    initialDate,
    selected,
    disabled,
    updates,
    onAdd,
    onRemove,
    onAcceptUpdate,
}: {
    initialDate: string
    selected: TaskParent[]
    disabled: boolean
    updates?: ParentUpdates
    onAdd: (parent: TaskParent) => void
    onRemove: (parent: TaskParent) => void
    onAcceptUpdate: (parent: TaskParent) => void
}) => {
    const [date, setDate] = useState(initialDate || getSeoulDate())
    const { data, error, isLoading, mutate } = useSWR(
        taskParentsKey(date),
        getTaskParents,
    )
    const candidates = data ?? []
    const labels = new Map<string, number>()
    for (const candidate of candidates) {
        const label = parentSummary(candidate)
        labels.set(label, (labels.get(label) ?? 0) + 1)
    }
    const remove = (parent: TaskParent) => {
        onRemove(parent)
        requestAnimationFrame(() => {
            if (document.activeElement === document.body) {
                const destination =
                    document.getElementById(dateId) ??
                    document.getElementById('task-detail-placement')
                destination?.focus()
            }
        })
    }

    return (
        <fieldset className="flex min-w-0 flex-col gap-3">
            <legend className="mb-2 font-semibold">연결 일정</legend>
            {selected.length ? (
                <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 px-3 dark:divide-gray-700 dark:border-gray-700">
                    {selected.map((parent) => {
                        const summary = describeTaskParent(parent)
                        const duplicate = selected.some(
                            (entry) =>
                                entry.id !== parent.id &&
                                describeTaskParent(entry) === summary,
                        )
                        const label =
                            summary +
                            (duplicate ? ' · 일정 번호 ' + parent.id : '')
                        const current = readParentUpdate(updates, parent)
                        const changed =
                            current && current.version !== parent.version
                        return (
                            <li
                                key={parent.id}
                                className="flex min-w-0 flex-wrap items-center gap-2 py-2"
                            >
                                <div className="min-w-0 grow basis-36 [overflow-wrap:anywhere]">
                                    <p>{label}</p>
                                    {current === null && (
                                        <p className="text-error">
                                            더 이상 연결할 수 없는 일정입니다.
                                        </p>
                                    )}
                                    {changed && (
                                        <p className="text-amber-800 dark:text-amber-300">
                                            최신 일정 ·{' '}
                                            {describeTaskParent(current)}
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {changed && (
                                        <PlannerButton
                                            type="button"
                                            size="sm"
                                            tone="warning"
                                            disabled={disabled}
                                            aria-label={
                                                label + ' 최신 일정 적용'
                                            }
                                            onClick={() =>
                                                onAcceptUpdate(current)
                                            }
                                        >
                                            최신 일정 적용
                                        </PlannerButton>
                                    )}
                                    <PlannerButton
                                        type="button"
                                        size="sm"
                                        disabled={disabled}
                                        aria-label={label + ' 연결 해제'}
                                        onClick={() => remove(parent)}
                                    >
                                        연결 해제
                                    </PlannerButton>
                                </div>
                            </li>
                        )
                    })}
                </ul>
            ) : (
                <p className="text-sm">
                    같은 날짜나 여러 날짜의 일정을 선택할 수 있습니다.
                </p>
            )}
            <TaskDateField
                id={dateId}
                label="연결할 일정 날짜"
                value={date}
                disabled={disabled}
                onChange={setDate}
            />
            <fieldset className="min-w-0">
                <legend className="mb-1 font-semibold">연결할 일정</legend>
                {isLoading && <p role="status">일정을 불러오는 중입니다.</p>}
                {!isLoading && !error && !candidates.length && (
                    <p>연결할 일정이 없습니다.</p>
                )}
                {!!candidates.length && (
                    <div className="grid min-w-0 divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white px-2 dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
                        {candidates.map((parent) => {
                            const summary = parentSummary(parent)
                            const linked = selected.find(
                                ({ id }) => id === parent.id,
                            )
                            return (
                                <Checkbox
                                    key={parent.id}
                                    className="min-h-11 min-w-0 py-1.5 [overflow-wrap:anywhere] focus-within:outline-2 focus-within:outline-teal-700 [&_.checkbox-wrapper]:shrink-0"
                                    checked={!!linked}
                                    disabled={disabled}
                                    onChange={() =>
                                        linked ? remove(linked) : onAdd(parent)
                                    }
                                >
                                    {summary}
                                    {(labels.get(summary) ?? 0) > 1 &&
                                        ' · 일정 번호 ' + parent.id}
                                </Checkbox>
                            )
                        })}
                    </div>
                )}
            </fieldset>
            {error && (
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-error" role="alert">
                        연결할 일정을 불러오지 못했습니다.
                    </p>
                    <PlannerButton
                        type="button"
                        size="sm"
                        disabled={disabled}
                        onClick={() => void mutate()}
                    >
                        다시 불러오기
                    </PlannerButton>
                </div>
            )}
        </fieldset>
    )
}

export default TaskParentPicker
