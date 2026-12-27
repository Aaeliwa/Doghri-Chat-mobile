// The ZOHR LAB WEB main project (treatment-system-85965). Only used to read the message
// presets that admins manage in the website's admin panel (collection "chatPresets").
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NAME = 'zohr-main';
const config = {
  apiKey: 'AIzaSyCuU6077BZ2IIV2QkX87qBgiiiVa-YW7MU',
  authDomain: 'treatment-system-85965.firebaseapp.com',
  projectId: 'treatment-system-85965',
  storageBucket: 'treatment-system-85965.firebasestorage.app',
  messagingSenderId: '33412640387',
  appId: '1:33412640387:web:e3d3cfcd7db7baab1e75b6',
};

export const mainApp: FirebaseApp = getApps().some((a) => a.name === NAME) ? getApp(NAME) : initializeApp(config, NAME);

function makeAuth(): FirebaseAuth.Auth {
  const rn = (FirebaseAuth as unknown as { getReactNativePersistence?: (s: typeof AsyncStorage) => FirebaseAuth.Persistence }).getReactNativePersistence;
  try {
    return rn ? FirebaseAuth.initializeAuth(mainApp, { persistence: rn(AsyncStorage) }) : FirebaseAuth.getAuth(mainApp);
  } catch {
    return FirebaseAuth.getAuth(mainApp);
  }
}
export const mainAuth: FirebaseAuth.Auth = makeAuth();
export const mainDb: Firestore = getFirestore(mainApp);
export const COLLECTION_PRESETS = 'chatPresets';
