import { useState } from 'react'
import Avatar from '@/components/ui/Avatar'
import Dropdown from '@/components/ui/Dropdown'
import Notification from '@/components/ui/Notification'
import toast from '@/components/ui/toast'
import withHeaderItem from '@/utils/hoc/withHeaderItem'
import { PiUserDuotone, PiSignOutDuotone } from 'react-icons/pi'
import { useAuth } from '@/auth'

const UserProfileDropdown = () => {
    const { member, signOut } = useAuth()
    const [pending, setPending] = useState(false)

    if (!member) return null

    const handleSignOut = async () => {
        setPending(true)
        try {
            await signOut()
        } catch {
            setPending(false)
            toast.push(
                <Notification
                    type="danger"
                    title="로그아웃하지 못했습니다. 다시 시도해 주세요."
                />,
            )
        }
    }

    return (
        <Dropdown
            role="button"
            tabIndex={0}
            aria-label={member.name + ' 계정 메뉴'}
            toggleClassName="flex cursor-pointer items-center gap-2 rounded-lg p-1 focus-visible:outline-2 focus-visible:outline-primary"
            menuClass="max-w-[calc(100vw-2rem)]"
            renderTitle={
                <>
                    <Avatar size={32} icon={<PiUserDuotone />} />
                    <span className="max-w-24 truncate font-semibold sm:max-w-48">
                        {member.name}
                    </span>
                </>
            }
            placement="bottom-end"
        >
            <Dropdown.Item variant="header">
                <div className="px-3 py-2">
                    <div className="break-all font-semibold heading-text">
                        {member.name}
                    </div>
                    <div className="break-all text-sm">{member.loginId}</div>
                </div>
            </Dropdown.Item>
            <Dropdown.Item variant="divider" />
            <Dropdown.Item
                asElement="button"
                eventKey="sign-out"
                disabled={pending}
                className="w-full gap-2"
                onClick={handleSignOut}
            >
                <PiSignOutDuotone aria-hidden="true" className="text-xl" />
                <span>로그아웃</span>
            </Dropdown.Item>
        </Dropdown>
    )
}

const UserDropdown = withHeaderItem(UserProfileDropdown)

export default UserDropdown
