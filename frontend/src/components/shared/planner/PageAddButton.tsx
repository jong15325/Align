import { HiPlus } from 'react-icons/hi'
import { TbPlus } from 'react-icons/tb'
import type { ButtonProps } from '@/components/ui/Button'
import PlannerButton from './PlannerButton'
import './PageAddButton.css'

type Props = Pick<ButtonProps, 'id' | 'onClick' | 'size'> & {
    label: string
    desktopLabel?: string
}

const PageAddButton = ({ label, desktopLabel, ...props }: Props) => (
    <PlannerButton
        {...props}
        type="button"
        tone="accent"
        variant="solid"
        aria-label={label}
        aria-haspopup="dialog"
        className={
            desktopLabel ? 'planner-page-add' : 'planner-page-add lg:hidden'
        }
    >
        <TbPlus
            aria-hidden="true"
            className="size-7 lg:hidden"
            strokeWidth={2.2}
        />
        {desktopLabel && (
            <span className="hidden items-center justify-center gap-1 lg:flex">
                <HiPlus aria-hidden="true" className="text-lg" />
                {desktopLabel}
            </span>
        )}
    </PlannerButton>
)

export default PageAddButton
