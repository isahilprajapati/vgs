import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDocs,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';
import { getDb, getStorageInstance } from './firebase.js';
import { normalizeProduct } from './firestore.js';
import { normalizePriceForStorage } from './price-utils.js';

const COLLECTION = 'products';

export { normalizeProduct, fetchProducts, subscribeToProducts } from './firestore.js';

export function productToFirestore(payload) {
  return {
    name: payload.name?.trim() || '',
    price: normalizePriceForStorage(payload.price),
    code: payload.code?.trim() || '',
    description: payload.description?.trim() || '',
    category: payload.category || '',
    image: payload.imageUrl || payload.image || '',
    keywords: Array.isArray(payload.keywords)
      ? payload.keywords
      : String(payload.keywords || '')
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
    featured: Boolean(payload.featured),
    trending: Boolean(payload.trending),
    whatsappNote: payload.whatsappNote?.trim() || '',
  };
}

export async function addProduct(payload) {
  const db = getDb();
  const data = productToFirestore(payload);
  await addDoc(collection(db, COLLECTION), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateProduct(firestoreId, payload) {
  const db = getDb();
  const data = productToFirestore(payload);
  await updateDoc(doc(db, COLLECTION, firestoreId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteProduct(firestoreId) {
  const db = getDb();
  await deleteDoc(doc(db, COLLECTION, firestoreId));
}

/**
 * Upload image to Firebase Storage with optional progress callback (0–100).
 * @param {File} file
 * @param {string} code
 * @param {(percent: number) => void} [onProgress]
 */
export async function uploadProductImage(file, code, onProgress) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.');
  }

  const maxSizeMb = 5;
  if (file.size > maxSizeMb * 1024 * 1024) {
    throw new Error(`Image must be under ${maxSizeMb}MB.`);
  }

  const storage = getStorageInstance();
  const safeCode = (code || 'product').replace(/[^a-zA-Z0-9-_]/g, '_');
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `products/${safeCode}-${Date.now()}.${ext}`;
  const storageRef = ref(storage, path);
  const uploadTask = uploadBytesResumable(storageRef, file);

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const percent =
          snapshot.totalBytes > 0
            ? (snapshot.bytesTransferred / snapshot.totalBytes) * 100
            : 0;
        onProgress?.(Math.round(percent));
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function getProductCount() {
  const db = getDb();
  const snap = await getDocs(collection(db, COLLECTION));
  return snap.size;
}

export async function seedProducts(seedList) {
  for (const item of seedList) {
    await addProduct(item);
  }
}
