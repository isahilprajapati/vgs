import {
  collection,
  getDocs,
  onSnapshot,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { getDb } from './firebase.js';
import { formatPrice } from './price-utils.js';

const COLLECTION = 'products';

/**
 * Map Firestore document → storefront product shape
 */
export function normalizeProduct(docSnap) {
  const d = docSnap.data();
  return {
    firestoreId: docSnap.id,
    id: d.code || d.id || '',
    name: d.name || '',
    price: formatPrice(d.price ?? ''),
    description: d.description || '',
    category: d.category || '',
    image: d.image || d.imageUrl || '',
    keywords: Array.isArray(d.keywords) ? d.keywords : [],
    featured: Boolean(d.featured),
    trending: Boolean(d.trending),
    whatsappNote: d.whatsappNote || '',
  };
}

/**
 * One-time fetch from Firestore (async/await)
 */
export async function fetchProducts() {
  const db = getDb();
  const snapshot = await getDocs(collection(db, COLLECTION));
  const list = snapshot.docs.map(normalizeProduct);
  list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

/**
 * Real-time listener — updates when products change in Firestore
 */
export function subscribeToProducts(onUpdate, onError) {
  const db = getDb();
  return onSnapshot(
    collection(db, COLLECTION),
    (snapshot) => {
      const list = snapshot.docs.map(normalizeProduct);
      list.sort((a, b) => a.name.localeCompare(b.name));
      onUpdate(list);
    },
    (err) => {
      console.error('Firestore products error:', err);
      onError?.(err);
    }
  );
}
