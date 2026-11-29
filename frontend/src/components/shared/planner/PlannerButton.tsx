import Button from '@/components/ui/Button'
import type { ButtonProps } from '@/components/ui/Button'
import classNames from '@/components/ui/utils/classNames'
import type { PlannerTone } from './plannerTone'

const colors: Record<
    Exclude<PlannerTone, 'neutral'>,
    Record<'default' | 'plain' | 'solid', string>
> = {
    info: {
        default:
            'border-sky-200 bg-sky-50 text-sky-800 hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 hover:ring-sky-400 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-200 dark:hover:border-sky-600 dark:hover:bg-sky-900 dark:hover:text-sky-100 dark:hover:ring-sky-700',
        plain: 'text-sky-800 hover:bg-sky-50 hover:text-sky-900 dark:text-sky-200 dark:hover:bg-sky-900',
        solid: 'bg-sky-700 text-white hover:bg-sky-800 active:bg-sky-900 dark:bg-sky-700 dark:text-white',
    },
    accent: {
        default:
            'border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-300 hover:bg-teal-100 hover:text-teal-900 hover:ring-teal-400 dark:border-teal-700 dark:bg-teal-950 dark:text-teal-200 dark:hover:border-teal-600 dark:hover:bg-teal-900 dark:hover:text-teal-100 dark:hover:ring-teal-700',
        plain: 'text-teal-800 hover:bg-teal-50 hover:text-teal-900 dark:text-teal-200 dark:hover:bg-teal-900',
        solid: 'bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900 dark:bg-teal-700 dark:text-white',
    },
    success: {
        default:
            'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100 hover:text-emerald-900 hover:ring-emerald-400 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200 dark:hover:border-emerald-600 dark:hover:bg-emerald-900 dark:hover:text-emerald-100 dark:hover:ring-emerald-700',
        plain: 'text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900 dark:text-emerald-200 dark:hover:bg-emerald-900',
        solid: 'bg-emerald-700 text-white hover:bg-emerald-800 active:bg-emerald-900 dark:bg-emerald-700 dark:text-white',
    },
    warning: {
        default:
            'border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300 hover:bg-amber-100 hover:text-amber-950 hover:ring-amber-400 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200 dark:hover:border-amber-600 dark:hover:bg-amber-900 dark:hover:text-amber-100 dark:hover:ring-amber-700',
        plain: 'text-amber-900 hover:bg-amber-50 hover:text-amber-950 dark:text-amber-200 dark:hover:bg-amber-900',
        solid: 'bg-amber-300 text-amber-950 hover:bg-amber-400 active:bg-amber-500 dark:bg-amber-300 dark:text-amber-950',
    },
    danger: {
        default:
            'border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-300 hover:bg-rose-100 hover:text-rose-900 hover:ring-rose-400 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200 dark:hover:border-rose-600 dark:hover:bg-rose-900 dark:hover:text-rose-100 dark:hover:ring-rose-700',
        plain: 'text-rose-800 hover:bg-rose-50 hover:text-rose-900 dark:text-rose-200 dark:hover:bg-rose-900',
        solid: 'bg-rose-700 text-white hover:bg-rose-800 active:bg-rose-900 dark:bg-rose-700 dark:text-white',
    },
}

const PlannerButton = ({
    tone = 'neutral',
    variant = 'default',
    className,
    disabled,
    loading,
    'aria-disabled': ariaDisabled,
    ...props
}: ButtonProps & { tone?: PlannerTone }) => (
    <Button
        {...props}
        aria-disabled={ariaDisabled ?? (disabled || loading || undefined)}
        disabled={disabled}
        loading={loading}
        variant={variant}
        className={classNames(
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current',
            tone !== 'neutral' && colors[tone][variant],
            className,
        )}
    />
)

export default PlannerButton
