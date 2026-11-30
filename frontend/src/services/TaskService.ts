import ApiService from './ApiService'
import { getOccurrence } from './RoutineService'
import { getSchedule } from './ScheduleService'
import type { ScheduleStatus } from './ScheduleService'
import type { Tag } from './TagService'

export type TaskPlacementMode = 'UNDATED' | 'DATE_ONLY' | 'TIMED' | 'LINKED'

export type TaskPlacement = {
    placementMode: TaskPlacementMode
    planDate: string | null
    startsAt: string | null
    endsAt: string | null
}

export type TaskParent = {
    id: string
    kind: 'SCHEDULE' | 'ROUTINE_OCCURRENCE'
    title: string
    planDate: string
    startsAt: string | null
    status: ScheduleStatus
    version: number
}

export type Task = TaskPlacement & {
    kind: 'TASK'
    id: string
    title: string
    completedAt: string | null
    displayPlanDate: string | null
    links: TaskParent[]
    tags: Tag[]
    version: number
}

type TaskVersion = Pick<Task, 'id' | 'version'>
type TaskTitle = Pick<Task, 'title'>
type TaskPatch = TaskTitle & { tagIds?: string[] }
type TaskCreate = TaskPatch &
    Partial<Pick<TaskPlacement, 'planDate' | 'startsAt' | 'endsAt'>>
type VersionedTaskPatch = TaskPatch & Pick<Task, 'version'>
type TaskCompletion = { completed: boolean; version: number }
type TaskPlacementInput = TaskPlacement &
    Partial<TaskPatch> & {
        links?: TaskVersion[]
        fallbackLink?: TaskVersion
    }
type TaskPlacementUpdate = TaskPlacementInput & Pick<Task, 'version'>

const taskUrl = (id: string) => '/tasks/' + encodeURIComponent(id)

export const taskKey = (completed: boolean, tagId: string | null = null) =>
    ['/tasks', completed, tagId] as const

export const taskParentsKey = (planDate: string) =>
    ['/occurrences', planDate] as const

export const isTaskRelatedKey = (key: unknown) =>
    Array.isArray(key) &&
    (key[0] === '/tasks' ||
        key[0] === '/today' ||
        key[0] === '/weeks' ||
        key[0] === '/occurrences')

export const getTasks = ([url, completed, tagId]: ReturnType<typeof taskKey>) =>
    ApiService.fetchDataWithAxios<Task[]>({
        url,
        method: 'get',
        params: { completed, tagId },
    })

export const getTaskParents = ([url, planDate]: ReturnType<
    typeof taskParentsKey
>) =>
    ApiService.fetchDataWithAxios<TaskParent[]>({
        url,
        method: 'get',
        params: { planDate },
    })

export const getTaskParent = ({ id, kind }: TaskParent): Promise<TaskParent> =>
    kind === 'SCHEDULE' ? getSchedule(id) : getOccurrence(id)

export const getTask = (id: string) =>
    ApiService.fetchDataWithAxios<Task>({ url: taskUrl(id), method: 'get' })

export const createTask = (data: TaskCreate) =>
    ApiService.fetchDataWithAxios<Task, TaskCreate>({
        url: '/tasks',
        method: 'post',
        data,
    })

export const updateTask = ({ id, version }: TaskVersion, patch: TaskPatch) =>
    ApiService.fetchDataWithAxios<Task, VersionedTaskPatch>({
        url: taskUrl(id),
        method: 'patch',
        data: { ...patch, version },
    })

export const updateTaskCompletion = (
    { id, version }: TaskVersion,
    completed: boolean,
) =>
    ApiService.fetchDataWithAxios<Task, TaskCompletion>({
        url: taskUrl(id) + '/completion',
        method: 'patch',
        data: { completed, version },
    })

export const setTaskPlacement = (
    { id, version }: TaskVersion,
    placement: TaskPlacementInput,
) =>
    ApiService.fetchDataWithAxios<Task, TaskPlacementUpdate>({
        url: taskUrl(id) + '/placement',
        method: 'put',
        data: { ...placement, version },
    })

export const deleteTask = ({ id, version }: TaskVersion) =>
    ApiService.fetchDataWithAxios<void>({
        url: taskUrl(id),
        method: 'delete',
        params: { version },
    })
