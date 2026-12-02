import { useState } from 'react'
import { HiOutlineShare } from 'react-icons/hi2'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import type { TimedDayItem } from '@/services/ScheduleService'
import ShareScheduleDialog from './ShareScheduleDialog'

type ShareDay = {
    planDate: string
    serverNow: string
    timeline: TimedDayItem[]
}

const ShareScheduleButton = ({
    day,
    onRefreshDay,
}: {
    day?: ShareDay
    onRefreshDay: () => Promise<unknown>
}) => {
    const [open, setOpen] = useState(false)
    return (
        <>
            <PlannerButton
                type="button"
                size="sm"
                tone="info"
                disabled={!day}
                aria-haspopup="dialog"
                icon={<HiOutlineShare aria-hidden="true" />}
                onClick={() => setOpen(true)}
            >
                공유
            </PlannerButton>
            {open && day && (
                <ShareScheduleDialog
                    planDate={day.planDate}
                    serverNow={day.serverNow}
                    items={day.timeline
                        .filter((entry) => entry.planDate === day.planDate)
                        .map(({ startsAt, endsAt, title }) => ({
                            startsAt,
                            endsAt,
                            title,
                        }))}
                    onRefreshDay={onRefreshDay}
                    onClose={() => setOpen(false)}
                />
            )}
        </>
    )
}

export default ShareScheduleButton
