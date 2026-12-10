import { useImperativeHandle, useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent, Ref } from 'react'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import { padTime } from '@/components/ui/TimeInput/utils'
import { clamp } from '@/components/ui/utils/clamp'

const rowHeight = (element: HTMLDivElement) =>
    element.firstElementChild?.clientHeight || 1

const readWheelValue = (element: HTMLDivElement, max: number) =>
    clamp(Math.round(element.scrollTop / rowHeight(element)), 0, max)

const keySteps: Partial<Record<string, number>> = {
    ArrowUp: 1,
    ArrowDown: -1,
    PageUp: 5,
    PageDown: -5,
}

export type RoutineWheelRef = { read: () => number }

type Props = {
    unit: '시' | '분'
    max: number
    value: number
    ref: Ref<RoutineWheelRef>
    onChange: (value: number) => void
}

const RoutineTimeWheel = ({ unit, max, value, ref, onChange }: Props) => {
    const scrollRef = useRef<HTMLDivElement>(null)
    const initialValue = useRef(value)

    useImperativeHandle(
        ref,
        () => ({
            read: () =>
                scrollRef.current
                    ? readWheelValue(scrollRef.current, max)
                    : value,
        }),
        [max, value],
    )

    useLayoutEffect(() => {
        const element = scrollRef.current
        if (element) {
            element.scrollTop = initialValue.current * rowHeight(element)
        }
    }, [])

    const choose = (element: HTMLDivElement, next: number) => {
        const selected = clamp(next, 0, max)
        element.scrollTop = selected * rowHeight(element)
        onChange(selected)
    }

    const step = (amount: number) => {
        const element = scrollRef.current
        if (!element) return
        choose(element, readWheelValue(element, max) + amount)
        element.focus({ preventScroll: true })
    }

    const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
        const { key, currentTarget } = event
        const delta = keySteps[key]
        if (key !== 'Home' && key !== 'End' && delta === undefined) return
        event.preventDefault()
        const next =
            key === 'Home'
                ? 0
                : key === 'End'
                  ? max
                  : readWheelValue(currentTarget, max) + (delta ?? 0)
        choose(currentTarget, next)
    }

    return (
        <div className="routine-wheel">
            <div className="routine-wheel-label" aria-hidden="true">
                {unit}
            </div>
            <div className="routine-wheel-frame">
                <div className="routine-wheel-band" aria-hidden="true" />
                <div
                    ref={scrollRef}
                    className="routine-wheel-scroll"
                    role="spinbutton"
                    tabIndex={0}
                    aria-label={unit + ' 선택 휠'}
                    aria-valuemin={0}
                    aria-valuemax={max}
                    aria-valuenow={value}
                    aria-valuetext={padTime(String(value)) + unit}
                    data-wheel-unit={unit}
                    onKeyDown={handleKey}
                    onScroll={(event) => {
                        const selected = readWheelValue(
                            event.currentTarget,
                            max,
                        )
                        if (selected !== value) onChange(selected)
                    }}
                >
                    {Array.from({ length: max + 1 }, (_, index) => (
                        <button
                            key={index}
                            type="button"
                            tabIndex={-1}
                            aria-hidden="true"
                            className="routine-wheel-row"
                            data-selected={value === index}
                            onClick={() => {
                                const element = scrollRef.current
                                if (!element) return
                                choose(element, index)
                                element.focus({ preventScroll: true })
                            }}
                        >
                            {padTime(String(index))}
                        </button>
                    ))}
                </div>
                <div className="routine-wheel-fade" aria-hidden="true" />
            </div>
            <div className="routine-wheel-steps">
                <PlannerButton
                    type="button"
                    size="sm"
                    disabled={value === 0}
                    aria-label={unit + ' 1단계 줄이기'}
                    onClick={() => step(-1)}
                >
                    −
                </PlannerButton>
                <PlannerButton
                    type="button"
                    size="sm"
                    disabled={value === max}
                    aria-label={unit + ' 1단계 늘리기'}
                    onClick={() => step(1)}
                >
                    +
                </PlannerButton>
            </div>
        </div>
    )
}

export default RoutineTimeWheel
