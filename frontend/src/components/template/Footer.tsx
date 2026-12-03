import Container from '@/components/shared/Container'
import classNames from '@/utils/classNames'
import { PAGE_CONTAINER_GUTTER_X } from '@/constants/theme.constant'

export type FooterPageContainerType = 'gutterless' | 'contained'

type FooterProps = {
    pageContainerType: FooterPageContainerType
    className?: string
}

const FooterContent = () => {
    return (
        <span className="max-lg:text-[13px] max-lg:leading-5">
            &copy; {new Date().getFullYear()}{' '}
            <span className="font-semibold">Align</span>
        </span>
    )
}

export default function Footer({
    pageContainerType = 'contained',
    className,
}: FooterProps) {
    return (
        <footer
            className={classNames(
                `footer flex flex-auto items-center h-16 ${PAGE_CONTAINER_GUTTER_X}`,
                'max-sm:px-[calc(1rem+var(--phone-column-inset))]',
                'max-lg:h-auto max-lg:flex-none max-lg:border-t max-lg:border-gray-300 max-lg:bg-gray-200 max-lg:py-3 max-lg:text-gray-600 dark:max-lg:border-gray-700 dark:max-lg:bg-gray-800 dark:max-lg:text-gray-300',
                className,
            )}
        >
            {pageContainerType === 'contained' ? (
                <Container>
                    <FooterContent />
                </Container>
            ) : (
                <FooterContent />
            )}
        </footer>
    )
}
