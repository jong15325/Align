import type { TaskParent } from '@/services/TaskService'
import {
    formatPlanDate,
    formatScheduleTime,
    scheduleStatusLabels,
} from '../schedule/scheduleTime'

const parentTime = ({ startsAt, planDate }: TaskParent) =>
    startsAt ? formatScheduleTime(startsAt, planDate) : '시간 미정'

export const parentSummary = (parent: TaskParent) =>
    [
        parent.kind === 'SCHEDULE' ? '일정' : '루틴 회차',
        parent.title,
        parentTime(parent),
        scheduleStatusLabels[parent.status],
    ].join(' · ')

export const describeTaskParent = (parent: TaskParent) =>
    formatPlanDate(parent.planDate) + ' · ' + parentSummary(parent)

export type ParentUpdates = ReadonlyMap<
    string,
    {
        attemptedVersion: number
        current: TaskParent | null
    }
>

export const readParentUpdate = (
    updates: ParentUpdates | undefined,
    parent: TaskParent,
) => {
    const update = updates?.get(parent.id)
    return update?.attemptedVersion === parent.version
        ? update.current
        : undefined
}
