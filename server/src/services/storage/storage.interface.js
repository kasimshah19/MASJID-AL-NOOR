/**
 * @typedef {Object} UploadInput
 * @property {Buffer} buffer
 * @property {string} [folder]
 * @property {string} [kind]
 * @property {string} mimeType
 * @property {'public'|'private'} [visibility]
 */

/**
 * @typedef {Object} UploadResult
 * @property {string} key
 * @property {string} url Public URL when visibility === 'public', empty string when private
 * @property {number} size
 * @property {string} mimeType
 * @property {string} provider
 */

/**
 * @typedef {Object} StorageProvider
 * @property {(input: UploadInput) => Promise<UploadResult>} upload
 * @property {(key: string) => Promise<boolean>} remove Best-effort delete; never throws on missing object
 * @property {(key: string) => string} getUrl Returns public URL
 * @property {(key: string, opts?: { expiresInSeconds?: number }) => string} getSignedUrl Returns temporary signed URL for private objects
 * @property {() => boolean} isConfigured
 */

export {};
