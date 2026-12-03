import type { ReactNode } from 'react'
import { HiOutlineClock } from 'react-icons/hi2'
import Segment from '@/components/ui/Segment'
import TimeInput from '@/components/ui/TimeInput'

type Props = {
    id: string
    label: string
    name?: string
    value: string
    day: 0 | 1
    enabled?: boolean
    disabled?: boolean
    disableNextDay?: boolean
    invalid?: boolean
    errorId?: string
    heading?: ReactNode
    onChange: (time: string) => void
    onDayChange: (day: 0 | 1) => void
}

const PlannerTimeField = ({
    id,
    label,
    name,
    value,
    day,
    enabled = true,
    disabled,
    disableNextDay,
    invalid,
    errorId,
    heading,
    onChange,
    onDayChange,
}: Props) => (
    <div className="min-w-0">
        {heading}
        {enabled && (
            <>
                <label
                    htmlFor={id}
                    className={heading ? 'sr-only' : 'planner-label'}
                >
                    {label}
                </label>
                <TimeInput
                    id={id}
                    name={name}
                    size="sm"
                    format="24"
                    prefix={<HiOutlineClock aria-hidden="true" />}
                    suffix={null}
                    clearable={false}
                    disabled={disabled}
                    invalid={invalid}
                    timeText={{
                        value,
                        onChange,
                        hoursLabel: label + ' 시',
                        minutesLabel: label + ' 분',
                        describedBy: invalid ? errorId : undefined,
                    }}
                />
                <Segment
                    className="planner-segment"
                    role="group"
                    aria-label={label + ' 날짜'}
                    size="sm"
                    value={String(day)}
                    onChange={(next) => {
                        if (next === '0' || next === '1')
                            onDayChange(next === '1' ? 1 : 0)
                    }}
                >
                    <Segment.Item
                        type="button"
                        value="0"
                        disabled={disabled}
                        aria-disabled={disabled}
                        aria-pressed={day === 0}
                    >
                        당일
                    </Segment.Item>
                    <Segment.Item
                        type="button"
                        value="1"
                        disabled={disabled || disableNextDay}
                        aria-disabled={disabled || disableNextDay}
                        aria-pressed={day === 1}
                    >
                        다음 날
                    </Segment.Item>
                </Segment>
            </>
        )}
    </div>
)

export default PlannerTimeField
