import { useCallback, useEffect, useId, useRef, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import PageAddButton from '@/components/shared/planner/PageAddButton'
import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import type { PlannerTone } from '@/components/shared/planner/plannerTone'
import Alert from '@/components/ui/Alert'
import Card from '@/components/ui/Card'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import TagFilter from '@/views/tags/TagFilter'
import TagList from '@/views/tags/TagList'
import TagManagerButton from '@/views/tags/TagManagerButton'
import {
    getRoutines,
    isRoutineRelatedKey,
    routinesKey,
} from '@/services/RoutineService'
import type { Routine } from '@/services/RoutineService'
import { scheduleErrorMessage } from '../schedule/scheduleErrors'
import useSeoulDate from '../schedule/useSeoulDate'
import RoutineDialog from './RoutineDialog'
import type { RoutineDialogTarget } from './RoutineDialog'
import {
    canDeleteRoutine,
    formatRoutineRange,
    formatRoutineWeekdays,
} from './routineRule'

const headingId = 'routines-heading'
const detailId = (id: string) => 'routine-detail-' + id
const rowActionClass = 'min-h-11 lg:min-h-10'

const sortOptions = [
    { value: 'start-asc', label: '빠른 시작순' },
    { value: 'start-desc', label: '늦은 시작순' },
    { value: 'title', label: '이름순' },
] as const

type RoutineSortOption = (typeof sortOptions)[number]

const compareRoutines = (
    { rule: first }: Routine,
    { rule: second }: Routine,
    order: RoutineSortOption['value'],
) => {
    if (order === 'title') return first.title.localeCompare(second.title, 'ko')

    const { start: firstStart } = first
    const { start: secondStart } = second
    if (!firstStart) return secondStart ? 1 : 0
    if (!secondStart) return -1

    const byStart =
        firstStart.dayOffset - secondStart.dayOffset ||
        firstStart.time.localeCompare(secondStart.time)
    return order === 'start-asc' ? byStart : -byStart
}

const statusBadge = (
    routine: Routine,
    today: string,
): { label: string; tone: PlannerTone } => {
    if (routine.status === 'ENDED') {
        return routine.endsBefore && routine.endsBefore > today
            ? { label: '종료 예정', tone: 'info' }
            : { label: '종료', tone: 'neutral' }
    }
    if (routine.status === 'PAUSED') {
        return routine.pausedFrom && routine.pausedFrom > today
            ? { label: '일시정지 예정', tone: 'info' }
            : { label: '일시정지', tone: 'warning' }
    }
    return routine.startsOn > today
        ? { label: '시작 예정', tone: 'info' }
        : { label: '사용 중', tone: 'success' }
}

const RoutineRow = ({
    routine,
    today,
    onOpen,
}: {
    routine: Routine
    today: string
    onOpen: (target: RoutineDialogTarget, trigger: HTMLElement) => void
}) => {
    const { id, rule, status } = routine
    const pauseAction = status === 'PAUSED' ? 'resume' : 'pause'
    const pauseLabel = status === 'PAUSED' ? '재개' : '일시정지'
    const detailLabel = status === 'ENDED' ? '상세' : '편집'
    const badge = statusBadge(routine, today)

    return (
        <li className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 py-4 lg:col-span-full lg:grid-cols-subgrid lg:items-center">
            <div className="min-w-0 space-y-1.5">
                <p className="font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-100">
                    {rule.title}
                </p>
                <TagList tags={rule.tags} />
            </div>
            <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm md:col-span-1 md:self-center lg:contents">
                <p>{formatRoutineWeekdays(rule.weekdays)}</p>
                <p className="tabular-nums">{formatRoutineRange(rule)}</p>
            </div>
            <div className="col-start-2 row-start-1 justify-self-end lg:col-start-4 lg:justify-self-start">
                <PlannerBadge tone={badge.tone} dot={badge.tone === 'success'}>
                    {badge.label}
                </PlannerBadge>
                {status === 'PAUSED' && routine.resumedOn && (
                    <p className="mt-1 text-xs tabular-nums">
                        재개 예정{' '}
                        <time dateTime={routine.resumedOn}>
                            {routine.resumedOn}
                        </time>
                    </p>
                )}
            </div>
            <div className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1 md:justify-self-end lg:col-start-5 lg:row-start-1 lg:justify-self-start">
                <PlannerButton
                    id={detailId(id)}
                    type="button"
                    size="sm"
                    className={rowActionClass}
                    aria-label={`${rule.title} ${detailLabel}`}
                    aria-haspopup="dialog"
                    onClick={(event) =>
                        onOpen({ action: 'edit', id }, event.currentTarget)
                    }
                >
                    {detailLabel}
                </PlannerButton>
                {status !== 'ENDED' && (
                    <>
                        {(status !== 'PAUSED' || !routine.resumedOn) && (
                            <PlannerButton
                                type="button"
                                size="sm"
                                className={rowActionClass}
                                tone={
                                    pauseAction === 'resume'
                                        ? 'success'
                                        : 'warning'
                                }
                                aria-label={`${rule.title} ${pauseLabel}`}
                                aria-haspopup="dialog"
                                onClick={(event) =>
                                    onOpen(
                                        { action: pauseAction, id },
                                        event.currentTarget,
                                    )
                                }
                            >
                                {pauseLabel}
                            </PlannerButton>
                        )}
                        <PlannerButton
                            type="button"
                            size="sm"
                            className={rowActionClass}
                            tone="danger"
                            aria-label={`${rule.title} 종료`}
                            aria-haspopup="dialog"
                            onClick={(event) =>
                                onOpen(
                                    { action: 'end', id },
                                    event.currentTarget,
                                )
                            }
                        >
                            종료
                        </PlannerButton>
                    </>
                )}
                {canDeleteRoutine(routine, today) && (
                    <PlannerButton
                        type="button"
                        size="sm"
                        className={rowActionClass}
                        tone="danger"
                        aria-label={`${rule.title} 삭제`}
                        aria-haspopup="dialog"
                        onClick={(event) =>
                            onOpen(
                                { action: 'delete', id },
                                event.currentTarget,
                            )
                        }
                    >
                        삭제
                    </PlannerButton>
                )}
            </div>
        </li>
    )
}

const Routines = () => {
    const today = useSeoulDate()
    const sortId = useId()
    const { state } = useLocation()
    const navigationType = useNavigationType()
    const [query, setQuery] = useSearchParams()
    const tag = query.get('tag')
    const sort =
        sortOptions.find(({ value }) => value === query.get('sort')) ??
        sortOptions[0]
    const {
        data,
        error,
        mutate: refreshList,
    } = useSWR(routinesKey(tag), getRoutines)
    const { mutate } = useSWRConfig()
    const [dialog, setDialog] = useState<RoutineDialogTarget>()
    const routines =
        data &&
        [...data].sort((first, second) =>
            compareRoutines(first, second, sort.value),
        )
    const loadedToday = useRef(today)
    const returnFocus = useRef<
        { element: HTMLElement; fallbackId: string } | undefined
    >(undefined)

    const refreshRelated = useCallback(() => {
        void mutate(isRoutineRelatedKey)
    }, [mutate])

    const changeSort = (option: RoutineSortOption | null) => {
        if (!option || option.value === sort.value) return
        setQuery(
            (previous) => {
                const next = new URLSearchParams(previous)
                if (option.value === sortOptions[0].value) next.delete('sort')
                else next.set('sort', option.value)
                return next
            },
            { replace: true, state: { focusRoutineSort: true } },
        )
    }

    useEffect(() => {
        if (loadedToday.current === today) return
        loadedToday.current = today
        void refreshList()
    }, [today, refreshList])

    const open = (target: RoutineDialogTarget, trigger: HTMLElement) => {
        returnFocus.current = {
            element: trigger,
            fallbackId: 'id' in target ? detailId(target.id) : headingId,
        }
        setDialog(target)
    }

    const restoreFocus = () => {
        const target = returnFocus.current
        returnFocus.current = undefined
        requestAnimationFrame(() => {
            const fallback = document.getElementById(
                target?.fallbackId ?? headingId,
            )
            const element = target?.element.isConnected
                ? target.element
                : (fallback ?? document.getElementById(headingId))
            element?.focus()
        })
    }

    const applySaved = (saved: Routine) => {
        if (tag) {
            refreshRelated()
            return
        }
        const currentDate = today > saved.startsOn ? today : saved.startsOn
        void refreshList(
            (routines) => {
                if (!routines) return [saved]
                if (!routines.some(({ id }) => id === saved.id))
                    return [...routines, saved]
                return routines.map((current) => {
                    if (current.id !== saved.id) return current
                    if (current.version > saved.version) return current
                    return saved.rule.effectiveFrom <= currentDate
                        ? saved
                        : { ...saved, rule: current.rule }
                })
            },
            { revalidate: false },
        ).then(refreshRelated)
    }

    const applyDeleted = async (id: string) => {
        await mutate<Routine[]>(
            (key) => Array.isArray(key) && key[0] === '/routines',
            (routines) => routines?.filter((routine) => routine.id !== id),
            { revalidate: false },
        )
        refreshRelated()
    }

    return (
        <section
            aria-labelledby={headingId}
            className="planner-page-add-space flex min-w-0 flex-col gap-4 pb-6"
        >
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 id={headingId} className="text-2xl font-bold" tabIndex={-1}>
                    반복 루틴
                </h1>
                <PageAddButton
                    label="루틴 추가"
                    desktopLabel="추가"
                    onClick={(event) =>
                        open({ action: 'create' }, event.currentTarget)
                    }
                />
            </header>
            <div className="flex flex-wrap items-start gap-2">
                <TagFilter
                    value={tag}
                    className="min-w-0 flex-1 basis-36 sm:w-56 sm:flex-none"
                    onChange={(tagId) =>
                        setQuery((previous) => {
                            const next = new URLSearchParams(previous)
                            if (tagId) next.set('tag', tagId)
                            else next.delete('tag')
                            return next
                        })
                    }
                />
                <TagManagerButton />
                <div className="w-full sm:ml-auto sm:w-40">
                    <label htmlFor={sortId} className="sr-only">
                        루틴 정렬
                    </label>
                    <Select<RoutineSortOption>
                        autoFocus={
                            navigationType === 'REPLACE' &&
                            state?.focusRoutineSort === true
                        }
                        inputId={sortId}
                        isSearchable={false}
                        options={sortOptions}
                        value={sort}
                        onChange={changeSort}
                    />
                </div>
            </div>
            {error && (
                <div role="alert">
                    <Alert type="danger" duration={0}>
                        <p>
                            {scheduleErrorMessage(
                                error,
                                '루틴 목록을 불러오지 못했습니다.',
                            )}
                        </p>
                        <PlannerButton
                            type="button"
                            size="sm"
                            className="mt-2"
                            onClick={() => void refreshList()}
                        >
                            다시 불러오기
                        </PlannerButton>
                    </Alert>
                </div>
            )}
            {!data && !error && (
                <div role="status">
                    <span className="sr-only">
                        루틴 목록을 불러오는 중입니다.
                    </span>
                    <Skeleton className="block" height={68} width="100%" />
                </div>
            )}
            {routines && (
                <Card bodyClass="!px-4 !py-0 sm:!px-6">
                    {routines.length ? (
                        <ul
                            aria-label="루틴 목록"
                            className="divide-y divide-gray-200 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(5rem,0.5fr)_minmax(6rem,0.8fr)_max-content_max-content] lg:gap-x-3 dark:divide-gray-700"
                        >
                            {routines.map((routine) => (
                                <RoutineRow
                                    key={routine.id}
                                    routine={routine}
                                    today={today}
                                    onOpen={open}
                                />
                            ))}
                        </ul>
                    ) : (
                        <p className="py-6">
                            {tag
                                ? '이 태그가 지정된 루틴이 없어요.'
                                : '등록한 반복 루틴이 없습니다.'}
                        </p>
                    )}
                </Card>
            )}
            {dialog && (
                <RoutineDialog
                    target={dialog}
                    today={today}
                    onSaved={applySaved}
                    onDeleted={applyDeleted}
                    onRefresh={refreshRelated}
                    onClose={() => setDialog(undefined)}
                    onAfterClose={restoreFocus}
                />
            )}
        </section>
    )
}

export default Routines
