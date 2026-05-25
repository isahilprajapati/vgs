import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { getStorage } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { firebaseConfig } from './firebase-config.js';

let app = null;
let db = null;
let storage = null;
let auth = null;

/** Initialize Firebase app + Firestore */
export function initFirebase() {
  if (app) return { app, db, storage, auth };

  if (!firebaseConfig?.apiKey || !firebaseConfig?.projectId) {
    throw new Error('Firebase config is missing. Check js/firebase-config.js');
  }

  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  storage = getStorage(app);
  auth = getAuth(app);

  return { app, db, storage, auth };
}

export function getDb() {
  if (!db) initFirebase();
  return db;
}

export function getStorageInstance() {
  if (!storage) initFirebase();
  return storage;
}

export function getAuthInstance() {
  if (!auth) initFirebase();
  return auth;
}
