/**
 * Everything that needs the Firebase SDK. It is one lazy chunk, reached only through `loadCloud`, so
 * Local mode never loads it and Google mode paints the cached numbers before parsing it.
 * Never import this file, or a module it re-exports, statically from the app.
 */

export { httpsCallable } from 'firebase/functions';
export { getFirebaseFunctions } from '../lib/firebase';
export * as auth from './auth';
export * as repo from './firestore';
export * as live from './firestore-live';
export { runGoogleHandoff } from './google-handoff';
