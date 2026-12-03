import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import {
    HiArrowDown,
    HiCheck,
    HiChevronLeft,
    HiChevronRight,
} from 'react-icons/hi'
import Alert from '@/components/ui/Alert'
import PageAddButton from '@/components/shared/planner/PageAddButton'
import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import Skeleton from '@/components/ui/Skeleton'
import { HEADER_HEIGHT } from '@/constants/theme.constant'
import { dayItemKey } from '@/services/ScheduleService'
import type {
    DayItem,
    NewSchedule,
    ScheduledItem,
    TimedDayItem,
} from '@/services/ScheduleService'
import { createTask } from '@/services/TaskService'
import CircularTimetable from './CircularTimetable'
import ShareScheduleButton from './shares/ShareScheduleButton'
import RoutineDialog from './routines/RoutineDialog'
import OccurrenceDialog from './schedule/OccurrenceDialog'
import ScheduleDialog from './schedule/ScheduleCreateDialog'
import type { ScheduleDialogTarget } from './schedule/ScheduleCreateDialog'
import ScheduleActions from './schedule/ScheduleActions'
import type {
    ScheduleActionHandlers,
    ScheduleActionTarget,
} from './schedule/ScheduleActions'
import type { GapItemKind } from './schedule/ScheduleGapActions'
import ScheduleTimeline from './schedule/ScheduleTimeline'
import TodayTaskActions from './schedule/TodayTaskActions'
import LinkedTasksPanel from './schedule/LinkedTasksPanel'
import TagList from './tags/TagList'
import { scheduleErrorMessage } from './schedule/scheduleErrors'
import { scheduleStatusBadge } from './schedule/scheduleStatusTone'
import {
    formatPlanDate,
    formatScheduleRange,
    formatScheduleTime,
    isScheduleDate,
    maxScheduleDate,
    minScheduleDate,
    scheduleStatusLabels,
    scheduleTime,
    shiftDate,
} from './schedule/scheduleTime'
import useDaySchedules from './schedule/useDaySchedules'
import useSeoulDate from './schedule/useSeoulDate'
import GapTaskDialog from './tasks/GapTaskDialog'
import type { MouseEvent } from 'react'

const timelineId = 'today-timeline'
const unscheduledId = 'today-unscheduled'
const remainingId = 'today-remaining'
const focusClass =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

const focusTodaySection = (hash: string) => {
    const id = hash.slice(1)
    if (id !== unscheduledId && id !== remainingId) return

    const heading = document.getElementById(id)
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'start' })
}

const jumpToSection = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

    event.preventDefault()
    const { hash } = event.currentTarget
    if (window.location.hash !== hash) {
        window.history.pushState(window.history.state, '', hash)
    }
    focusTodaySection(hash)
}

type TaskPanel = {
    id: string
    title: string
    empty: string
    items: DayItem[] | undefined
}

const EarlierPlan = ({
    entry,
    date,
}: {
    entry: TimedDayItem | ScheduledItem
    date: string
}) => (
    <>
        {entry.planDate !== date && (
            <span className="basis-full text-sm">
                {formatPlanDate(entry.planDate)} 계획
            </span>
        )}
        {entry.kind === 'ROUTINE_OCCURRENCE' &&
            entry.originalPlanDate !== entry.planDate && (
                <span className="basis-full text-sm">
                    원래 계획 날짜 {formatPlanDate(entry.originalPlanDate)}
                </span>
            )}
    </>
)

type DialogTarget =
    | ScheduleDialogTarget
    | Extract<ScheduleActionTarget, { action: 'occurrence' }>
    | { action: 'gap'; kind: GapItemKind; date: string; startsAt: string }

const Home = () => {
    const { planDate } = useParams()
    const navigate = useNavigate()
    const location = useLocation()
    const origin = location.state as {
        fromWeek?: string
        sourceDate?: string
    } | null
    const weekOrigin =
        origin?.fromWeek &&
        isScheduleDate(origin.fromWeek) &&
        origin.sourceDate &&
        isScheduleDate(origin.sourceDate)
            ? origin
            : null
    const invalidDate = planDate !== undefined && !isScheduleDate(planDate)
    const today = useSeoulDate()
    const [showCircular, setShowCircular] = useState(false)
    const [dialog, setDialog] = useState<DialogTarget>()
    const restoreFocus = useRef<{ triggerId: string; headingId: string }>(null)
    const summaryHeading = useRef<HTMLHeadingElement>(null)
    const dateHeading = useRef<HTMLHeadingElement>(null)
    const date = !invalidDate && planDate ? planDate : today
    const {
        data,
        error,
        isValidating,
        mutate,
        refreshDays,
        refreshRoutines,
        add,
        edit,
        editOccurrence,
        applyForward,
        remove,
        changeStatus,
        changeTaskCompletion,
        pendingIds,
        feedback,
        clearFeedback,
    } = useDaySchedules(date)
    const schedule = data?.timeline ?? []
    const currentEntry = data?.now
    const nextEntry = data?.next

    useEffect(() => {
        if (invalidDate) void navigate('/home', { replace: true })
    }, [invalidDate, navigate])

    useEffect(() => {
        if (weekOrigin) dateHeading.current?.focus()
    }, [location.key, weekOrigin])

    useEffect(() => {
        const focusCurrentHash = () => focusTodaySection(window.location.hash)
        focusCurrentHash()
        window.addEventListener('hashchange', focusCurrentHash)
        return () => window.removeEventListener('hashchange', focusCurrentHash)
    }, [])

    const navigateToDate = (target: string) => {
        if (!isScheduleDate(target)) return
        clearFeedback()
        void navigate(`/home/${target}`, { state: weekOrigin })
    }

    const saveSchedule = async (draft: NewSchedule) => {
        const saved = await add(draft)
        if (saved.planDate !== date) navigateToDate(saved.planDate)
    }

    const refreshCurrentDay = useCallback(() => {
        void mutate()
    }, [mutate])

    const openScheduleDialog: ScheduleActionHandlers['onOpen'] = (
        target,
        triggerId,
        headingId,
    ) => {
        restoreFocus.current = { triggerId, headingId }
        setDialog(target)
    }

    const closeScheduleDialog = () => setDialog(undefined)

    const openGapDialog = (
        kind: GapItemKind,
        startsAt: string,
        triggerId: string,
    ) => {
        restoreFocus.current = { triggerId, headingId: timelineId }
        setDialog({ action: 'gap', kind, date, startsAt })
    }

    const restoreDialogFocus = () => {
        const origin = restoreFocus.current
        restoreFocus.current = null
        if (!origin) return
        requestAnimationFrame(() => {
            const destination =
                document.getElementById(origin.triggerId) ??
                document.getElementById(origin.headingId)
            destination?.focus({ preventScroll: true })
        })
    }

    const completeCurrent = async (
        button: HTMLButtonElement,
        entry: ScheduledItem,
    ) => {
        if (pendingIds.has(dayItemKey(entry))) return
        const hadFocus = document.activeElement === button
        await changeStatus(entry, 'COMPLETED')
        if (hadFocus) {
            requestAnimationFrame(() => {
                if (
                    !button.isConnected &&
                    document.activeElement === document.body
                ) {
                    summaryHeading.current?.focus({ preventScroll: true })
                }
            })
        }
    }

    const taskPanels: TaskPanel[] = [
        {
            id: unscheduledId,
            title: '시간 미정',
            empty: '시간이 정해지지 않은 항목이 없습니다.',
            items: data?.untimed,
        },
        {
            id: remainingId,
            title: '남은 일',
            empty: '예정 시간이 지난 미완료 항목이 없습니다.',
            items: data?.remaining,
        },
    ]

    return (
        <div
            className="planner-page-add-space flex min-w-0 flex-col gap-4 sm:gap-5"
            lang="ko"
        >
            <header className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
                <h1
                    ref={dateHeading}
                    tabIndex={-1}
                    className="text-2xl font-bold sm:text-3xl"
                >
                    {formatPlanDate(date)}
                </h1>
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 lg:flex lg:flex-wrap">
                    <div
                        className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 lg:flex lg:max-w-full lg:gap-2"
                        role="group"
                        aria-label="계획 날짜 이동"
                    >
                        <PlannerButton
                            type="button"
                            size="sm"
                            className={`shrink-0 max-lg:size-11 ${focusClass}`}
                            tone="info"
                            icon={<HiChevronLeft aria-hidden="true" />}
                            disabled={date === minScheduleDate}
                            aria-label="이전 날"
                            onClick={() => navigateToDate(shiftDate(date, -1))}
                        />
                        <Input
                            type="date"
                            size="sm"
                            className="w-full min-w-0 tabular-nums font-semibold max-lg:h-11 max-lg:px-2 max-lg:text-center max-lg:[&::-webkit-date-and-time-value]:w-full max-lg:[&::-webkit-date-and-time-value]:text-center max-lg:[&::-webkit-datetime-edit]:text-center lg:w-36"
                            aria-label="선택 날짜"
                            min={minScheduleDate}
                            max={maxScheduleDate}
                            value={date}
                            onChange={(event) =>
                                navigateToDate(event.currentTarget.value)
                            }
                        />
                        <span className="sr-only" aria-live="polite">
                            {date}
                        </span>
                        <PlannerButton
                            type="button"
                            size="sm"
                            className={`shrink-0 max-lg:size-11 ${focusClass}`}
                            tone="info"
                            icon={<HiChevronRight aria-hidden="true" />}
                            disabled={date === maxScheduleDate}
                            aria-label="다음 날"
                            onClick={() => navigateToDate(shiftDate(date, 1))}
                        />
                    </div>
                    <PlannerButton
                        type="button"
                        size="sm"
                        className={`max-lg:h-11 max-lg:px-3 ${focusClass}`}
                        tone="info"
                        aria-label="오늘로 돌아가기"
                        onClick={() => {
                            clearFeedback()
                            void navigate('/home')
                        }}
                    >
                        오늘
                    </PlannerButton>
                    <PageAddButton
                        id="today-add-schedule"
                        size="sm"
                        label="일정 추가"
                        desktopLabel="추가"
                        onClick={() => {
                            restoreFocus.current = {
                                triggerId: 'today-add-schedule',
                                headingId: timelineId,
                            }
                            setDialog({ action: 'create', date })
                        }}
                    />
                    {weekOrigin && (
                        <PlannerButton
                            type="button"
                            size="sm"
                            tone="info"
                            className="max-lg:col-span-full max-lg:justify-self-start"
                            onClick={() =>
                                void navigate(
                                    '/weekly?week=' + weekOrigin.fromWeek,
                                    {
                                        state: {
                                            focusDate: weekOrigin.sourceDate,
                                        },
                                    },
                                )
                            }
                        >
                            주간으로 돌아가기
                        </PlannerButton>
                    )}
                </div>
            </header>

            {dialog?.action === 'occurrence' && (
                <OccurrenceDialog
                    key={dialog.entry.id}
                    occurrence={dialog.entry}
                    today={today}
                    onEdit={editOccurrence}
                    onApplyForward={applyForward}
                    onMissing={refreshCurrentDay}
                    onClose={closeScheduleDialog}
                    onAfterClose={restoreDialogFocus}
                />
            )}
            {dialog?.action === 'gap' && dialog.kind === 'task' && (
                <GapTaskDialog
                    planDate={dialog.date}
                    startsAt={dialog.startsAt}
                    onSaved={refreshDays}
                    onClose={closeScheduleDialog}
                    onAfterClose={restoreDialogFocus}
                />
            )}
            {dialog?.action === 'gap' && dialog.kind === 'routine' && (
                <RoutineDialog
                    target={{
                        action: 'create',
                        placement: {
                            planDate: dialog.date,
                            start: {
                                time: scheduleTime(dialog.startsAt),
                                dayOffset:
                                    dialog.startsAt.slice(0, 10) > dialog.date
                                        ? 1
                                        : 0,
                            },
                        },
                    }}
                    today={today}
                    onSaved={refreshRoutines}
                    onDeleted={refreshRoutines}
                    onRefresh={refreshRoutines}
                    onClose={closeScheduleDialog}
                    onAfterClose={restoreDialogFocus}
                />
            )}
            {dialog &&
                dialog.action !== 'occurrence' &&
                dialog.action !== 'gap' && (
                    <ScheduleDialog
                        target={dialog}
                        onAdd={saveSchedule}
                        onAddTask={async (draft) => {
                            const saved = await createTask(draft)
                            await refreshDays().catch(() => undefined)
                            if (saved.planDate && saved.planDate !== date)
                                navigateToDate(saved.planDate)
                        }}
                        onEdit={async (entry, draft, reselectAutoStart) => {
                            await edit(entry, draft, reselectAutoStart)
                        }}
                        onDelete={remove}
                        onMissing={refreshCurrentDay}
                        onClose={closeScheduleDialog}
                        onAfterClose={restoreDialogFocus}
                    />
                )}

            {date === today && (
                <section aria-labelledby="today-summary">
                    <h2
                        ref={summaryHeading}
                        id="today-summary"
                        tabIndex={-1}
                        className="sr-only"
                    >
                        지금과 다음
                    </h2>
                    <Card bodyClass="p-3 sm:p-4">
                        <dl
                            className={`grid gap-2.5 sm:gap-3 ${currentEntry ? 'sm:grid-cols-2' : ''}`}
                        >
                            {currentEntry && (
                                <div className="min-w-0 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                                    <dt>
                                        <PlannerBadge dot tone="success">
                                            지금
                                        </PlannerBadge>
                                    </dt>
                                    <dd className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span className="text-base font-bold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-50">
                                            {currentEntry.title}
                                        </span>
                                        <span className="tabular-nums">
                                            {formatScheduleRange(currentEntry)}
                                        </span>
                                        <EarlierPlan
                                            entry={currentEntry}
                                            date={date}
                                        />
                                        <PlannerButton
                                            key={currentEntry.id}
                                            type="button"
                                            size="sm"
                                            tone="success"
                                            icon={
                                                <HiCheck aria-hidden="true" />
                                            }
                                            aria-label={`${currentEntry.title} 완료`}
                                            aria-disabled={pendingIds.has(
                                                dayItemKey(currentEntry),
                                            )}
                                            onClick={(event) =>
                                                void completeCurrent(
                                                    event.currentTarget,
                                                    currentEntry,
                                                )
                                            }
                                        >
                                            완료
                                        </PlannerButton>
                                    </dd>
                                </div>
                            )}
                            <div className="min-w-0 rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 dark:border-sky-900 dark:bg-sky-950/40">
                                <dt>
                                    <PlannerBadge tone="info">
                                        다음
                                    </PlannerBadge>
                                </dt>
                                <dd className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                                    <span className="text-base font-bold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-50">
                                        {nextEntry?.title ??
                                            (data
                                                ? '예정된 다음 일정이 없습니다.'
                                                : '—')}
                                    </span>
                                    {nextEntry && (
                                        <>
                                            <span className="tabular-nums">
                                                {formatScheduleTime(
                                                    nextEntry.startsAt,
                                                    nextEntry.planDate,
                                                )}
                                            </span>
                                            <EarlierPlan
                                                entry={nextEntry}
                                                date={date}
                                            />
                                        </>
                                    )}
                                </dd>
                            </div>
                        </dl>
                    </Card>
                </section>
            )}

            <nav
                className="flex flex-wrap gap-2 xl:hidden"
                aria-label="시간표 빠른 이동"
            >
                {taskPanels.map(({ id, title, items }) => (
                    <a
                        key={id}
                        href={`#${id}`}
                        className={`button button-press-feedback inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 text-sm font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200 dark:hover:bg-sky-900/60 ${focusClass}`}
                        onClick={jumpToSection}
                    >
                        {title}
                        {items ? ` ${items.length}건` : ''}
                        <HiArrowDown aria-hidden="true" />
                    </a>
                ))}
            </nav>

            <div className="grid min-w-0 items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <section className="min-w-0" aria-labelledby={timelineId}>
                    <Card
                        header={{
                            content: (
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2
                                            id={timelineId}
                                            tabIndex={-1}
                                            className={`text-lg ${focusClass}`}
                                        >
                                            하루 시간표
                                        </h2>
                                        <ShareScheduleButton
                                            key={date}
                                            day={
                                                data?.planDate === date
                                                    ? data
                                                    : undefined
                                            }
                                            onRefreshDay={mutate}
                                        />
                                    </div>
                                    <div
                                        aria-label="시간표 보기"
                                        className="flex gap-1.5"
                                        role="group"
                                    >
                                        <PlannerButton
                                            type="button"
                                            size="sm"
                                            variant={
                                                showCircular
                                                    ? 'default'
                                                    : 'solid'
                                            }
                                            tone="info"
                                            aria-pressed={!showCircular}
                                            className={focusClass}
                                            onClick={() =>
                                                setShowCircular(false)
                                            }
                                        >
                                            목록
                                        </PlannerButton>
                                        <PlannerButton
                                            type="button"
                                            size="sm"
                                            variant={
                                                showCircular
                                                    ? 'solid'
                                                    : 'default'
                                            }
                                            tone="info"
                                            aria-pressed={showCircular}
                                            className={focusClass}
                                            onClick={() =>
                                                setShowCircular(true)
                                            }
                                        >
                                            원형
                                        </PlannerButton>
                                    </div>
                                </div>
                            ),
                        }}
                    >
                        {feedback && (
                            <div className="mb-4" role="alert">
                                <Alert type="warning" duration={0}>
                                    {feedback}
                                </Alert>
                            </div>
                        )}
                        {error && (
                            <div className="mb-4 space-y-2">
                                <div role="alert">
                                    <Alert type="danger" duration={0}>
                                        {scheduleErrorMessage(
                                            error,
                                            '일정을 불러오지 못했습니다.',
                                        )}
                                    </Alert>
                                </div>
                                <PlannerButton
                                    type="button"
                                    size="sm"
                                    tone="info"
                                    loading={isValidating}
                                    aria-disabled={isValidating}
                                    onClick={refreshCurrentDay}
                                >
                                    다시 불러오기
                                </PlannerButton>
                            </div>
                        )}
                        {!data && !error && (
                            <div role="status">
                                <span className="sr-only">
                                    일정을 불러오는 중입니다.
                                </span>
                                <Skeleton
                                    className="block"
                                    height={48}
                                    width="100%"
                                />
                            </div>
                        )}
                        {showCircular && data && (
                            <CircularTimetable
                                schedule={schedule}
                                planDate={date}
                                serverNow={data.serverNow}
                            />
                        )}
                        {data && schedule.length === 0 && (
                            <p>등록된 일정이 없습니다.</p>
                        )}
                        {showCircular && schedule.length > 0 && (
                            <h3 className="mb-4 text-base font-semibold">
                                일정 상세
                            </h3>
                        )}
                        {schedule.length > 0 && (
                            <ScheduleTimeline
                                schedule={schedule}
                                pendingIds={pendingIds}
                                headingId={timelineId}
                                onStatusChange={changeStatus}
                                onOpen={openScheduleDialog}
                                onGapOpen={openGapDialog}
                                onTaskCompletion={changeTaskCompletion}
                            />
                        )}
                    </Card>
                </section>

                <div className="grid min-w-0 gap-4 sm:gap-5">
                    {taskPanels.map(({ id, title, empty, items }) => (
                        <section
                            key={id}
                            className="min-w-0"
                            aria-labelledby={id}
                        >
                            <Card
                                bodyClass="py-3"
                                header={{
                                    content: (
                                        <h2
                                            id={id}
                                            className={`text-lg ${focusClass}`}
                                            tabIndex={-1}
                                            style={{
                                                scrollMarginTop:
                                                    HEADER_HEIGHT + 16,
                                            }}
                                        >
                                            {title}
                                        </h2>
                                    ),
                                    extra: items && (
                                        <PlannerBadge
                                            tone={
                                                items.length > 0
                                                    ? 'warning'
                                                    : 'neutral'
                                            }
                                        >
                                            {items.length}건
                                        </PlannerBadge>
                                    ),
                                }}
                            >
                                {items && items.length > 0 ? (
                                    <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                                        {items.map((entry) => (
                                            <li
                                                key={dayItemKey(entry)}
                                                className="py-2.5 first:pt-1 last:pb-1"
                                            >
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                    <p className="text-base font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-50">
                                                        {entry.title}
                                                    </p>
                                                    {entry.kind === 'TASK' ? (
                                                        <PlannerBadge
                                                            tone={
                                                                entry.completedAt
                                                                    ? 'success'
                                                                    : 'neutral'
                                                            }
                                                        >
                                                            {entry.completedAt
                                                                ? '완료'
                                                                : '미완료'}
                                                        </PlannerBadge>
                                                    ) : (
                                                        <PlannerBadge
                                                            {...scheduleStatusBadge[
                                                                entry.status
                                                            ]}
                                                        >
                                                            {
                                                                scheduleStatusLabels[
                                                                    entry.status
                                                                ]
                                                            }
                                                        </PlannerBadge>
                                                    )}
                                                </div>
                                                <TagList tags={entry.tags} />
                                                {entry.kind === 'TASK' ? (
                                                    <>
                                                        {entry.startsAt &&
                                                            entry.planDate && (
                                                                <p className="mt-0.5 tabular-nums">
                                                                    {formatScheduleRange(
                                                                        entry,
                                                                    )}
                                                                </p>
                                                            )}
                                                        <TodayTaskActions
                                                            task={entry}
                                                            pending={pendingIds.has(
                                                                dayItemKey(
                                                                    entry,
                                                                ),
                                                            )}
                                                            headingId={id}
                                                            onCompletion={
                                                                changeTaskCompletion
                                                            }
                                                        />
                                                    </>
                                                ) : (
                                                    <>
                                                        {entry.startsAt && (
                                                            <p className="mt-0.5 tabular-nums">
                                                                {formatScheduleRange(
                                                                    entry,
                                                                )}
                                                            </p>
                                                        )}
                                                        {entry.kind ===
                                                            'ROUTINE_OCCURRENCE' &&
                                                            entry.originalPlanDate !==
                                                                entry.planDate && (
                                                                <p className="text-sm">
                                                                    원래 계획
                                                                    날짜{' '}
                                                                    {formatPlanDate(
                                                                        entry.originalPlanDate,
                                                                    )}
                                                                </p>
                                                            )}
                                                        <ScheduleActions
                                                            remaining={
                                                                id ===
                                                                remainingId
                                                            }
                                                            entry={entry}
                                                            pending={pendingIds.has(
                                                                dayItemKey(
                                                                    entry,
                                                                ),
                                                            )}
                                                            headingId={id}
                                                            onStatusChange={
                                                                changeStatus
                                                            }
                                                            onOpen={
                                                                openScheduleDialog
                                                            }
                                                        />
                                                        <LinkedTasksPanel
                                                            tasks={
                                                                entry.linkedTasks
                                                            }
                                                            pendingIds={
                                                                pendingIds
                                                            }
                                                            onCompletion={
                                                                changeTaskCompletion
                                                            }
                                                        />
                                                    </>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="py-1">
                                        {items
                                            ? empty
                                            : error
                                              ? '목록을 불러오지 못했습니다.'
                                              : '목록을 불러오는 중입니다.'}
                                    </p>
                                )}
                            </Card>
                        </section>
                    ))}
                </div>
            </div>
        </div>
    )
}

export default Home
