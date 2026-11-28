import { useId, useRef, useState, Suspense, lazy } from 'react'
import { HiOutlineMenu, HiOutlineMenuAlt2 } from 'react-icons/hi'
import Drawer from '@/components/ui/Drawer'
import CloseButton from '@/components/ui/CloseButton'
import { DIR_RTL } from '@/constants/theme.constant'
import navigationConfig from '@/configs/navigation.config'
import appConfig from '@/configs/app.config'
import { useThemeStore } from '@/store/themeStore'
import { useRouteKeyStore } from '@/store/routeKeyStore'
import { useSessionUser } from '@/store/authStore'

const VerticalMenuContent = lazy(
    () => import('@/components/template/VerticalMenuContent'),
)

type MobileNavProps = {
    translationSetup?: boolean
}

const MobileNav = ({
    translationSetup = appConfig.activeNavTranslation,
}: MobileNavProps) => {
    const [isOpen, setIsOpen] = useState(false)
    const drawerTitleId = useId()
    const trigger = useRef<HTMLButtonElement>(null)
    const closeButton = useRef<HTMLButtonElement>(null)

    const handleDrawerClose = () => {
        setIsOpen(false)
    }

    const direction = useThemeStore((state) => state.direction)
    const currentRouteKey = useRouteKeyStore((state) => state.currentRouteKey)

    const userAuthority = useSessionUser((state) => state.user.authority)

    return (
        <>
            <button
                ref={trigger}
                type="button"
                className="header-action-item header-action-item-hoverable text-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                aria-label="메뉴 열기"
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                onClick={() => setIsOpen(true)}
            >
                {isOpen ? (
                    <HiOutlineMenu aria-hidden="true" />
                ) : (
                    <HiOutlineMenuAlt2 aria-hidden="true" />
                )}
            </button>
            <Drawer
                title={
                    <span className="flex items-center justify-between">
                        <span
                            id={drawerTitleId}
                            role="heading"
                            aria-level={2}
                            className="text-xl font-semibold"
                        >
                            메뉴
                        </span>
                        <CloseButton
                            ref={closeButton}
                            aria-label="메뉴 닫기"
                            className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            onClick={handleDrawerClose}
                        />
                    </span>
                }
                aria={{ labelledby: drawerTitleId, modal: true }}
                closable={false}
                isOpen={isOpen}
                className="[&_.drawer-content]:max-w-full"
                headerClass="[&>span]:w-full"
                bodyClass="p-0"
                width={330}
                placement={direction === DIR_RTL ? 'right' : 'left'}
                onAfterOpen={() => closeButton.current?.focus()}
                onAfterClose={() =>
                    trigger.current?.focus({ preventScroll: true })
                }
                onRequestClose={handleDrawerClose}
            >
                <Suspense fallback={<></>}>
                    {isOpen && (
                        <VerticalMenuContent
                            collapsed={false}
                            navigationTree={navigationConfig}
                            routeKey={currentRouteKey}
                            userAuthority={userAuthority as string[]}
                            direction={direction}
                            translationSetup={translationSetup}
                            onMenuItemClick={handleDrawerClose}
                        />
                    )}
                </Suspense>
            </Drawer>
        </>
    )
}

export default MobileNav
