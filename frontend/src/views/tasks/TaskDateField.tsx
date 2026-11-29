import dayjs from 'dayjs'
import 'dayjs/locale/ko'
import { useRef } from 'react'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import DatePicker from '@/components/ui/DatePicker'
import { FormItem } from '@/components/ui/Form'
import {
    getSeoulDate,
    maxScheduleDate,
    minScheduleDate,
} from '../schedule/scheduleTime'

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
}: Props) => {
    const input = useRef<HTMLInputElement>(null)
    return (
        <FormItem className="!mb-0" label={label} htmlFor={id}>
            <div className="flex items-center gap-2">
                <div
                    className="min-w-0 flex-1"
                    onKeyDownCapture={(event) => {
                        if (
                            event.target === input.current &&
                            (event.key === 'Enter' || event.key === ' ')
                        ) {
                            // DatePicker and its floating trigger both handle Enter.
                            event.preventDefault()
                            event.stopPropagation()
                            input.current?.click()
                        }
                    }}
                >
                    <DatePicker
                        ref={(element: HTMLInputElement | null) => {
                            input.current = element
                            if (!element) return
                            element.id = id
                            if (invalid)
                                element.setAttribute('aria-invalid', 'true')
                            else element.removeAttribute('aria-invalid')
                            if (invalid && errorId)
                                element.setAttribute(
                                    'aria-describedby',
                                    errorId,
                                )
                            else element.removeAttribute('aria-describedby')
                        }}
                        keepInView
                        locale="ko"
                        value={value ? dayjs(value).toDate() : null}
                        defaultMonth={dayjs(value || getSeoulDate()).toDate()}
                        minDate={dayjs(minScheduleDate).toDate()}
                        maxDate={dayjs(maxScheduleDate).toDate()}
                        inputFormat="YYYY년 M월 D일"
                        placeholder="날짜 선택"
                        clearable={false}
                        disabled={disabled}
                        onChange={(date) => {
                            if (date) onChange(dayjs(date).format('YYYY-MM-DD'))
                        }}
                    />
                </div>
                {value && onClear && (
                    <PlannerButton
                        type="button"
                        className="shrink-0"
                        disabled={disabled}
                        onClick={() => {
                            onClear()
                            requestAnimationFrame(() => input.current?.focus())
                        }}
                    >
                        비우기
                    </PlannerButton>
                )}
            </div>
        </FormItem>
    )
}

export default TaskDateField
