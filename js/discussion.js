/**
 * ============================================
 * Realtime Discussion / Comments Module
 * ============================================
 */
import { db, APP_CONFIG } from './firebase-config.js?v=16.0';
import { getCurrentUser, isAdmin, showToast } from './auth.js?v=16.0';
import { collection, doc, addDoc, deleteDoc, updateDoc, query, orderBy, onSnapshot, serverTimestamp, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { timeAgo } from './data.js?v=16.0';

let unsubscribe = null;
let lastCommentTime = 0;

export function initDiscussion(container, fatwaId) {
    if (!db) {
        container.innerHTML = `<div class="empty-state">Database belum terhubung.</div>`;
        return;
    }

    container.innerHTML = `
        <style>
            .dsc-header { font-size: 1.2rem; font-weight: 700; margin-bottom: 20px; display: flex; align-items: center; gap: 8px;}
            .dsc-form { margin-bottom: 30px; display: flex; gap: 12px; align-items: flex-start; }
            .dsc-avatar { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; flex-shrink: 0; background: var(--bg-secondary); }
            .dsc-input-wrap { flex: 1; }
            .dsc-input { width: 100%; min-height: 80px; resize: vertical; border-radius: var(--radius-md); }
            .dsc-submit { margin-top: 10px; }
            
            .dsc-list { display: flex; flex-direction: column; gap: 20px; }
            .dsc-item { display: flex; gap: 12px; }
            .dsc-content { flex: 1; background: var(--bg-input); padding: 16px; border-radius: 0 var(--radius-md) var(--radius-md) var(--radius-md); }
            .dsc-meta { display: flex; justify-content: space-between; margin-bottom: 8px; }
            .dsc-name { font-weight: 700; color: var(--emerald-400); font-size: 0.95rem; }
            .dsc-admin-badge { background: var(--gold-500); color: white; font-size: 0.65rem; padding: 2px 6px; border-radius: 4px; margin-left: 6px; }
            .dsc-time { font-size: 0.8rem; color: var(--text-muted); }
            .dsc-text { font-size: 0.95rem; line-height: 1.5; color: var(--text-primary); white-space: pre-wrap; word-break: break-word;}
            
            .dsc-actions { display: flex; gap: 16px; margin-top: 12px; }
            .dsc-action-btn { background: none; border: none; color: var(--text-muted); font-size: 0.85rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 4px; transition: var(--transition); }
            .dsc-action-btn:hover { color: var(--emerald-400); }
            .dsc-action-btn.active { color: #f43f5e; }
            .dsc-action-btn.delete:hover { color: #ef4444; }
        </style>

        <div class="dsc-header">💬 Diskusi & Pertanyaan</div>
        
        <div class="dsc-form">
            <img src="${getCurrentUser()?.photoURL || 'data:image/svg+xml;utf8,<svg></svg>'}" class="dsc-avatar" id="dscMyAvatar">
            <div class="dsc-input-wrap">
                <textarea id="dscInput" class="input dsc-input" placeholder="Tulis komentar atau pertanyaan Anda..."></textarea>
                <button id="dscBtn" class="btn btn-primary dsc-submit">Kirim Komentar</button>
            </div>
        </div>

        <div class="dsc-list" id="dscList">
            <div class="skeleton-line" style="width: 100%; height: 80px; margin-bottom: 10px;"></div>
            <div class="skeleton-line" style="width: 100%; height: 80px;"></div>
        </div>
    `;

    const input = container.querySelector('#dscInput');
    const btn = container.querySelector('#dscBtn');
    const list = container.querySelector('#dscList');
    const user = getCurrentUser();

    // Post Comment
    btn.addEventListener('click', async () => {
        const text = input.value.trim();
        if(!text) return;
        
        const now = Date.now();
        if(now - lastCommentTime < APP_CONFIG.COMMENT_COOLDOWN) {
            showToast("Tunggu beberapa saat sebelum mengirim lagi.");
            return;
        }

        btn.disabled = true;
        btn.textContent = "Mengirim...";

        try {
            await addDoc(collection(db, `discussions/${fatwaId}/comments`), {
                text: text,
                userId: user.uid,
                userName: user.displayName,
                userPhoto: user.photoURL,
                isAdmin: isAdmin(),
                createdAt: serverTimestamp(),
                likedBy: []
            });
            input.value = '';
            lastCommentTime = Date.now();
            showToast("Komentar terkirim");
        } catch(e) {
            console.error(e);
            showToast("Gagal mengirim komentar");
        }

        btn.disabled = false;
        btn.textContent = "Kirim Komentar";
    });

    // Realtime Listener
    if (unsubscribe) unsubscribe();
    
    const q = query(collection(db, `discussions/${fatwaId}/comments`), orderBy('createdAt', 'desc'));
    
    unsubscribe = onSnapshot(q, (snapshot) => {
        if(snapshot.empty) {
            list.innerHTML = `<div class="empty-state" style="padding: 40px 20px;">
                <div class="empty-icon">💭</div>
                <p>Belum ada diskusi. Jadilah yang pertama berkomentar!</p>
            </div>`;
            return;
        }

        let html = '';
        snapshot.forEach(docSnap => {
            const c = docSnap.data();
            const id = docSnap.id;
            const timeStr = c.createdAt ? timeAgo(c.createdAt.toDate()) : 'Baru saja';
            const likesCount = c.likedBy ? c.likedBy.length : 0;
            const hasLiked = c.likedBy && c.likedBy.includes(user.uid);
            const showDelete = isAdmin() || c.userId === user.uid;

            html += `
                <div class="dsc-item">
                    <img src="${c.userPhoto || ''}" class="dsc-avatar">
                    <div class="dsc-content">
                        <div class="dsc-meta">
                            <div>
                                <span class="dsc-name">${c.userName}</span>
                                ${c.isAdmin ? `<span class="dsc-admin-badge">Admin</span>` : ''}
                            </div>
                            <div class="dsc-time">${timeStr}</div>
                        </div>
                        <div class="dsc-text">${c.text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
                        
                        <div class="dsc-actions">
                            <button class="dsc-action-btn ${hasLiked ? 'active' : ''}" onclick="window.__toggleLike('${id}', ${hasLiked})">
                                ${hasLiked ? '❤️' : '🤍'} ${likesCount > 0 ? likesCount : 'Suka'}
                            </button>
                            ${showDelete ? `<button class="dsc-action-btn delete" onclick="window.__deleteComment('${id}')">🗑️ Hapus</button>` : ''}
                        </div>
                    </div>
                </div>
            `;
        });
        list.innerHTML = html;
    });

    // Global Handlers
    window.__toggleLike = async (commentId, currentlyLiked) => {
        try {
            const ref = doc(db, `discussions/${fatwaId}/comments`, commentId);
            if(currentlyLiked) {
                await updateDoc(ref, { likedBy: arrayRemove(user.uid) });
            } else {
                await updateDoc(ref, { likedBy: arrayUnion(user.uid) });
            }
        } catch(e) { console.error(e); }
    };

    window.__deleteComment = async (commentId) => {
        if(!confirm("Yakin ingin menghapus komentar ini?")) return;
        try {
            await deleteDoc(doc(db, `discussions/${fatwaId}/comments`, commentId));
            showToast("Komentar dihapus");
        } catch(e) { console.error(e); showToast("Gagal menghapus"); }
    };
}
