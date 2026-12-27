// Firebase: the same project and collection as the Kotlin app and the ZOHR LAB WEB chat widget.
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Web app config of project notifications-d1187 (public client identifiers; access is
// controlled by the project's Firestore security rules).
const firebaseConfig = {
  apiKey: 'AIzaSyC-NULo0E1WB-9DPRLQlfvlKlmoG9beAhQ',
  authDomain: 'notifications-d1187.firebaseapp.com',
  databaseURL: 'https://notifications-d1187-default-rtdb.firebaseio.com',
  projectId: 'notifications-d1187',
  storageBucket: 'notifications-d1187.firebasestorage.app',
  messagingSenderId: '237025997774',
  appId: '1:237025997774:web:834bebf387ffbdf76cb19f',
};

export const COLLECTION_MESSAGES = 'chatMessages';

export const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Keep the anonymous sign-in between launches (React Native persistence via AsyncStorage).
// getReactNativePersistence lives in Firebase's React Native build; it is not in the web typings.
function makeAuth(): FirebaseAuth.Auth {
  const rnPersistence = (FirebaseAuth as unknown as {
    getReactNativePersistence?: (s: typeof AsyncStorage) => FirebaseAuth.Persistence;
  }).getReactNativePersistence;
  try {
    return rnPersistence
      ? FirebaseAuth.initializeAuth(app, { persistence: rnPersistence(AsyncStorage) })
      : FirebaseAuth.getAuth(app);
  } catch {
    return FirebaseAuth.getAuth(app); // already initialised (fast refresh)
  }
}

export const auth: FirebaseAuth.Auth = makeAuth();
export const db: Firestore = getFirestore(app);
