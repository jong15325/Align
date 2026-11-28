import { useCallback, useEffect, useRef, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { useSearchParams } from 'react-router'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Skeleton from '@/components/ui/Skeleton'
import Tag from '@/components/ui/Tag'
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
import { formatRoutineRange, formatRoutineWeekdays } from './routineRule'

const headingId = 'routines-heading'
const detailId = (id: string) => 'routine-detail-' + id
const actionClass =
    'min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

const statusLabel = (routine: Routine, today: string) => {
    if (routine.status === 'ENDED') {
        return routine.endsBefore && routine.endsBefore > today
            ? '종료 예정'
            : '종료'
    }
    if (routine.status === 'PAUSED') {
        return routine.pausedFrom && routine.pausedFrom > today
            ? '일시정지 예정'
            : '일시정지'
    }
    return routine.startsOn > today ? '시작 예정' : '사용 중'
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

    return (
        <li className="grid min-w-0 gap-x-4 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center lg:grid-cols-[minmax(0,1fr)_minmax(5rem,auto)_minmax(5rem,auto)_auto_auto]">
            <div className="min-w-0">
                <p className="font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-100">
                    {rule.title}
                </p>
                <TagList tags={rule.tags} />
            </div>
            <p className="min-w-0 sm:row-start-2 lg:row-start-auto">
                {formatRoutineWeekdays(rule.weekdays)}
            </p>
            <p className="min-w-0 tabular-nums sm:col-start-1 lg:col-start-auto">
                {formatRoutineRange(rule)}
            </p>
            <div className="sm:col-start-2 sm:row-start-1 sm:justify-self-end lg:col-start-auto lg:row-start-auto lg:justify-self-start">
                <Tag>{statusLabel(routine, today)}</Tag>
                {status === 'PAUSED' && routine.resumedOn && (
                    <p className="mt-1 text-sm tabular-nums">
                        재개 예정{' '}
                        <time dateTime={routine.resumedOn}>
                            {routine.resumedOn}
                        </time>
                    </p>
                )}
            </div>
            <div className="flex flex-wrap gap-1 sm:col-start-2 sm:row-span-2 sm:row-start-2 sm:justify-end lg:col-start-auto lg:row-span-1 lg:row-start-auto">
                <Button
                    id={detailId(id)}
                    type="button"
                    size="sm"
                    className={actionClass}
                    aria-label={`${rule.title} ${detailLabel}`}
                    aria-haspopup="dialog"
                    onClick={(event) =>
                        onOpen({ action: 'edit', id }, event.currentTarget)
                    }
                >
                    {detailLabel}
                </Button>
                {status !== 'ENDED' && (
                    <>
                        {(status !== 'PAUSED' || !routine.resumedOn) && (
                            <Button
                                type="button"
                                size="sm"
                                className={actionClass}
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
                            </Button>
                        )}
                        <Button
                            type="button"
                            size="sm"
                            className={actionClass}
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
                        </Button>
                    </>
                )}
            </div>
        </li>
    )
}

const Routines = () => {
    const today = useSeoulDate()
    const [query, setQuery] = useSearchParams()
    const tag = query.get('tag')
    const {
        data,
        error,
        mutate: refreshList,
    } = useSWR(routinesKey(tag), getRoutines)
    const { mutate } = useSWRConfig()
    const [dialog, setDialog] = useState<RoutineDialogTarget>()
    const [notice, setNotice] = useState('')
    const loadedToday = useRef(today)
    const returnFocus = useRef<
        { element: HTMLElement; fallbackId: string } | undefined
    >(undefined)

    const refreshRelated = useCallback(() => {
        void mutate(isRoutineRelatedKey)
    }, [mutate])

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
        setNotice('')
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

    const applySaved = (saved: Routine, message: string) => {
        setNotice(message)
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

    return (
        <section aria-labelledby={headingId} className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 id={headingId} tabIndex={-1}>
                    반복 루틴
                </h1>
                <Button
                    type="button"
                    variant="solid"
                    className={actionClass}
                    aria-haspopup="dialog"
                    onClick={(event) =>
                        open({ action: 'create' }, event.currentTarget)
                    }
                >
                    추가
                </Button>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="w-full min-w-0 sm:max-w-xs">
                    <TagFilter
                        value={tag}
                        onChange={(tagId) =>
                            setQuery((previous) => {
                                const next = new URLSearchParams(previous)
                                if (tagId) next.set('tag', tagId)
                                else next.delete('tag')
                                return next
                            })
                        }
                    />
                </div>
                <TagManagerButton />
            </div>
            <div
                className="[overflow-wrap:anywhere] empty:hidden"
                role="status"
            >
                {notice}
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
                        <Button
                            type="button"
                            size="sm"
                            className="mt-2"
                            onClick={() => void refreshList()}
                        >
                            다시 불러오기
                        </Button>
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
            {data && (
                <Card bodyClass="!px-4 !py-0 sm:!px-6">
                    {data.length ? (
                        <ul
                            aria-label="루틴 목록"
                            className="divide-y divide-gray-200 dark:divide-gray-700"
                        >
                            {data.map((routine) => (
                                <RoutineRow
                                    key={routine.id}
                                    routine={routine}
                                    today={today}
                                    onOpen={open}
                                />
                            ))}
                        </ul>
                    ) : (
                        <p className="py-6">등록한 반복 루틴이 없습니다.</p>
                    )}
                </Card>
            )}
            {dialog && (
                <RoutineDialog
                    target={dialog}
                    today={today}
                    onSaved={applySaved}
                    onRefresh={refreshRelated}
                    onClose={() => setDialog(undefined)}
                    onAfterClose={restoreFocus}
                />
            )}
        </section>
    )
}

export default Routines
