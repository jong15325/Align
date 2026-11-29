import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { HiCheck, HiChevronDown, HiOutlinePlay } from 'react-icons/hi'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Dropdown from '@/components/ui/Dropdown'
import type {
    RoutineOccurrence,
    Schedule,
    ScheduledItem,
    ScheduleStatus,
} from '@/services/ScheduleService'

export type ScheduleAction = 'edit' | 'move' | 'delete'

export type ScheduleActionTarget =
    | { action: ScheduleAction; entry: Schedule }
    | { action: 'occurrence'; entry: RoutineOccurrence }

export type ScheduleActionHandlers = {
    onStatusChange: (
        entry: ScheduledItem,
        status: ScheduleStatus,
    ) => Promise<void>
    onOpen: (
        target: ScheduleActionTarget,
        triggerId: string,
        headingId: string,
    ) => void
}

const ScheduleActions = ({
    entry,
    pending,
    headingId,
    remaining = false,
    onStatusChange,
    onOpen,
}: ScheduleActionHandlers & {
    entry: ScheduledItem
    pending: boolean
    headingId: string
    remaining?: boolean
}) => {
    const triggerId = useId()
    const [menuOpen, setMenuOpen] = useState(false)
    const menuItemProps = {
        tabIndex: -1,
        role: 'menuitem',
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                event.currentTarget.click()
            }
        },
    }
    const scheduled = entry.status === 'SCHEDULED'
    const active = entry.status === 'IN_PROGRESS'
    const changeStatus = (
        status: ScheduleStatus,
        button?: HTMLButtonElement,
    ) => {
        if (pending) return
        const hadFocus = button && document.activeElement === button
        void onStatusChange(entry, status).then(() => {
            if (!hadFocus) return
            requestAnimationFrame(() => {
                if (
                    button.isConnected ||
                    document.activeElement !== document.body
                )
                    return
                const next =
                    document.getElementById(triggerId) ??
                    document.getElementById(headingId)
                next?.focus({ preventScroll: true })
            })
        })
    }

    return (
        <div
            className="mt-2 flex flex-wrap items-center gap-2"
            role="group"
            aria-label={`${entry.title} 조작`}
            aria-busy={pending}
        >
            {scheduled && !remaining && (
                <PlannerButton
                    type="button"
                    size="sm"
                    aria-disabled={pending}
                    tone="accent"
                    icon={<HiOutlinePlay aria-hidden="true" />}
                    aria-label={`${entry.title} 시작`}
                    onClick={(event) =>
                        changeStatus('IN_PROGRESS', event.currentTarget)
                    }
                >
                    시작
                </PlannerButton>
            )}
            {(scheduled || active) && (
                <PlannerButton
                    type="button"
                    size="sm"
                    aria-disabled={pending}
                    tone="success"
                    icon={<HiCheck aria-hidden="true" />}
                    aria-label={`${entry.title} 완료`}
                    onClick={(event) =>
                        changeStatus('COMPLETED', event.currentTarget)
                    }
                >
                    완료
                </PlannerButton>
            )}
            <Dropdown
                disabled={pending}
                renderTitle={
                    <PlannerButton
                        id={triggerId}
                        type="button"
                        size="sm"
                        tone="neutral"
                        variant="plain"
                        aria-label={`${entry.title} 더보기`}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-disabled={pending}
                        icon={<HiChevronDown aria-hidden="true" />}
                        iconAlignment="end"
                    >
                        더보기
                    </PlannerButton>
                }
                onOpen={setMenuOpen}
            >
                <Dropdown.Item
                    {...menuItemProps}
                    onSelect={() =>
                        onOpen(
                            entry.kind === 'SCHEDULE'
                                ? { action: 'edit', entry }
                                : { action: 'occurrence', entry },
                            triggerId,
                            headingId,
                        )
                    }
                >
                    편집
                </Dropdown.Item>
                {entry.kind === 'SCHEDULE' && (
                    <Dropdown.Item
                        {...menuItemProps}
                        onSelect={() =>
                            onOpen(
                                { action: 'move', entry },
                                triggerId,
                                headingId,
                            )
                        }
                    >
                        날짜 이동
                    </Dropdown.Item>
                )}
                {(scheduled || active) && (
                    <Dropdown.Item
                        {...menuItemProps}
                        className="text-rose-700 dark:text-rose-300"
                        onSelect={() => changeStatus('SKIPPED')}
                    >
                        {entry.kind === 'ROUTINE_OCCURRENCE'
                            ? '이번만 건너뛰기'
                            : '건너뛰기'}
                    </Dropdown.Item>
                )}
                {!scheduled && (
                    <Dropdown.Item
                        {...menuItemProps}
                        onSelect={() => changeStatus('SCHEDULED')}
                    >
                        예정으로 되돌리기
                    </Dropdown.Item>
                )}
                {entry.kind === 'SCHEDULE' && (
                    <Dropdown.Item
                        {...menuItemProps}
                        className="text-rose-700 dark:text-rose-300"
                        onSelect={() =>
                            onOpen(
                                { action: 'delete', entry },
                                triggerId,
                                headingId,
                            )
                        }
                    >
                        삭제
                    </Dropdown.Item>
                )}
            </Dropdown>
        </div>
    )
}

export default ScheduleActions
