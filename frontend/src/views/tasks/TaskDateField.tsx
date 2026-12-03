import PlannerDatePicker from '@/components/shared/planner/PlannerDatePicker'
import { FormItem } from '@/components/ui/Form'

type Props = {
    id: string
    label: string
    value: string
    disabled: boolean
    invalid?: boolean
    errorId?: string
    onChange: (date: string) => void
    onClear?: () => void
}

const TaskDateField = ({
    id,
    label,
    value,
    disabled,
    invalid,
    errorId,
    onChange,
    onClear,
}: Props) => (
    <FormItem className="!mb-0" label={label} htmlFor={id}>
        <PlannerDatePicker
            id={id}
            value={value}
            placeholder="날짜 선택"
            invalid={invalid}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
            disabled={disabled}
            onChange={onChange}
            onClear={onClear}
        />
    </FormItem>
)

export default TaskDateField
