import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAY6kAbnoIhfvEcfwQoS6cXkNzSoASwOUI",
  authDomain: "christmas-tree-27bd0.firebaseapp.com",
  projectId: "christmas-tree-27bd0",
  storageBucket: "christmas-tree-27bd0.firebasestorage.app",
  messagingSenderId: "658352528227",
  appId: "1:658352528227:web:772961734c3f7f67c89156"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
