import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDNpqs-X4n6jccaT-kV6juK0_jKAXYaSsg",
  authDomain: "university-queue-system.firebaseapp.com",
  projectId: "university-queue-system",
  storageBucket: "university-queue-system.firebasestorage.app",
  messagingSenderId: "825997546786",
  appId: "1:825997546786:web:53892fad2f1172823b817b",
  measurementId: "G-TS0YJD2SZ6"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const firestore = getFirestore(app);
export const analytics = getAnalytics(app);