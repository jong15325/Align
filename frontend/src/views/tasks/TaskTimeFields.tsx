import Checkbox from '@/components/ui/Checkbox'
import { FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Radio from '@/components/ui/Radio'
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
    const renderTime = (
        field: TaskTimeField,
        label: string,
        day: 'startDay' | 'endDay',
    ) => {
        const id = idPrefix + '-' + field
        const invalid = field === invalidField
        return (
            <FormItem className="!mb-0 min-w-0" label={label} htmlFor={id}>
                <fieldset className="min-w-0">
                    <legend className="sr-only">{label} 날짜</legend>
                    <Radio.Group
                        className="mb-2 flex flex-wrap gap-y-1"
                        name={idPrefix + '-' + day}
                        value={draft[day]}
                        disabled={disabled}
                        onChange={(offset: TaskTimeDraft[typeof day]) =>
                            onChange({ [day]: offset })
                        }
                    >
                        <Radio value={0} className="min-h-11">
                            당일
                        </Radio>
                        <Radio
                            value={1}
                            className="min-h-11"
                            disabled={disabled || planDate === maxScheduleDate}
                        >
                            다음 날
                        </Radio>
                    </Radio.Group>
                </fieldset>
                <Input
                    required
                    id={id}
                    name={field}
                    type="time"
                    className="min-w-0 max-w-full"
                    value={draft[field]}
                    disabled={disabled}
                    invalid={invalid}
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? errorId : undefined}
                    onChange={(event) =>
                        onChange({ [field]: event.currentTarget.value })
                    }
                />
            </FormItem>
        )
    }

    return (
        <div className="flex min-w-0 flex-col gap-3">
            {renderTime('startTime', '시작 시각', 'startDay')}
            <Checkbox
                name={idPrefix + '-include-end'}
                className="min-h-11"
                checked={draft.includeEnd}
                disabled={disabled}
                onChange={(_, event) =>
                    onChange({
                        includeEnd: event.currentTarget.checked,
                        endDay: draft.endTime ? draft.endDay : draft.startDay,
                    })
                }
            >
                종료 시각 지정 (선택)
            </Checkbox>
            {draft.includeEnd && renderTime('endTime', '종료 시각', 'endDay')}
        </div>
    )
}

export default TaskTimeFields
