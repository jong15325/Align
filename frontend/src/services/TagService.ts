import ApiService from './ApiService'

export type TagColor = 'blue' | 'teal' | 'green' | 'orange' | 'pink' | 'purple'
export type Tag = { id: string; name: string; color: TagColor; version: number }

export const tagsKey = ['/tags'] as const
const tagRecordFamilies = [
    '/tasks',
    '/today',
    '/weeks',
    '/routines',
    '/occurrences',
]

export const isTagRelatedKey = (key: unknown) =>
    Array.isArray(key) && tagRecordFamilies.includes(key[0])

const tagUrl = (id: string) => '/tags/' + encodeURIComponent(id)

export const getTags = () =>
    ApiService.fetchDataWithAxios<Tag[]>({ url: '/tags', method: 'get' })

export const createTag = (name: string, color: TagColor) =>
    ApiService.fetchDataWithAxios<Tag, Pick<Tag, 'name' | 'color'>>({
        url: '/tags',
        method: 'post',
        data: { name, color },
    })

export const updateTag = (
    { id, version }: Tag,
    name: string,
    color: TagColor,
) =>
    ApiService.fetchDataWithAxios<Tag, Omit<Tag, 'id'>>({
        url: tagUrl(id),
        method: 'patch',
        data: { name, color, version },
    })

export const deleteTag = ({ id, version }: Tag) =>
    ApiService.fetchDataWithAxios<void>({
        url: tagUrl(id),
        method: 'delete',
        params: { version },
    })
