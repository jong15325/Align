import { useId, useLayoutEffect, useRef, useState } from 'react'
import { HiOutlineCheck, HiOutlineClock } from 'react-icons/hi2'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import { PlannerDialogActions } from '@/components/shared/planner/PlannerDialog'
import Card from '@/components/ui/Card'
import Segment from '@/components/ui/Segment'
import TimeInput from '@/components/ui/TimeInput'
import { clamp } from '@/components/ui/utils/clamp'
import { padTime } from '@/components/ui/TimeInput/utils'
import type { RoutineTime } from '@/services/RoutineService'
import RoutineTimeWheel from './RoutineTimeWheel'
import type { RoutineWheelRef } from './RoutineTimeWheel'
import {
    invalidRoutineEndMessage,
    isRoutineClockTime,
    isRoutineTimeLater,
} from './routineRule'

const lastHour = 23
const lastMinute = 59

const wheelValues = (time: string) => {
    const [hours, minutes] = time.split(':')
    return {
        hour: clamp(Number(hours) || 0, 0, lastHour),
        minute: clamp(Number(minutes) || 0, 0, lastMinute),
    }
}

const wheelTime = (hour: number, minute: number) =>
    padTime(String(hour)) + ':' + padTime(String(minute))

type Props = {
    id: string
    label: string
    initial: RoutineTime
    start?: RoutineTime
    end?: RoutineTime
    disabled?: boolean
    onApply: (value: RoutineTime) => void
    onCancel: () => void
}

const RoutineTimePicker = ({
    id,
    label,
    initial,
    start,
    end,
    disabled,
    onApply,
    onCancel,
}: Props) => {
    const prefix = useId()
    const heading = useRef<HTMLHeadingElement>(null)
    const picker = useRef<HTMLDivElement>(null)
    const hourWheel = useRef<RoutineWheelRef>(null)
    const minuteWheel = useRef<RoutineWheelRef>(null)
    const [mode, setMode] = useState<'wheel' | 'text'>('wheel')
    const [draftTime, setDraftTime] = useState(initial.time)
    const [dayOffset, setDayOffset] = useState(initial.dayOffset)
    const { hour, minute } = wheelValues(draftTime)
    const selectedTime = mode === 'wheel' ? wheelTime(hour, minute) : draftTime

    useLayoutEffect(() => {
        heading.current?.focus({ preventScroll: true })
    }, [])

    useLayoutEffect(() => {
        const card = picker.current
        const body = card?.closest<HTMLElement>('.planner-dialog-body')
        if (!card || !body || !body.offsetHeight) return

        const viewport = body.getBoundingClientRect()
        const bounds = card.getBoundingClientRect()
        const scale = viewport.height / body.offsetHeight
        const headerInset =
            parseFloat(getComputedStyle(body).scrollPaddingBlockStart) || 0
        const top = viewport.top + headerInset * scale
        const bottom = viewport.bottom - 8 * scale
        if (bounds.top < top || bounds.height > bottom - top) {
            body.scrollTop += (bounds.top - top) / scale
        } else if (bounds.bottom > bottom) {
            body.scrollTop += (bounds.bottom - bottom) / scale
        }
    }, [mode])

    const readSelectedTime = () =>
        mode === 'wheel' && hourWheel.current && minuteWheel.current
            ? wheelTime(hourWheel.current.read(), minuteWheel.current.read())
            : selectedTime

    const validInterval = (value: RoutineTime) => {
        const startTime = start ?? value
        const endTime = end ?? value
        return (
            (!start && !end) ||
            !isRoutineClockTime(startTime.time) ||
            !isRoutineClockTime(endTime.time) ||
            isRoutineTimeLater(endTime, startTime)
        )
    }

    const validTime = isRoutineClockTime(selectedTime)
    const intervalValid = validInterval({ time: selectedTime, dayOffset })
    const error = !intervalValid
        ? invalidRoutineEndMessage
        : mode === 'text' && !validTime && draftTime
          ? '시각을 24시간 형식으로 모두 입력해 주세요.'
          : ''
    const errorId = prefix + '-error'

    const changeWheel = (unit: 'hour' | 'minute', value: number) => {
        setDraftTime((current) => {
            const values = wheelValues(current)
            values[unit] = value
            return wheelTime(values.hour, values.minute)
        })
    }

    const apply = () => {
        const time = readSelectedTime()
        const value = { time, dayOffset }
        if (isRoutineClockTime(time) && validInterval(value)) onApply(value)
    }

    return (
        <>
            <Card
                ref={picker}
                id={id}
                className="routine-time-picker"
                bodyClass="routine-time-picker-body"
                role="region"
                aria-labelledby={prefix + '-heading'}
            >
                <div className="routine-time-picker-heading">
                    <div>
                        <h4
                            ref={heading}
                            id={prefix + '-heading'}
                            tabIndex={-1}
                        >
                            {label} 선택
                        </h4>
                        <span className="routine-time-preview">
                            {dayOffset === 1 ? '다음 날' : '당일'} ·{' '}
                            {validTime ? selectedTime : '--:--'}
                        </span>
                    </div>
                    <Segment
                        className="planner-segment"
                        role="group"
                        aria-label={label + ' 날짜'}
                        size="sm"
                        value={String(dayOffset)}
                        onChange={(next) => {
                            if (next === '0' || next === '1') {
                                setDayOffset(next === '1' ? 1 : 0)
                            }
                        }}
                    >
                        <Segment.Item
                            type="button"
                            value="0"
                            aria-pressed={dayOffset === 0}
                        >
                            당일
                        </Segment.Item>
                        <Segment.Item
                            type="button"
                            value="1"
                            aria-pressed={dayOffset === 1}
                        >
                            다음 날
                        </Segment.Item>
                    </Segment>
                </div>
                <Segment
                    className="planner-segment"
                    role="group"
                    aria-label="시각 입력 방식"
                    size="sm"
                    value={mode}
                    onChange={(next) => {
                        if (next === 'text' && mode === 'wheel') {
                            const time = readSelectedTime()
                            if (time !== selectedTime) setDraftTime(time)
                            setMode(next)
                        } else if (next === 'wheel') {
                            setMode(next)
                        }
                    }}
                >
                    <Segment.Item
                        type="button"
                        value="wheel"
                        aria-pressed={mode === 'wheel'}
                    >
                        휠 선택
                    </Segment.Item>
                    <Segment.Item
                        type="button"
                        value="text"
                        aria-pressed={mode === 'text'}
                    >
                        직접 입력
                    </Segment.Item>
                </Segment>
                {mode === 'wheel' ? (
                    <div className="routine-time-wheels">
                        <RoutineTimeWheel
                            ref={hourWheel}
                            unit="시"
                            max={lastHour}
                            value={hour}
                            onChange={(value) => changeWheel('hour', value)}
                        />
                        <RoutineTimeWheel
                            ref={minuteWheel}
                            unit="분"
                            max={lastMinute}
                            value={minute}
                            onChange={(value) => changeWheel('minute', value)}
                        />
                    </div>
                ) : (
                    <div className="routine-time-manual">
                        <label
                            className="planner-label"
                            htmlFor={prefix + '-text'}
                        >
                            {label}
                        </label>
                        <TimeInput
                            id={prefix + '-text'}
                            size="sm"
                            format="24"
                            prefix={<HiOutlineClock aria-hidden="true" />}
                            suffix={null}
                            clearable={false}
                            invalid={Boolean(error)}
                            disabled={disabled}
                            timeText={{
                                value: draftTime,
                                onChange: setDraftTime,
                                hoursLabel: label + ' 시',
                                minutesLabel: label + ' 분',
                                describedBy: error ? errorId : undefined,
                            }}
                        />
                    </div>
                )}
                {error && (
                    <p id={errorId} className="text-sm text-error" role="alert">
                        {error}
                    </p>
                )}
            </Card>
            <PlannerDialogActions>
                <PlannerButton type="button" onClick={onCancel}>
                    취소
                </PlannerButton>
                <PlannerButton
                    type="button"
                    tone="accent"
                    variant="solid"
                    disabled={disabled || !validTime || !intervalValid}
                    icon={<HiOutlineCheck aria-hidden="true" />}
                    onClick={apply}
                >
                    시각 적용
                </PlannerButton>
            </PlannerDialogActions>
        </>
    )
}

export default RoutineTimePicker
