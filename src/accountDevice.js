import { makeDevice } from './deviceRecords.js';

export function beautyAccountDevice(user) {
  const belongs = value => typeof value === 'string' && (value === user || value.startsWith(user + ':'));
  const textKey = (key, pattern) => typeof key === 'string' && pattern.test(key);
  const faceKey = key => belongs(key) || belongs(String(key).replace(/^[a-z]+-lookbook:/, ''));
  const facePhoto = key => String(key).split('/').some(belongs);
  const checklistPhoto = key => {
    try { return belongs(JSON.parse(key)[0]); }
    catch { return false; }
  };
  const source = (name, db, store, schema, check) => ({
    name, db, store, schema, owns: check, accept: check
  });
  const hairStore = { records: { keyPath: 'id' } };
  const faceStore = { records: {}, photos: {} };
  return makeDevice({
    ownsPreference(key) {
      return typeof key === 'string' && ['beauty-stretch-catalog-v1-', 'beauty-stretch-videos-v1-', 'beauty-link-reader-v1:',
        'beauty-care-timer-v1:', 'beauty-care-saved-routines-v1:'].some(prefix =>
        key.startsWith(prefix) && belongs(key.slice(prefix.length)));
    },
    sources: [
      source('face', 'beauty-face-care-v1', 'records', faceStore, faceKey),
      source('face-photo', 'beauty-face-care-v1', 'photos', faceStore, facePhoto),
      source('hair', 'beauty-hairs-v1', 'records', hairStore, (key, value) =>
        value === undefined ? typeof key === 'string' : value.id === key && belongs(value.userId)),
      source('collection', 'beauty-hairs-copy-v1', 'items', { items: { keyPath: 'key' } }, (key, value) =>
        value === undefined ? typeof key === 'string' : value.key === key && belongs(value.data?.userId)),
      source('checklist-photo', 'hairs-checklist-photos-v1', 'photos', { photos: {} }, checklistPhoto),
      source('closet-legacy', 'beauty-hairs-legacy-v1', 'entries', { entries: { keyPath: 'id' } }, (key, value) =>
        value === undefined ? textKey(key, /^[\w-]+$/) : value.id === key && belongs(value.userId))
    ]
  });
}
