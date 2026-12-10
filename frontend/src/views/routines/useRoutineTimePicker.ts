import { useRef, useState } from 'react'

export type RoutineTimeField = 'startTime' | 'endTime'

export const useRoutineTimePicker = () => {
    const [field, setField] = useState<RoutineTimeField>()
    const trigger = useRef<HTMLButtonElement>(null)

    const open = (next: RoutineTimeField, button: HTMLButtonElement) => {
        trigger.current = button
        setField(next)
    }

    const close = (restoreFocus = true) => {
        if (!field) return false
        setField(undefined)
        if (restoreFocus) trigger.current?.focus()
        trigger.current = null
        return true
    }

    return { field, open, close }
}

export type RoutineTimePickerState = ReturnType<typeof useRoutineTimePicker>
