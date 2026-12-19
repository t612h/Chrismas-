
import { db } from './firebase.js';

import {
  collection,
  addDoc,
  onSnapshot,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const CLOUD_NAME = 'zzhdzr8y';
const UPLOAD_PRESET = 'christmas_upload';

const photosRef = collection(db, 'photos');

// 上傳照片到 Cloudinary，再把網址存進 Firestore
export async function uploadCloudPhoto(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('請選擇圖片檔案');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error?.message || '照片上傳失敗');
  }

  const photo = {
    url: result.secure_url,
    title: file.name.replace(/\.[^.]+$/, '').slice(0, 30) || '回憶',
    note: '',
    createdAt: serverTimestamp()
  };

  const saved = await addDoc(photosRef, photo);

  return { id: saved.id, ...photo, url: result.secure_url };
}

// 即時同步所有人的照片
export function subscribeCloudPhotos(callback) {
  return onSnapshot(photosRef, (snapshot) => {
    const photos = snapshot.docs
      .map((item) => ({
        id: item.id,
        ...item.data(),
        source: 'cloud'
      }))
      .filter((item) => item.url?.startsWith('https://'));

    callback(photos);
  });
}

// 編輯照片文字
export async function updateCloudPhotoNote(id, note) {
  await updateDoc(doc(db, 'photos', id), { note });
}

// 刪除 Firestore 中的照片紀錄
export async function deleteCloudPhotoRecord(id) {
  await deleteDoc(doc(db, 'photos', id));
}
