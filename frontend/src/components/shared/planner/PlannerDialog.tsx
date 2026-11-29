import Dialog from '@/components/ui/Dialog'
import type { DialogProps } from '@/components/ui/Dialog'
import classNames from '@/components/ui/utils/classNames'

const PlannerDialog = ({
    className,
    contentClassName,
    overlayClassName,
    ...props
}: DialogProps) => (
    <Dialog
        {...props}
        className={classNames('planner-dialog', className)}
        contentClassName={classNames(
            'planner-dialog-content',
            contentClassName,
        )}
        overlayClassName={classNames(
            'planner-dialog-overlay',
            overlayClassName,
        )}
    />
)

export default PlannerDialog
