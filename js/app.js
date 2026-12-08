/**
 * ============================================
 * App Utilities — Mentari Hati
 * ============================================
 * Shared utilities: navbar generation, scroll-to-top, page init
 */

import { initAuth, loginWithGoogle, logout, getCurrentUser, initUserDropdown } from './auth.js?v=16.0';
import './golden-test.js?v=16.0';
import { APP_VERSION } from './version.js?v=16.0';

// ============================================
// NAVBAR HTML
// ============================================
export function createNavbar(activePage = '') {
    const isLoggedInCache = localStorage.getItem('userLoggedIn') === 'true';
    const cachedPhoto = localStorage.getItem('userPhotoURL') || '';
    const cachedName = (localStorage.getItem('userDisplayName') || 'User').split(' ')[0];

    return `
    <nav class="navbar" id="mainNavbar">
        <div class="nav-container">
            <a href="index.html" class="nav-brand">
                <img src="img/logo_transparent.png" class="nav-brand-logo" alt="Logo">
                <span class="nav-brand-text">Mentari Hati</span>
            </a>
            <div class="nav-links" id="navLinks">
                <a href="welcome.html" class="nav-link ${activePage === 'welcome' ? 'active' : ''}">Cara Kerja</a>
                <a href="index.html" class="nav-link ${activePage === 'home' ? 'active' : ''}">Materi</a>
                <a href="games.html" class="nav-link ${activePage === 'games' ? 'active' : ''}">Games</a>
                <a href="refleksi.html" class="nav-link ${activePage === 'refleksi' ? 'active' : ''}" id="navRefleksiLink" style="${isLoggedInCache ? '' : 'display:none;'}">Refleksi</a>
                <a href="profil.html" class="nav-link ${activePage === 'profil' ? 'active' : ''}">Profil</a>
            </div>
            <div class="nav-actions">
                <button class="nav-login-btn" id="navLoginBtn" onclick="window.__doLogin()" style="${isLoggedInCache ? 'display:none;' : 'display:flex;'}">
                    <svg viewBox="0 0 24 24" width="18" height="18">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Login
                </button>
                <div class="nav-user-menu" id="navUserMenu" style="${isLoggedInCache ? 'display:flex;' : 'display:none;'}">
                    <img class="nav-user-avatar" id="navUserAvatar" src="${cachedPhoto}" alt="" />
                    <span class="nav-user-name" id="navUserName">${cachedName}</span>
                    <svg class="nav-dropdown-arrow" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M7 10l5 5 5-5z"/>
                    </svg>
                    <div class="nav-dropdown" id="navDropdown">
                        <a href="profil.html" class="nav-dropdown-item">
                            <span>👤</span> Profil Saya
                        </a>
                        <a href="admin.html" class="nav-dropdown-item" id="navAdminDashboardLink" style="display:none;">
                            <span>📊</span> Dashboard Admin
                        </a>
                        <div class="nav-dropdown-divider"></div>
                        <button class="nav-dropdown-item nav-dropdown-logout" onclick="window.__doLogout()">
                            <span>🚪</span> Logout
                        </button>
                    </div>
                </div>
            </div>
            <button class="nav-mobile-toggle" id="navMobileToggle" aria-label="Menu">
                <span></span><span></span><span></span>
            </button>
        </div>
    </nav>`;
}

// ============================================
// BACKGROUND + ORBS
// ============================================
export function createBackground() {
    return `
    <div class="bg-canvas"></div>
    <div class="orb orb-1"></div>
    <div class="orb orb-2"></div>
    <div class="orb orb-3"></div>`;
}

// ============================================
// SCROLL TO TOP BUTTON
// ============================================
export function createScrollTopBtn() {
    return `
    <button class="scroll-top" id="scrollTop" onclick="window.scrollTo({top:0,behavior:'smooth'})">
        <svg viewBox="0 0 24 24"><path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z"/></svg>
    </button>`;
}

// ============================================
// FOOTER
// ============================================
export function createFooter(activePage = '') {
    const isAdmin = activePage === 'admin';
    const versionInfo = isAdmin
        ? `<div style="margin-top: 8px; font-size: 0.78rem; opacity: 0.7; color: var(--text-gold);">
             Mentari Hati Web Version <strong>${APP_VERSION.web}</strong> 
             &bull; Pipeline <strong>${APP_VERSION.pipeline}</strong> 
             &bull; Quiz Prompt <strong>${APP_VERSION.quizPrompt}</strong> 
             &bull; Catalog <strong>${APP_VERSION.catalog}</strong> 
             &bull; Build <strong>${APP_VERSION.build}</strong>
           </div>`
        : `<span style="font-size:0.8rem; opacity:0.8;">v${APP_VERSION.web}</span>`;

    return `
    <footer class="site-footer">
        <div class="footer-container">
            <div class="footer-brand">
                <img src="img/logo_transparent.png" class="footer-brand-logo" alt="Logo">
                <span>Mentari Hati</span>
            </div>
            <p class="footer-text">Platform Pembelajaran Islam Interaktif</p>
            <p class="footer-copyright">
                © ${new Date().getFullYear()} Mentari Hati. Semua hak cipta dilindungi.
                ${versionInfo ? `<br>${versionInfo}` : ''}
            </p>
        </div>
    </footer>`;
}

// ============================================
// PAGE INITIALIZATION
// ============================================
export function initPage(activePage = '') {
    // Inject navbar
    const navTarget = document.getElementById('navbarMount');
    if (navTarget) navTarget.innerHTML = createNavbar(activePage);

    // Inject background
    const bgTarget = document.getElementById('bgMount');
    if (bgTarget) bgTarget.innerHTML = createBackground();

    // Inject scroll-to-top
    const scrollTarget = document.getElementById('scrollTopMount');
    if (scrollTarget) scrollTarget.innerHTML = createScrollTopBtn();

    // Inject footer
    const footerTarget = document.getElementById('footerMount');
    if (footerTarget) footerTarget.innerHTML = createFooter(activePage);

    // Init auth
    initAuth();
    initUserDropdown();

    // Global login/logout handlers
    window.__doLogin = loginWithGoogle;
    window.__doLogout = logout;

    // Auto-run golden test if URL has ?runGoldenTest=true or hash is #run-test
    if (window.location.search.includes('runGoldenTest=true') || window.location.hash === '#run-test') {
        if (typeof window.runGoldenTest === 'function') {
            console.log("Auto-triggering Quiz Golden Test Suite...");
            window.runGoldenTest().catch(err => console.error("Quiz Golden test failed:", err));
        }
        if (typeof window.runGameGoldenTest === 'function') {
            console.log("Auto-triggering Game Golden Test Suite...");
            window.runGameGoldenTest().catch(err => console.error("Game Golden test failed:", err));
        }
    }

    // Scroll-to-top visibility
    window.addEventListener('scroll', () => {
        const btn = document.getElementById('scrollTop');
        if (btn) {
            btn.classList.toggle('visible', window.scrollY > 500);
        }
    });

    // Mobile nav toggle
    const mobileToggle = document.getElementById('navMobileToggle');
    const navLinks = document.getElementById('navLinks');
    if (mobileToggle && navLinks) {
        mobileToggle.addEventListener('click', () => {
            navLinks.classList.toggle('mobile-open');
            mobileToggle.classList.toggle('active');
        });
    }

    // Navbar scroll effect
    let lastScroll = 0;
    window.addEventListener('scroll', () => {
        const navbar = document.getElementById('mainNavbar');
        if (!navbar) return;
        if (window.scrollY > 60) navbar.classList.add('scrolled');
        else navbar.classList.remove('scrolled');
        lastScroll = window.scrollY;
    });
}

// ============================================
// SKELETON LOADING
// ============================================
export function createSkeletonCards(count = 5) {
    return `<div class="skeleton-grid">${Array(count).fill(`
        <div class="skeleton-card">
            <div class="skeleton-badge"></div>
            <div class="skeleton-content">
                <div class="skeleton-line" style="width:35%"></div>
                <div class="skeleton-line" style="width:90%"></div>
                <div class="skeleton-line" style="width:65%"></div>
            </div>
        </div>
    `).join('')}</div>`;
}

// ============================================
// ANDROID NATIVE BRIDGE
// ============================================
window.__updateDataFromAndroid = function() {
    localStorage.removeItem('mh_data_cache_v3');
    // Jika kita ingin menghapus cache lain yang terkait data materi, tambahkan di sini.
    // Tapi BUKAN history baca atau login.
    if (window.AndroidBridge && typeof window.AndroidBridge.toast === 'function') {
        window.AndroidBridge.toast("Memperbarui data materi...");
    } else if (window.showToast) {
        window.showToast("Memperbarui data materi...");
    }
    setTimeout(() => {
        window.location.reload();
    }, 1000);
};

// ============================================
// APP VERSION CHECKER
// ============================================
const LOCAL_APP_VERSION = APP_VERSION.web;

async function checkAppVersion() {
    try {
        const res = await fetch('version.json?t=' + Date.now());
        if (res.ok) {
            const data = await res.json();
            if (data.version && data.version !== LOCAL_APP_VERSION) {
                showUpdateBanner();
            }
        }
    } catch (e) {
        console.log("Gagal cek versi:", e);
    }
}

function showUpdateBanner() {
    const banner = document.createElement('div');
    banner.style.position = 'fixed';
    banner.style.bottom = '80px';
    banner.style.left = '50%';
    banner.style.transform = 'translateX(-50%)';
    banner.style.background = 'var(--gold-500)';
    banner.style.color = '#000';
    banner.style.padding = '12px 24px';
    banner.style.borderRadius = 'var(--radius-lg)';
    banner.style.zIndex = '9999';
    banner.style.fontWeight = '700';
    banner.style.boxShadow = '0 4px 15px rgba(0,0,0,0.3)';
    banner.innerHTML = `Versi baru tersedia <button onclick="window.location.reload(true)" style="margin-left:12px; background:#000; color:#fff; border:none; padding:6px 12px; border-radius:4px; font-weight:bold; cursor:pointer;">Perbarui sekarang</button>`;
    document.body.appendChild(banner);
}

document.addEventListener('DOMContentLoaded', () => {
    checkAppVersion();
});
