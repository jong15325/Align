import PlannerTimeField from '@/components/shared/planner/PlannerTimeField'
import Checkbox from '@/components/ui/Checkbox'
import { maxScheduleDate } from '../schedule/scheduleTime'
import type { TaskTimeDraft, TaskTimeField } from './taskTime'

type Props = {
    idPrefix: string
    planDate: string
    draft: TaskTimeDraft
    disabled: boolean
    invalidField?: TaskTimeField
    errorId: string
    onChange: (change: Partial<TaskTimeDraft>) => void
}

const TaskTimeFields = ({
    idPrefix,
    planDate,
    draft,
    disabled,
    invalidField,
    errorId,
    onChange,
}: Props) => {
    const endToggle = (
        <Checkbox
            name={idPrefix + '-include-end'}
            className="planner-end-toggle"
            checked={draft.includeEnd}
            disabled={disabled}
            onChange={(_, event) =>
                onChange({
                    includeEnd: event.currentTarget.checked,
                    endDay: draft.endTime ? draft.endDay : draft.startDay,
                })
            }
        >
            종료 시각 지정
        </Checkbox>
    )

    return (
        <div className="planner-time-grid" data-has-end={draft.includeEnd}>
            <PlannerTimeField
                id={idPrefix + '-startTime'}
                name="startTime"
                label="시작 시각"
                value={draft.startTime}
                day={draft.startDay}
                disabled={disabled}
                disableNextDay={planDate === maxScheduleDate}
                invalid={invalidField === 'startTime'}
                errorId={errorId}
                onChange={(startTime) => onChange({ startTime })}
                onDayChange={(startDay) => onChange({ startDay })}
            />
            <PlannerTimeField
                enabled={draft.includeEnd}
                id={idPrefix + '-endTime'}
                name="endTime"
                label="종료 시각"
                heading={endToggle}
                value={draft.endTime}
                day={draft.endDay}
                disabled={disabled}
                disableNextDay={planDate === maxScheduleDate}
                invalid={invalidField === 'endTime'}
                errorId={errorId}
                onChange={(endTime) => onChange({ endTime })}
                onDayChange={(endDay) => onChange({ endDay })}
            />
        </div>
    )
}

export default TaskTimeFields
