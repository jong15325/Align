import type { PlannerTone } from '@/components/shared/planner/plannerTone'
import type { ScheduleStatus } from '@/services/ScheduleService'

export const scheduleStatusBadge = {
    SCHEDULED: { tone: 'info' },
    IN_PROGRESS: { tone: 'success', dot: true },
    COMPLETED: { tone: 'success' },
    SKIPPED: { tone: 'neutral' },
} as const satisfies Record<
    ScheduleStatus,
    { tone: PlannerTone; dot?: boolean }
>
