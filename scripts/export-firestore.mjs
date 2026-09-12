// Firestore veritabanını service account key ile JSON'a döker.
//
//   node scripts/export-firestore.mjs [key.json] [cikti.json]
//
// Varsayılanlar: ./serviceAccountKey.json  ->  ./firestore-export-<tarih>.json
// Alt koleksiyonlar dahil, tüm ağacı özyinelemeli gezer.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, GeoPoint, DocumentReference } from 'firebase-admin/firestore';

const keyPath = resolve(process.argv[2] ?? 'serviceAccountKey.json');
const outPath = resolve(
  process.argv[3] ?? `firestore-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
);

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

// Firestore'a özel tipleri JSON'da kaybolmayacak şekilde işaretleyerek yazar.
function encode(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(encode);
  if (value instanceof Timestamp) return { __type__: 'timestamp', value: value.toDate().toISOString() };
  if (value instanceof GeoPoint) return { __type__: 'geopoint', latitude: value.latitude, longitude: value.longitude };
  if (value instanceof DocumentReference) return { __type__: 'reference', path: value.path };
  if (Buffer.isBuffer(value)) return { __type__: 'bytes', value: value.toString('base64') };
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
}

let docCount = 0;
let phantomCount = 0;

async function dumpCollection(collectionRef) {
  // .get() sadece gerçekten var olan dokümanları döndürür. /users/{uid} gibi
  // "hayalet" parent'lar (kendi alanı yok, sadece alt koleksiyonu var) orada
  // görünmez; onları yakalamak için listDocuments() gerekiyor.
  const [snapshot, allRefs] = await Promise.all([
    collectionRef.get(),
    collectionRef.listDocuments(),
  ]);
  const dataById = new Map(snapshot.docs.map((d) => [d.id, d.data()]));

  const docs = {};
  for (const ref of allRefs) {
    const entry = {};
    if (dataById.has(ref.id)) {
      docCount++;
      entry.data = encode(dataById.get(ref.id));
    } else {
      phantomCount++;
      entry.data = null;
      entry.missing = true; // doküman yok, sadece alt koleksiyon taşıyor
    }
    if ((docCount + phantomCount) % 200 === 0) console.log(`  ${docCount + phantomCount} doküman...`);

    const subcollections = await ref.listCollections();
    if (subcollections.length) {
      entry.collections = {};
      for (const sub of subcollections) {
        entry.collections[sub.id] = await dumpCollection(sub);
      }
    }
    docs[ref.id] = entry;
  }
  return docs;
}

const root = await db.listCollections();
console.log(`Kök koleksiyonlar: ${root.map((c) => c.id).join(', ') || '(yok)'}`);

const result = {};
for (const collection of root) {
  console.log(`-> ${collection.id}`);
  result[collection.id] = await dumpCollection(collection);
}

writeFileSync(outPath, JSON.stringify({ exportedAt: new Date().toISOString(), collections: result }, null, 2));
console.log(`\nBitti: ${docCount} doküman (+${phantomCount} boş parent) -> ${outPath}`);
