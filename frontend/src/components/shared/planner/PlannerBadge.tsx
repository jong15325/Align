import Tag from '@/components/ui/Tag'
import classNames from '@/components/ui/utils/classNames'
import type { ReactNode } from 'react'
import type { PlannerTone } from './plannerTone'

const colors: Record<PlannerTone, string> = {
    neutral:
        'border-gray-200 bg-gray-100 text-gray-700 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200',
    info: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-200',
    accent: 'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950 dark:text-teal-200',
    success:
        'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200',
    warning:
        'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200',
    danger: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200',
}

const PlannerBadge = ({
    tone = 'neutral',
    dot = false,
    children,
    className,
}: {
    tone?: PlannerTone
    dot?: boolean
    children: ReactNode
    className?: string
}) => (
    <Tag
        className={classNames(
            'max-w-full gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold',
            colors[tone],
            className,
        )}
        prefix={
            dot ? (
                <span
                    aria-hidden="true"
                    className={classNames(
                        'size-1.5 shrink-0 rounded-full bg-current shadow-[0_0_5px_currentColor]',
                        tone === 'success' &&
                            'bg-emerald-500 text-emerald-400 dark:bg-emerald-400',
                    )}
                />
            ) : undefined
        }
    >
        {children}
    </Tag>
)

export default PlannerBadge
