import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useListItem } from '@floating-ui/react'
import { HiPlus } from 'react-icons/hi'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Dropdown from '@/components/ui/Dropdown'

export type GapItemKind = 'task' | 'routine'

const menuItemProps = {
    role: 'menuitem',
    tabIndex: -1,
    'aria-haspopup': 'dialog',
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            event.currentTarget.click()
        }
    },
}

const GapMenuItem = ({
    children,
    onSelect,
}: {
    children: string
    onSelect: () => void
}) => {
    const { ref } = useListItem({ label: children })
    return (
        <Dropdown.Item ref={ref} {...menuItemProps} onSelect={onSelect}>
            {children}
        </Dropdown.Item>
    )
}

const ScheduleGapActions = ({
    label,
    onOpen,
}: {
    label: string
    onOpen: (kind: GapItemKind, triggerId: string) => void
}) => {
    const triggerId = useId()
    const [menuOpen, setMenuOpen] = useState(false)

    return (
        <Dropdown
            placement="bottom-end"
            renderTitle={
                <PlannerButton
                    id={triggerId}
                    type="button"
                    size="sm"
                    tone="info"
                    className="min-h-11"
                    icon={<HiPlus aria-hidden="true" />}
                    aria-label={`${label} 추가`}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                >
                    추가
                </PlannerButton>
            }
            onOpen={setMenuOpen}
        >
            <GapMenuItem onSelect={() => onOpen('task', triggerId)}>
                할 일
            </GapMenuItem>
            <GapMenuItem onSelect={() => onOpen('routine', triggerId)}>
                반복 루틴
            </GapMenuItem>
        </Dropdown>
    )
}

export default ScheduleGapActions
