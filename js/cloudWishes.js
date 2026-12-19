import { db } from './firebase.js';

import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const wishesRef = collection(db, 'wishes');

export async function saveCloudWish(text) {
  await addDoc(wishesRef, {
    text,
    at: new Date().toLocaleDateString('zh-CN'),
    createdAt: serverTimestamp()
  });
}

export function subscribeCloudWishes(callback) {
  const q = query(wishesRef, orderBy('createdAt', 'desc'));

  return onSnapshot(q, (snapshot) => {
    const wishes = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));

    callback(wishes);
  });
}
