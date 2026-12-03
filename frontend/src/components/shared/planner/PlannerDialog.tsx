import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Dialog from '@/components/ui/Dialog'
import type { DialogProps } from '@/components/ui/Dialog'
import Drawer from '@/components/ui/Drawer'
import classNames from '@/components/ui/utils/classNames'

const DialogFooterContext = createContext<HTMLDivElement | null>(null)

export const PlannerDialogActions = ({
    children,
    visible = true,
}: {
    children: ReactNode
    visible?: boolean
}) => {
    const footer = useContext(DialogFooterContext)
    return visible && footer
        ? createPortal(
              <div className="planner-dialog-actions">{children}</div>,
              footer,
          )
        : null
}

const PlannerDialog = ({
    children,
    className,
    contentClassName,
    overlayClassName,
    style,
    width,
    height,
    ...props
}: DialogProps) => {
    const [isMobile] = useState(
        () => window.matchMedia('(max-width: 639px)').matches,
    )
    const [footer, setFooter] = useState<HTMLDivElement | null>(null)
    const content = (
        <>
            <div className="planner-dialog-body">{children}</div>
            <div ref={setFooter} className="planner-dialog-footer" />
        </>
    )
    const overlay = classNames('planner-dialog-overlay', overlayClassName)

    return (
        <DialogFooterContext.Provider value={footer}>
            {isMobile ? (
                <Drawer
                    {...props}
                    placement="bottom"
                    height="92dvh"
                    className={classNames(
                        'planner-dialog-drawer',
                        className,
                        contentClassName,
                    )}
                    overlayClassName={overlay}
                    bodyClass="planner-dialog-panel"
                    style={style}
                >
                    {content}
                </Drawer>
            ) : (
                <Dialog
                    {...props}
                    width={width}
                    height={height}
                    style={style}
                    className={classNames('planner-dialog', className)}
                    contentClassName={classNames(
                        'planner-dialog-content',
                        contentClassName,
                    )}
                    overlayClassName={overlay}
                >
                    {content}
                </Dialog>
            )}
        </DialogFooterContext.Provider>
    )
}

export default PlannerDialog
