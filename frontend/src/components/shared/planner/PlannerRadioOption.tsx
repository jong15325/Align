import { useId } from 'react'
import Radio from '@/components/ui/Radio'
import type { RadioProps } from '@/components/ui/Radio'

const PlannerRadioOption = ({
    label,
    description,
    'aria-describedby': errorId,
    ...props
}: Omit<RadioProps, 'ref' | 'children' | 'className'> & {
    label: string
    description?: string
}) => {
    const descriptionId = useId()
    const describedBy = [description && descriptionId, errorId]
        .filter(Boolean)
        .join(' ')

    return (
        <Radio
            {...props}
            aria-label={label}
            aria-describedby={describedBy || undefined}
            className="min-h-11 min-w-0 gap-1.5 rounded-lg border border-gray-200 bg-white px-2 py-1.5 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-teal-700 has-checked:border-teal-500 has-checked:bg-teal-50 has-checked:text-teal-900 sm:gap-2 sm:px-2.5 dark:border-gray-600 dark:bg-gray-800 dark:focus-within:outline-teal-300 dark:has-checked:border-teal-500 dark:has-checked:bg-teal-950 dark:has-checked:text-teal-100 [&_.radio-wrapper]:shrink-0 [&_.radio]:text-teal-700 dark:[&_.radio]:text-teal-500"
        >
            <span className="grid min-w-0 gap-0.5 leading-tight break-keep [overflow-wrap:anywhere]">
                <strong className="text-[13px]">{label}</strong>
                {description && (
                    <small
                        id={descriptionId}
                        className="text-xs font-medium text-gray-600 dark:text-gray-300"
                    >
                        {description}
                    </small>
                )}
            </span>
        </Radio>
    )
}

export default PlannerRadioOption
