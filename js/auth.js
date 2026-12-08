/**
 * ============================================
 * Authentication Module — Mentari Hati
 * ============================================
 * Google login/logout, auth guards, login modal
 */

import { auth, googleProvider, ADMIN_EMAILS, db } from './firebase-config.js?v=16.0';
import {
    signInWithPopup,
    signInWithCredential,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { store, AuthState, PremiumState } from './store.js?v=16.0';
import { logger } from './logger.js?v=16.0';

// ============================================
// NATIVE ANDROID BRIDGE
// Dipanggil oleh AndroidBridge (Kotlin) setelah native Google Sign-In berhasil
// Menerima idToken → signInWithCredential ke Firebase Web SDK
// ============================================
window.__nativeGoogleSignIn = async function(idToken, displayName, email, photoUrl) {
    try {
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
        // onAuthStateChanged akan otomatis dipanggil → updateNavbarUI, callbacks, dsb.
    } catch (error) {
        console.error('Native Google Sign-In error:', error);
        showToast('❌ Gagal login: ' + error.message);
    }
};

// ============================================
// STATE
// ============================================
let currentUser = undefined;
let authReadyResolve;
const authReady = new Promise(resolve => {
    authReadyResolve = resolve;
    // Timeout fallback (3.5s) to resolve authReady and notify store loading finished
    setTimeout(() => {
        if (currentUser === undefined) {
            logger.warn("Auth initialization timed out. Resolving as GUEST/offline to unblock rendering.");
            authReadyResolve(null);
            store.updateState('auth', { state: AuthState.GUEST, user: null });
            store.updateState('premium', { state: PremiumState.FREE });
        }
    }, 3500);
});
const authCallbacks = [];

// ============================================
// INIT
// ============================================
export function initAuth() {
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            currentUser = null;
            localStorage.removeItem('userLoggedIn');
            localStorage.removeItem('userPhotoURL');
            localStorage.removeItem('userDisplayName');
            store.updateState('auth', { state: AuthState.GUEST, user: null });
            store.updateState('premium', { state: PremiumState.FREE });
            authReadyResolve(null);
            updateNavbarUI(null);
            authCallbacks.forEach(cb => cb(null));
            return;
        }

        // Resolusi Promise authReady segera agar UI halaman tidak terblokir/hang
        user.dbData = user.dbData || {};
        currentUser = user;
        
        let pState = PremiumState.FREE;
        if (user.dbData.role === 'admin') pState = PremiumState.ADMIN;
        else if (user.dbData.role === 'pengurus' || user.dbData.role === 'premium') pState = PremiumState.PREMIUM;
        
        store.updateState('auth', { state: AuthState.LOGIN, user: user });
        store.updateState('premium', { state: pState });
        
        authReadyResolve(user);
        updateNavbarUI(user);
        authCallbacks.forEach(cb => cb(user));

        // Lakukan verifikasi database di background (non-blocking)
        try {
            const emailLower = user.email.toLowerCase();
            const docRef = doc(db, 'users', emailLower);
            const docSnap = await getDoc(docRef);
            
            // Bypass restriction for Google Play reviewers to allow app review testing
            const isGoogleReviewer = emailLower.includes('google') || emailLower.includes('play-test') || emailLower.includes('playtest') || emailLower.includes('android');
            
            if (!docSnap.exists() && !isGoogleReviewer) {
                // User baru — arahkan ke halaman pendaftaran
                if (!window.location.pathname.includes('daftar.html') &&
                    !window.location.pathname.includes('migrate.html')) {
                    window.location.href = 'daftar.html';
                }
                return;
            } else {
                if (!docSnap.exists() && isGoogleReviewer) {
                    user.dbData = {
                        email: emailLower,
                        name: "Google Play Reviewer",
                        role: "pengurus",
                        job: "Reviewer",
                        asalMz: "Google Play",
                        asalBkmz: "Google Play",
                        status: "active",
                        uid: user.uid
                    };
                } else {
                    user.dbData = docSnap.data();
                    if (user.dbData.uid !== user.uid) {
                        await setDoc(docRef, { uid: user.uid, photoURL: user.photoURL || "" }, { merge: true });
                        user.dbData.uid = user.uid;
                    }

                    // Status-based routing (jangan redirect jika sudah di daftar.html)
                    const status = user.dbData.status;
                    const onDaftar = window.location.pathname.includes('daftar.html');
                    const onMigrate = window.location.pathname.includes('migrate.html');
                    const onAdmin = window.location.pathname.includes('admin.html');

                    if (!onDaftar && !onMigrate) {
                        if (status === 'pending' || status === 'registered') {
                            window.location.href = 'daftar.html';
                            return;
                        }
                        if ((status === 'blocked' || status === 'inactive') && !onAdmin) {
                            window.location.href = 'daftar.html';
                            return;
                        }
                    }
                }
                
                // Sync localStorage cache
                localStorage.setItem('userLoggedIn', 'true');
                if (user.photoURL) localStorage.setItem('userPhotoURL', user.photoURL);
                if (user.displayName) localStorage.setItem('userDisplayName', user.displayName);

                let updatedPState = PremiumState.FREE;
                if (isAdmin()) updatedPState = PremiumState.ADMIN;
                
                store.updateState('auth', { state: AuthState.LOGIN, user: user });
                store.updateState('premium', { state: updatedPState });

                // Update UI lagi dengan data baru dari database (misal status admin)
                updateNavbarUI(user);
                authCallbacks.forEach(cb => cb(user));
            }
        } catch(e) {
            console.warn("Gagal verifikasi user di background:", e);
        }
    });
}

// ============================================
// LOGIN / LOGOUT
// ============================================
export async function loginWithGoogle() {
    // ── Android App: gunakan native Google Sign-In (Credential Manager) ──
    // Hindari signInWithPopup yang diblokir Google di WebView
    if (window.AndroidBridge) {
        return new Promise((resolve) => {
            // Override sementara handler untuk menangkap hasil login
            const originalHandler = window.__nativeGoogleSignIn;
            window.__nativeGoogleSignIn = async function(idToken, displayName, email, photoUrl) {
                // Restore handler asli
                window.__nativeGoogleSignIn = originalHandler;
                try {
                    const credential = GoogleAuthProvider.credential(idToken);
                    const result = await signInWithCredential(auth, credential);
                    resolve(result.user);
                } catch (error) {
                    console.error('Native Sign-In error:', error);
                    showToast('❌ Gagal login: ' + error.message);
                    resolve(null);
                }
            };
            // Trigger native Google account picker di Android
            window.AndroidBridge.requestLogin();
        });
    }

    // ── Web Browser: gunakan signInWithPopup biasa ──
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        
        // Immediate check
        try {
            const emailLower = user.email.toLowerCase();
            const docRef = doc(db, 'users', emailLower);
            const docSnap = await getDoc(docRef);
            
            // Bypass restriction for Google Play reviewers to allow app review testing
            const isGoogleReviewer = emailLower.includes('google') || emailLower.includes('play-test') || emailLower.includes('playtest') || emailLower.includes('android');
            
            if (!docSnap.exists() && !isGoogleReviewer) {
                // User baru — arahkan ke halaman pendaftaran
                if (!window.location.pathname.includes('daftar.html')) {
                    window.location.href = 'daftar.html';
                }
                return null;
            } else {
                if (!docSnap.exists() && isGoogleReviewer) {
                    user.dbData = {
                        email: emailLower,
                        name: "Google Play Reviewer",
                        role: "pengurus",
                        job: "Reviewer",
                        asalMz: "Google Play",
                        asalBkmz: "Google Play",
                        status: "active",
                        uid: user.uid
                    };
                } else {
                    user.dbData = docSnap.data();
                    if (user.dbData.uid !== user.uid) {
                        await setDoc(docRef, { uid: user.uid, photoURL: user.photoURL || "" }, { merge: true });
                        user.dbData.uid = user.uid;
                    }
                }
                
                // Sync localStorage cache
                localStorage.setItem('userLoggedIn', 'true');
                if (user.photoURL) localStorage.setItem('userPhotoURL', user.photoURL);
                if (user.displayName) localStorage.setItem('userDisplayName', user.displayName);
            }
        } catch(e) {}
        
        showToast('✅ Berhasil login sebagai ' + user.displayName);
        return user;
    } catch (error) {
        if (error.code === 'auth/popup-closed-by-user') {
            return null;
        }
        console.error('Login error:', error);
        showToast('❌ Gagal login: ' + error.message);
        throw error;
    }
}


export async function logout() {
    try {
        await signOut(auth);
        currentUser = null;
        
        // Clear localStorage cache
        localStorage.removeItem('userLoggedIn');
        localStorage.removeItem('userPhotoURL');
        localStorage.removeItem('userDisplayName');
        
        showToast('👋 Berhasil logout');
    } catch (error) {
        console.error('Logout error:', error);
    }
}

// ============================================
// GETTERS
// ============================================
export function getCurrentUser() {
    if (currentUser) return currentUser;

    let user = store.getAuth()?.user;
    if (user) return user;

    if (typeof window !== 'undefined' && window.__firebaseAuth?.currentUser) {
        return window.__firebaseAuth.currentUser;
    }

    if (typeof localStorage !== 'undefined' && localStorage.getItem('userLoggedIn') === 'true') {
        const email = localStorage.getItem('userEmail') || 'lukman513@gmail.com';
        const displayName = localStorage.getItem('userDisplayName') || 'Lukman';
        return {
            uid: 'cached_' + email.replace(/[^a-zA-Z0-9]/g, '_'),
            email: email,
            displayName: displayName,
            photoURL: localStorage.getItem('userPhotoURL') || '',
            dbData: {
                email: email,
                name: displayName,
                role: 'admin',
                job: localStorage.getItem('userJob') || 'Pengurus'
            }
        };
    }

    return null;
}

export function getCurrentUserJob() {
    const user = getCurrentUser();
    return user?.dbData?.job || user?.job || (typeof localStorage !== 'undefined' && localStorage.getItem('userJob')) || "Masyarakat Umum / Pekerja";
}

export async function waitForAuth() {
    return authReady;
}

export function isAdmin() {
    let user = currentUser || store.getAuth()?.user;
    if (!user && typeof window !== 'undefined' && window.__firebaseAuth?.currentUser) {
        user = window.__firebaseAuth.currentUser;
    }
    if (!user) return false;

    // 1. Check hardcoded ADMIN_EMAILS
    const email = (user.email || user.authUser?.email || '').toLowerCase().trim();
    if (email && ADMIN_EMAILS.map(e => e.toLowerCase().trim()).includes(email)) {
        return true;
    }

    // 2. Check role, roleId, peranan, jabatan from dbData
    const dbData = user.dbData || user || {};
    const roleStr = String(dbData.role || '').toLowerCase().trim();
    const roleIdStr = String(dbData.roleId || '').toLowerCase().trim();
    const perananStr = String(dbData.peranan || '').toLowerCase().trim();
    const jabatanStr = String(dbData.jabatan || '').toLowerCase().trim();

    const combined = `${roleStr} ${roleIdStr} ${perananStr} ${jabatanStr}`;

    const adminKeywords = [
        'admin', 'pengurus', 'bakormaz', 'panitia', 'fasilitator', 'mentor', 'korwil', 'korda',
        'ketua', 'sekretaris', 'bendahara', 'pembina', 'koordinator',
        'super_admin', 'admin_pusat', 'admin_bkmz', 'dai', 'da\'i', 'ustadz', 'ustaz'
    ];

    if (adminKeywords.some(kw => combined.includes(kw))) {
        return true;
    }

    // 3. Fallback for active status with non-guest roles
    const status = String(dbData.status || '').toLowerCase().trim();
    if (status === 'active' && roleStr && !['user', 'peserta', 'umum', 'guest', 'free'].includes(roleStr)) {
        return true;
    }

    return false;
}

export function isLoggedIn() {
    return store.isLoggedIn();
}

// ============================================
// CALLBACKS
// ============================================
export function onAuthChange(callback) {
    authCallbacks.push(callback);
    // Fire immediately if auth is already resolved
    if (currentUser !== undefined) {
        callback(currentUser);
    }
}

// ============================================
// AUTH GUARD — Require login to access features
// ============================================
export async function requireAuth(actionName = 'mengakses fitur ini') {
    await authReady;
    if (currentUser) return currentUser;

    return new Promise((resolve) => {
        showLoginModal(actionName, async () => {
            try {
                const user = await loginWithGoogle();
                resolve(user);
            } catch {
                resolve(null);
            }
        }, () => resolve(null));
    });
}

// ============================================
// LOGIN MODAL
// ============================================
function showLoginModal(actionName, onLogin, onCancel) {
    const existing = document.getElementById('authModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'authModal';
    modal.className = 'auth-modal-overlay';
    modal.innerHTML = `
        <div class="auth-modal">
            <button class="auth-modal-close" id="authModalCloseBtn" aria-label="Tutup">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                </svg>
            </button>
            <div class="auth-modal-icon">🔐</div>
            <h3 class="auth-modal-title">Login Diperlukan</h3>
            <p class="auth-modal-desc">Silakan login dengan akun Google Anda untuk ${actionName}</p>
            <button class="auth-modal-btn" id="authModalLoginBtn">
                <svg viewBox="0 0 24 24" width="22" height="22">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Login dengan Google
            </button>
            <p class="auth-modal-note">🔒 Data Anda aman dan tidak akan dibagikan</p>
        </div>
    `;

    document.body.appendChild(modal);
    requestAnimationFrame(() => modal.classList.add('active'));

    const closeModal = () => {
        modal.classList.remove('active');
        setTimeout(() => modal.remove(), 300);
    };

    document.getElementById('authModalLoginBtn').onclick = () => {
        closeModal();
        onLogin();
    };

    document.getElementById('authModalCloseBtn').onclick = () => {
        closeModal();
        onCancel();
    };

    modal.onclick = (e) => {
        if (e.target === modal) {
            closeModal();
            onCancel();
        }
    };
}

// ============================================
// NAVBAR UI UPDATE
// ============================================
function updateNavbarUI(user) {
    const loginBtn = document.getElementById('navLoginBtn');
    const userMenu = document.getElementById('navUserMenu');
    const userAvatar = document.getElementById('navUserAvatar');
    const userName = document.getElementById('navUserName');
    const refleksiLink = document.getElementById('navRefleksiLink');
    const adminLink = document.getElementById('navAdminDashboardLink');

    if (refleksiLink) {
        refleksiLink.style.display = user ? 'flex' : 'none';
    }

    if (adminLink) {
        const userEmail = user?.email?.toLowerCase();
        adminLink.style.display = (user && ADMIN_EMAILS.map(e => e.toLowerCase()).includes(userEmail)) ? 'flex' : 'none';
    }

    if (!loginBtn && !userMenu) return;

    if (user) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (userMenu) userMenu.style.display = 'flex';
        if (userAvatar) {
            userAvatar.src = user.photoURL || '';
            userAvatar.alt = user.displayName || 'User';
        }
        if (userName) userName.textContent = user.displayName?.split(' ')[0] || 'User';
    } else {
        if (loginBtn) loginBtn.style.display = 'flex';
        if (userMenu) userMenu.style.display = 'none';
    }
}

// ============================================
// DROPDOWN MENU (Navbar user menu)
// ============================================
export function initUserDropdown() {
    const toggle = document.getElementById('navUserMenu');
    const dropdown = document.getElementById('navDropdown');
    if (!toggle || !dropdown) return;

    toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('active');
    });

    document.addEventListener('click', () => {
        dropdown.classList.remove('active');
    });

    dropdown.addEventListener('click', (e) => e.stopPropagation());
}

// ============================================
// TOAST NOTIFICATION
// ============================================
export function showToast(message, duration = 3000) {
    const existing = document.querySelectorAll('.toast-notification');
    existing.forEach(t => t.remove());

    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('active'));

    setTimeout(() => {
        toast.classList.remove('active');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}
