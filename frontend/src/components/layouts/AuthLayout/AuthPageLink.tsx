import { Link, useLocation } from 'react-router'
import type { ReactNode } from 'react'

type AuthPageLinkProps = {
    to: string
    prompt: string
    children: ReactNode
}

const AuthPageLink = ({ to, prompt, children }: AuthPageLinkProps) => {
    const { search } = useLocation()

    return (
        <p className="mt-6 text-center max-lg:mt-4 max-lg:flex max-lg:items-center max-lg:justify-center max-lg:gap-2 max-lg:border-t max-lg:border-gray-200 max-lg:pt-2 max-lg:dark:border-gray-700">
            <span className="lg:hidden">{prompt}</span>
            <Link
                className="font-semibold text-primary max-lg:inline-flex max-lg:min-h-11 max-lg:items-center max-lg:text-primary-deep max-lg:dark:text-primary-mild lg:underline"
                to={{ pathname: to, search }}
            >
                {children}
            </Link>
        </p>
    )
}

export default AuthPageLink
