import type { Adapter } from '@payloadcms/plugin-cloud-storage/types'
import { getFilePrefix, buildStoragePathData } from '@payloadcms/plugin-cloud-storage/utilities'

const bucket = 'welldent-profile-photos'
function endpoint() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Supabase Storage credentials are missing.')
  return { base: url.replace(/\/$/, '') + '/storage/v1', headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}) } }
}
const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/')
async function request(path: string, init: RequestInit = {}) {
  const { base, headers } = endpoint()
  return fetch(base + path, { ...init, headers: { ...headers, ...init.headers }, cache: 'no-store' })
}
async function checked(response: Response) {
  if (!response.ok) throw new Error('Supabase Storage request failed (' + response.status + ').')
  return response
}
async function ensureBucket() {
  const existing = await request('/bucket/' + bucket)
  if (existing.ok) return
  if (existing.status !== 404 && existing.status !== 400) await checked(existing)
  const created = await request('/bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 4194304, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] }) })
  if (!created.ok) await checked(await request('/bucket/' + bucket))
}
const objectPath = (key: string) => '/object/' + bucket + '/' + encodePath(key)
async function remove(key: string) {
  const result = await request(objectPath(key), { method: 'DELETE' })
  if (result.status !== 404) await checked(result)
}
export const supabaseMediaAdapter: Adapter = ({ collection, prefix }) => ({
  name: 'supabase-media',
  handleUpload: async ({ file, storageFilePath }) => {
    await ensureBucket()
    await checked(await request(objectPath(storageFilePath), { method: 'POST', headers: { 'Content-Type': file.mimeType, 'x-upsert': 'false' }, body: new Uint8Array(file.buffer) }))
  },
  handleDelete: async ({ storageFilePath }) => remove(storageFilePath),
  deleteFile: async ({ storageFilePath }) => remove(storageFilePath),
  copyFile: async ({ from, to }) => {
    await checked(await request('/object/copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bucketId: bucket, sourceKey: from, destinationKey: to }) }))
    try { await checked(await request(objectPath(to), { method: 'HEAD' })) }
    catch (error) { await remove(to); throw error }
  },
  staticHandler: async (req, { doc, params, headers }) => {
    const docPrefix = await getFilePrefix({ collection, collectionPrefix: prefix, doc, filename: params.filename, isOriginal: params.isOriginal, req })
    const { storageFilePath } = buildStoragePathData({ collectionPrefix: prefix, docPrefix, filename: params.filename })
    const result = await request(objectPath(storageFilePath))
    if (!result.ok) return new Response(null, { status: result.status === 404 || result.status === 400 ? 404 : 502 })
    const output = new Headers(headers)
    for (const name of ['content-type', 'content-length', 'etag', 'last-modified']) {
      const value = result.headers.get(name)
      if (value) output.set(name, value)
    }
    return new Response(result.body, { status: 200, headers: output })
  },
})
