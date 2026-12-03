import { useId, useRef, useState } from 'react'
import dayjs from 'dayjs'
import 'dayjs/locale/ko'
import { HiOutlineCalendarDays, HiOutlineChevronDown } from 'react-icons/hi2'
import Calendar from '@/components/ui/DatePicker/Calendar'
import {
    getSeoulDate,
    isScheduleDate,
    maxScheduleDate,
    minScheduleDate,
    shiftDate,
} from '@/views/schedule/scheduleTime'
import PlannerButton from './PlannerButton'

type Props = {
    id?: string
    name?: string
    value: string
    min?: string
    max?: string
    className?: string
    placeholder?: string
    disabled?: boolean
    invalid?: boolean
    'aria-label'?: string
    'aria-invalid'?: boolean
    'aria-describedby'?: string
    onChange: (value: string) => void
    onClear?: () => void
}

const PlannerDatePicker = ({
    id,
    name,
    value,
    min = minScheduleDate,
    max = maxScheduleDate,
    className,
    placeholder = '날짜 선택',
    disabled,
    invalid,
    onChange,
    onClear,
    ...aria
}: Props) => {
    const calendarId = useId()
    const trigger = useRef<HTMLButtonElement>(null)
    const [open, setOpen] = useState(false)
    const today = getSeoulDate()
    const tomorrow = shiftDate(today, 1)
    const allowed = (date: string) =>
        isScheduleDate(date) && date >= min && date <= max
    const selected = isScheduleDate(value) ? dayjs(value) : null
    const close = () => {
        setOpen(false)
        trigger.current?.focus()
    }
    const select = (date: string) => {
        if (disabled || !allowed(date)) return
        onChange(date)
        close()
    }

    return (
        <div
            className={className}
            onKeyDownCapture={(event) => {
                if (open && event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    close()
                }
            }}
        >
            <div className="flex min-w-0 items-center gap-2">
                <PlannerButton
                    {...aria}
                    ref={trigger}
                    type="button"
                    id={id}
                    name={name}
                    className="planner-date-button min-w-0 flex-1"
                    disabled={disabled}
                    aria-invalid={invalid || aria['aria-invalid']}
                    aria-controls={open && !disabled ? calendarId : undefined}
                    aria-expanded={open && !disabled}
                    onClick={() => setOpen(!open)}
                >
                    <HiOutlineCalendarDays aria-hidden="true" />
                    <span>
                        {selected
                            ? selected
                                  .locale('ko')
                                  .format('YYYY년 M월 D일 (dd)')
                            : placeholder}
                    </span>
                    <HiOutlineChevronDown aria-hidden="true" />
                </PlannerButton>
                {value && onClear && (
                    <PlannerButton
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                            onClear()
                            close()
                        }}
                    >
                        비우기
                    </PlannerButton>
                )}
            </div>
            {open && !disabled && (
                <div id={calendarId} className="planner-calendar">
                    <div className="planner-date-quick">
                        <PlannerButton
                            type="button"
                            size="sm"
                            disabled={!allowed(today)}
                            onClick={() => select(today)}
                        >
                            오늘
                        </PlannerButton>
                        <PlannerButton
                            type="button"
                            size="sm"
                            disabled={!allowed(tomorrow)}
                            onClick={() => select(tomorrow)}
                        >
                            내일
                        </PlannerButton>
                    </div>
                    <Calendar
                        disableOutOfMonth
                        locale="ko"
                        labelFormat={{ month: 'M월', year: 'YYYY년' }}
                        monthLabelFormat="M월"
                        yearLabelFormat="YYYY년"
                        value={selected?.toDate() ?? null}
                        defaultMonth={dayjs(
                            allowed(value)
                                ? value
                                : today < min
                                  ? min
                                  : today > max
                                    ? max
                                    : today,
                        ).toDate()}
                        minDate={dayjs(min).toDate()}
                        maxDate={dayjs(max).toDate()}
                        onChange={(date) => {
                            if (date) select(dayjs(date).format('YYYY-MM-DD'))
                        }}
                    />
                </div>
            )}
        </div>
    )
}

export default PlannerDatePicker
