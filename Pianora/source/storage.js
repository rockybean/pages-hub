import {
  createStore,
  get as read,
  set as write,
  del as remove,
  keys as list,
} from 'idb-keyval'
// Preserve the original root-hosted installation, isolate subdirectory
// installations from other Pages Hub applications on the same origin.
// A candidate uses the same origin as Pages, but never writes the live profile.
export const trial = import.meta.env?.MODE === 'candidate'
export const trialPath = './preview-1.1.2/'
export const libraryKey = trial
  ? 'pianora.preview.112.library'
  : 'pianora.library'
const db = trial ? 'pianora-preview-112' : 'pianora'
const prefix = trial
  ? db + ':'
  : location.pathname.replace(/index\.html$/, '') === '/'
    ? ''
    : 'pianora:'
const store = prefix ? createStore(db, 'library') : undefined
export const localKey = (k) => prefix + k
export const get = (k) => read(k, store)
export const set = (k, v) => write(k, v, store)
export const del = (k) => remove(k, store)
export const keys = () => list(store)
