import type { Tag } from '@/services/TagService'
import TagBadge from './TagBadge'

const TagList = ({ tags }: { tags: Tag[] }) =>
    tags.length > 0 && (
        <ul className="flex min-w-0 flex-wrap gap-1" aria-label="태그">
            {tags.map((tag) => (
                <li key={tag.id} className="max-w-full">
                    <TagBadge tag={tag} />
                </li>
            ))}
        </ul>
    )

export default TagList
