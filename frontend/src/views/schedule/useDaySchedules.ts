import { useCallback, useRef, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import {
    createSchedule,
    dayItemKey,
    deleteSchedule,
    editSchedule,
    getToday,
    todayKey,
    updateScheduleStatus,
} from '@/services/ScheduleService'
import type {
    DayItem,
    NewSchedule,
    RoutineOccurrence,
    Schedule,
    ScheduledItem,
    ScheduleInput,
    ScheduleStatus,
} from '@/services/ScheduleService'
import {
    applyOccurrenceForward,
    isRoutineRelatedKey,
    setOccurrenceStatus,
    updateOccurrence,
} from '@/services/RoutineService'
import type { RoutineRuleInput } from '@/services/RoutineService'
import { isTaskRelatedKey, updateTaskCompletion } from '@/services/TaskService'
import type { Task } from '@/services/TaskService'
import { scheduleErrorMessage, scheduleErrorStatus } from './scheduleErrors'

const useDaySchedules = (date: string) => {
    const pending = useRef(new Set<string>())
    const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set())
    const [feedback, setFeedback] = useState<{
        date: string
        message: string
    }>()
    const { mutate } = useSWRConfig()
    const query = useSWR(todayKey(date), getToday, { refreshInterval: 5000 })

    const refreshDays = useCallback(async () => {
        await mutate(isTaskRelatedKey)
    }, [mutate])

    const refreshRoutines = useCallback(async () => {
        await mutate(isRoutineRelatedKey)
    }, [mutate])

    const save = async <Result>(
        entry: Pick<DayItem, 'kind' | 'id'> | undefined,
        action: () => Promise<Result>,
        refresh = refreshDays,
    ) => {
        const key = entry && dayItemKey(entry)
        if (key && pending.current.has(key)) {
            throw new Error('Schedule update already in progress')
        }

        if (key) {
            pending.current.add(key)
            setPendingIds(new Set(pending.current))
        }
        try {
            const result = await action()
            await refresh()
            return result
        } catch (error) {
            const code = scheduleErrorStatus(error)
            if (code === 409 || code === 404) await refresh()
            throw error
        } finally {
            if (key) {
                pending.current.delete(key)
                setPendingIds(new Set(pending.current))
            }
        }
    }

    const changeStatus = async (
        entry: ScheduledItem,
        status: ScheduleStatus,
    ) => {
        if (pending.current.has(dayItemKey(entry))) return
        setFeedback(undefined)
        try {
            await save<ScheduledItem>(entry, () =>
                entry.kind === 'ROUTINE_OCCURRENCE'
                    ? setOccurrenceStatus(entry.id, {
                          status,
                          version: entry.version,
                      })
                    : updateScheduleStatus(entry, status),
            )
        } catch (error) {
            const code = scheduleErrorStatus(error)
            setFeedback({
                date,
                message:
                    code === 409
                        ? '일정 상태가 먼저 변경되었습니다. 최신 상태를 확인한 뒤 다시 시도해 주세요.'
                        : scheduleErrorMessage(
                              error,
                              '일정 상태를 저장하지 못했습니다.',
                          ),
            })
        }
    }

    const changeTaskCompletion = async (
        task: Pick<Task, 'id' | 'title' | 'version'>,
        completed: boolean,
    ) => {
        const key = { kind: 'TASK' as const, id: task.id }
        if (pending.current.has(dayItemKey(key))) return
        setFeedback(undefined)
        try {
            await save(key, () => updateTaskCompletion(task, completed))
        } catch (error) {
            setFeedback({
                date,
                message:
                    scheduleErrorStatus(error) === 409
                        ? '할 일이 먼저 변경되었습니다. 최신 상태를 확인해 주세요.'
                        : scheduleErrorMessage(
                              error,
                              '할 일 상태를 저장하지 못했습니다.',
                          ),
            })
        }
    }

    return {
        ...query,
        refreshDays,
        refreshRoutines,
        add: (draft: NewSchedule) =>
            save(undefined, () => createSchedule(draft)),
        edit: (
            entry: Schedule,
            draft: NewSchedule,
            reselectAutoStart: boolean,
        ) => save(entry, () => editSchedule(entry, draft, reselectAutoStart)),
        editOccurrence: (
            entry: RoutineOccurrence,
            draft: ScheduleInput,
            reselectAutoStart: boolean,
        ) =>
            save(entry, () =>
                updateOccurrence(entry.id, {
                    ...draft,
                    version: entry.version,
                    reselectAutoStart,
                }),
            ),
        applyForward: (
            entry: RoutineOccurrence,
            routineVersion: number,
            rule: RoutineRuleInput,
        ) =>
            save(
                entry,
                () =>
                    applyOccurrenceForward(entry.id, {
                        ...rule,
                        version: entry.version,
                        routineVersion,
                    }),
                refreshRoutines,
            ),
        remove: (entry: Schedule) => save(entry, () => deleteSchedule(entry)),
        changeStatus,
        changeTaskCompletion,
        pendingIds,
        feedback: feedback?.date === date ? feedback.message : undefined,
        clearFeedback: () => setFeedback(undefined),
    }
}

export default useDaySchedules
