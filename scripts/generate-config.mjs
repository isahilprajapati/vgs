import { writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const outPath = join(root, 'js', 'firebase-config.js');

const cfg = {
  apiKey: process.env.FIREBASE_API_KEY || '',
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.FIREBASE_APP_ID || '',
};

const content = `/** Auto-generated — do not edit. Set env vars in Vercel or .env */
export const firebaseConfig = ${JSON.stringify(cfg, null, 2)};
`;

mkdirSync(join(root, 'js'), { recursive: true });
writeFileSync(outPath, content, 'utf8');
console.log('Generated js/firebase-config.js');
