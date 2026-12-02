import Container from '@/components/shared/Container'
import classNames from '@/utils/classNames'
import { APP_NAME } from '@/constants/app.constant'
import { PAGE_CONTAINER_GUTTER_X } from '@/constants/theme.constant'

export type FooterPageContainerType = 'gutterless' | 'contained'

type FooterProps = {
    pageContainerType: FooterPageContainerType
    className?: string
}

const FooterContent = () => {
    return (
        <div className="flex w-full flex-auto items-center justify-between max-lg:flex-col max-lg:items-start max-lg:gap-1 max-lg:text-[13px] max-lg:leading-5">
            <span>
                Copyright &copy; {`${new Date().getFullYear()}`}{' '}
                <span className="font-semibold">{`${APP_NAME}`}</span> All
                rights reserved.
            </span>
            <div className="max-lg:flex max-lg:flex-wrap max-lg:items-center">
                <a
                    className="text-gray max-lg:inline-flex max-lg:min-h-7 max-lg:items-center max-lg:whitespace-nowrap"
                    href="/#"
                    onClick={(e) => e.preventDefault()}
                >
                    Term & Conditions
                </a>
                <span className="mx-2 text-muted"> | </span>
                <a
                    className="text-gray max-lg:inline-flex max-lg:min-h-7 max-lg:items-center max-lg:whitespace-nowrap"
                    href="/#"
                    onClick={(e) => e.preventDefault()}
                >
                    Privacy & Policy
                </a>
            </div>
        </div>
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
