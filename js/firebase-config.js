/**
 * ============================================
 * Firebase Configuration — Mentari Hati
 * ============================================
 * Inisialisasi Firebase App, Auth, Firestore
 * dan konfigurasi Gemini API untuk quiz generation
 */

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

// ============================================
// FIREBASE CONFIG
// ============================================
const firebaseConfig = {
    apiKey: "AIzaSyDKUJejHJ8BtP_fnIjRUOvJSCJISUTmofk",
    authDomain: "mentari-hati-c844c.firebaseapp.com",
    projectId: "mentari-hati-c844c",
    storageBucket: "mentari-hati-c844c.firebasestorage.app",
    messagingSenderId: "869454097696",
    appId: "1:869454097696:web:39fc6acd8e82c400257b45"
};

// Initialize Firebase safely to prevent duplicate initialization errors
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Cache auth and db globally on window to prevent duplicate initialization errors 
// when firebase-config.js is evaluated multiple times with different version queries
export let auth;
if (typeof window !== 'undefined' && window.__firebaseAuth) {
    auth = window.__firebaseAuth;
} else {
    auth = getAuth(app);
    if (typeof window !== 'undefined') window.__firebaseAuth = auth;
}

export let db;
if (typeof window !== 'undefined' && window.__firebaseDb) {
    db = window.__firebaseDb;
} else {
    try {
        const supportsSharedWorker = typeof window !== 'undefined' && typeof window.SharedWorker !== 'undefined';
        if (supportsSharedWorker) {
            db = initializeFirestore(app, {
                localCache: persistentLocalCache({
                    tabManager: persistentMultipleTabManager()
                })
            });
        } else {
            db = initializeFirestore(app, {
                localCache: persistentLocalCache()
            });
        }
    } catch (e) {
        console.warn("Failed to initialize Firestore with persistent cache, falling back to default getFirestore:", e);
        db = getFirestore(app);
    }
    if (typeof window !== 'undefined') window.__firebaseDb = db;
}

export const googleProvider = new GoogleAuthProvider();

// ============================================
// ADMIN CONFIGURATION
// ============================================
// Email admin untuk moderasi komentar
// Tambahkan email Google Anda di sini
export const ADMIN_EMAILS = [
    'bkmz.dki@gmail.com',
    'lukman513@gmail.com',
    'ahwaludien@gmail.com',
    'thmsgng@gmail.com',
    'ulilwisanggenie@gmail.com',
    'muhammadiqbalpb@gmail.com',
    'muchamad.mudin@gmail.com',
    'rhoesin@gmail.com',
    'guguntajudin@gmail.com',
    'budikardian@gmail.com',
    'nenktrick@gmail.com',
    'afaspusat@gmail.com',
    'firmanwahyudi3005@gmail.com',
    'rizkiubudiyawanhrp@gmail.com',
    'noorpermadi1905@gmail.com',
    'mhppelawi020407@gmail.com',
    'agushardianto87@gmail.com',
    'arpancaem@gmail.com'
];

// ============================================
// GEMINI & GROQ API CONFIGURATION
// ============================================
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_API_ENDPOINT = 'api/gemini.php';
export const GROQ_MODEL = 'llama-3.3-70b-versatile';
export const GROQ_API_ENDPOINT = 'api/groq.php';

// ============================================
// APP CONFIGURATION
// ============================================
export const APP_CONFIG = {
    APP_NAME: 'Mentari Hati',
    CSV_URL: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQT4sz0OORPYEQZEhbXGv33zR2eYXrypVhKtrqkMxOmVroY41AJV19dShfm4rGnmLQaFoYy9FzpdKC8/pub?gid=0&single=true&output=csv',
    USERS_CSV_URL: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQT4sz0OORPYEQZEhbXGv33zR2eYXrypVhKtrqkMxOmVroY41AJV19dShfm4rGnmLQaFoYy9FzpdKC8/pub?gid=1061296264&single=true&output=csv',
    ITEMS_PER_PAGE: 15,
    CACHE_DURATION: 5 * 60 * 1000, // 5 minutes
    QUIZ_QUESTIONS_COUNT: 10,
    COMMENT_COOLDOWN: 30000, // 30 seconds anti-spam
};

export default app;
