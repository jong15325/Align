import { NAV_ITEM_TYPE_ITEM } from '@/constants/navigation.constant'
import type { NavigationTree } from '@/@types/navigation'

const navigationConfig: NavigationTree[] = [
    { key: 'home', title: '오늘' },
    { key: 'weekly', title: '주간' },
    { key: 'tasks', title: '할 일' },
    { key: 'routines', title: '반복 루틴' },
].map(({ key, title }) => ({
    key,
    path: '/' + key,
    title,
    translateKey: '',
    icon: key,
    type: NAV_ITEM_TYPE_ITEM,
    authority: [],
    subMenu: [],
}))

export default navigationConfig
