import { useEffect, useState } from 'react'
import { getSeoulDate, millisUntilSeoulMidnight } from './scheduleTime'

const useSeoulDate = () => {
    const [today, setToday] = useState(getSeoulDate)

    useEffect(() => {
        let timer: number
        const refreshDate = () => {
            const current = getSeoulDate()
            setToday(current)
            window.clearTimeout(timer)
            timer = window.setTimeout(
                refreshDate,
                millisUntilSeoulMidnight(current) + 50,
            )
        }
        refreshDate()
        window.addEventListener('focus', refreshDate)
        document.addEventListener('visibilitychange', refreshDate)
        return () => {
            window.clearTimeout(timer)
            window.removeEventListener('focus', refreshDate)
            document.removeEventListener('visibilitychange', refreshDate)
        }
    }, [])

    return today
}

export default useSeoulDate
