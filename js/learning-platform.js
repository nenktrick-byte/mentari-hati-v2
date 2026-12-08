/**
 * ============================================
 * Learning & Reflection Platform Module
 * ============================================
 * Handles reflections, commitments, follow-ups,
 * concept progress, weekly focus, and admin stats.
 */

import { db } from './firebase-config.js?v=16.0';
import {
    collection,
    doc,
    setDoc,
    addDoc,
    getDoc,
    getDocs,
    updateDoc,
    query,
    where,
    orderBy,
    limit,
    increment,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

// ============================================
// 18 CONCEPTS DEFINITION
// ============================================
export const CONCEPTS = {
    'berpikir': { title: 'Berpikir Sebelum Bertindak', theme: 'Berpikir' },
    'minta_masukan': { title: 'Meminta Masukan / Anti Sor-Sendiri', theme: 'Berpikir' },
    'akar_masalah': { title: 'Melihat Akar Masalah / Esensi vs Formalitas', theme: 'Berpikir' },
    'outcome_vs_aktivitas': { title: 'Outcome vs Aktivitas / Hasil Riil', theme: 'Perubahan Manusia' },
    'mengubah_manusia': { title: 'Mengubah Manusia / Dakwah Nilai', theme: 'Perubahan Manusia' },
    'behavior_gap': { title: 'Menyadari & Memperbaiki Behavior Gap', theme: 'Perubahan Manusia' },
    'akhlak': { title: 'Akhlak Mulia / Kebersihan & Kerapian', theme: 'Perubahan Manusia' },
    'delegasi': { title: 'Delegasi & Mempercayai Tim', theme: 'Kepemimpinan' },
    'evaluasi': { title: 'Evaluasi Rutin / Kontrol Kualitas', theme: 'Kepemimpinan' },
    'budaya': { title: 'Budaya Organisasi / Budaya Belajar', theme: 'Kepemimpinan' },
    'pelayanan_manusia': { title: 'Pelayanan Manusia / Menghargai Sesama', theme: 'Pelayanan' },
    'kenyamanan_jamaah': { title: 'Kenyamanan Jamaah / Pengelolaan Fasilitas', theme: 'Pelayanan' },
    'ilmu_amal': { title: 'Ilmu Menjadi Amal / Anti Jalan-Pintas', theme: 'Tadabbur & Muhasabah' },
    'muhasabah': { title: 'Muhasabah / Menilai Diri / Ingat Maut', theme: 'Tadabbur & Muhasabah' },
    'tazkiyatun_nafs': { title: 'Tazkiyatun Nafs / Pembersihan Hati', theme: 'Tadabbur & Muhasabah' },
    'amanah': { title: 'Menuntaskan Amanah / Tanggung Jawab', theme: 'Tadabbur & Muhasabah' },
    'disiplin': { title: 'Disiplin / Ketepatan Waktu / Menepati Janji', theme: 'Tadabbur & Muhasabah' },
    'ownership': { title: 'Berkarya Sebagai Pemilik', theme: 'Kepemimpinan' },
    'servant_leadership': { title: 'Kepemimpinan sebagai Pelayanan / Servant Leadership', theme: 'Kepemimpinan' }
};

// ============================================
// BEHAVIOR GAPS DEFINITION
// ============================================
export const BEHAVIOR_GAPS = [
    { situation: "Saya menyelesaikan tugas tanpa berpikir mendalam", conceptId: "berpikir" },
    { situation: "Saya mengambil keputusan tanpa meminta masukan", conceptId: "minta_masukan" },
    { situation: "Saya lebih sibuk prosedur daripada memikirkan tujuan", conceptId: "outcome_vs_aktivitas" },
    { situation: "Saya jarang mengevaluasi hasil pekerjaan", conceptId: "evaluasi" },
    { situation: "Saya sering menunda pekerjaan penting", conceptId: "disiplin" },
    { situation: "Saya jarang membaca ulang materi setelah CFM", conceptId: "ilmu_amal" },
    { situation: "Saya bekerja seperti pegawai, bukan pemilik", conceptId: "ownership" },
    { situation: "Saya kurang memikirkan kenyamanan jamaah", conceptId: "kenyamanan_jamaah" },
    { situation: "Saya belum konsisten menjaga kebersihan/kerapian", conceptId: "akhlak" },
    { situation: "Saya mengerjakan sendiri tanpa mendelegasikan", conceptId: "delegasi" },
    { situation: "Saya menunggu instruksi padahal sebenarnya memiliki kewenangan", conceptId: "ownership" },
    { situation: "Saya takut mengambil keputusan karena khawatir disalahkan", conceptId: "ownership" },
    { situation: "Saya bertindak feodal/hierarkis dan kurang melayani tim/jamaah", conceptId: "servant_leadership" },
    { situation: "Saya kurang mendengar aspirasi dan masukan dari jamaah", conceptId: "minta_masukan" },
    { situation: "Saya tidak menindaklanjuti keluhan/masukan yang sudah saya terima", conceptId: "amanah" }
];

export const POSITIVE_CHANGES = {
    'berpikir': 'Lebih berpikir sebelum bertindak',
    'minta_masukan': 'Lebih mendengar & meminta masukan',
    'akar_masalah': 'Lebih melihat akar masalah',
    'outcome_vs_aktivitas': 'Lebih berorientasi hasil (outcome)',
    'mengubah_manusia': 'Lebih fokus mengubah manusia',
    'behavior_gap': 'Lebih sadar kesenjangan perilaku',
    'akhlak': 'Lebih bersih & rapi',
    'delegasi': 'Lebih mendelegasikan tugas',
    'evaluasi': 'Lebih evaluatif',
    'budaya': 'Lebih membangun budaya belajar',
    'pelayanan_manusia': 'Lebih melayani & menghargai sesama',
    'kenyamanan_jamaah': 'Lebih peduli kenyamanan jamaah',
    'ilmu_amal': 'Lebih mengamalkan ilmu',
    'muhasabah': 'Lebih rutin bermuhasabah',
    'tazkiyatun_nafs': 'Lebih ikhlas & bersih hati',
    'amanah': 'Lebih menjaga amanah & tanggung jawab',
    'disiplin': 'Lebih disiplin',
    'ownership': 'Lebih ownership (rasa memiliki)',
    'servant_leadership': 'Lebih melayani (servant leadership)'
};

export const COMMITMENT_TYPES_MAP = {
    'berpikir': 'Analisis & Berpikir Sebelum Bertindak',
    'minta_masukan': 'Meminta Masukan / Mendengar',
    'outcome_vs_aktivitas': 'Orientasi Hasil Nyata (Outcome)',
    'evaluasi': 'Evaluasi Hasil & Kualitas Kerja',
    'disiplin': 'Disiplin & Ketepatan Waktu',
    'ilmu_amal': 'Mempraktikkan Pemikiran YM',
    'ownership': 'Inisiatif Mandiri (Ownership)',
    'kenyamanan_jamaah': 'Pengelolaan Kenyamanan Jamaah',
    'akhlak': 'Kebersihan, Kerapian, & Akhlak',
    'delegasi': 'Pendelegasian & Pembagian Tugas',
    'budaya': 'Membangun Budaya Kerja Terbuka',
    'servant_leadership': 'Kepemimpinan Melayani (Servant)',
    'amanah': 'Penyelesaian Tanggung Jawab (Amanah)'
};

// ============================================
// FIRESTORE OPERATIONS
// ============================================

/**
 * Save user reading or listening progress
 */
export async function saveProgress(userId, fatwaId, hasRead, hasListened) {
    if (!userId || !fatwaId) return;
    const docId = `${fatwaId}__${userId}`;
    const docRef = doc(db, 'progress', docId);
    
    const updateData = {
        userId,
        fatwaId,
        lastUpdated: new Date().toISOString()
    };
    
    if (hasRead) {
        updateData.hasRead = true;
        updateData.readAt = new Date().toISOString();
    }
    if (hasListened) {
        updateData.hasListened = true;
        updateData.listenedAt = new Date().toISOString();
    }
    
    await setDoc(docRef, updateData, { merge: true });
}

/**
 * Save new reflection and commitment
 */
export async function saveReflection(userId, userName, fatwaId, materiTitle, impactLevel, situationIndex, commitmentText, favoriteInsight = "", sourceConceptIds = []) {
    if (!userId) throw new Error("Pengguna harus login.");
    
    const bgInfo = BEHAVIOR_GAPS[situationIndex];
    if (!bgInfo) throw new Error("Pilihan Behavior Gap tidak valid.");
    
    const conceptDetails = CONCEPTS[bgInfo.conceptId] || { title: bgInfo.conceptId, theme: "Lainnya" };
    
    const now = new Date();
    const followUp = new Date();
    followUp.setDate(now.getDate() + 7);
    
    const reflectionData = {
        userId,
        userName: userName || "User",
        fatwaId,
        materiTitle: materiTitle || `Materi ${fatwaId}`,
        impactLevel: parseInt(impactLevel) || 1,
        favoriteInsight: favoriteInsight || "",
        behaviorGap: {
            situation: bgInfo.situation,
            conceptId: bgInfo.conceptId,
            conceptTitle: conceptDetails.title,
            conceptTheme: conceptDetails.theme
        },
        commitment: {
            text: commitmentText,
            type: bgInfo.conceptId,
            status: "pending",
            createdAt: now.toISOString(),
            followUpAt: followUp.toISOString()
        },
        sourceConceptIds: sourceConceptIds || []
    };
    
    // Save to reflections collection
    const reflectionsCol = collection(db, 'reflections');
    const docRef = await addDoc(reflectionsCol, reflectionData);
    
    // Update user concept progress aggregate
    const progressRef = doc(db, 'user_concept_progress', userId);
    const incrementField = `concepts.${bgInfo.conceptId}`;
    await setDoc(progressRef, {
        concepts: {
            [bgInfo.conceptId]: increment(1)
        },
        lastUpdated: now.toISOString()
    }, { merge: true });
    
    return docRef.id;
}

/**
 * Get all pending commitments for a user
 */
export async function getPendingCommitments(userId) {
    if (!userId) return [];
    const q = query(
        collection(db, 'reflections'),
        where('userId', '==', userId),
        where('commitment.status', '==', 'pending')
    );
    const snapshot = await getDocs(q);
    const list = [];
    snapshot.forEach(d => {
        list.push({ id: d.id, ...d.data() });
    });
    return list;
}

/**
 * Get all completed/archived reflections for a user
 */
export async function getUserReflections(userId) {
    if (!userId) return [];
    const q = query(
        collection(db, 'reflections'),
        where('userId', '==', userId)
    );
    const snapshot = await getDocs(q);
    const list = [];
    snapshot.forEach(d => {
        list.push({ id: d.id, ...d.data() });
    });
    // Sort descending by commitment.createdAt
    list.sort((a, b) => {
        const dateA = a.commitment?.createdAt || "";
        const dateB = b.commitment?.createdAt || "";
        return dateB.localeCompare(dateA);
    });
    return list;
}

/**
 * Update commitment status with follow-up details
 */
export async function updateCommitmentFollowUp(reflectionId, success, changeLevel, changeStory, obstacle, impactOnOthers = "belum_tahu") {
    if (!reflectionId) return;
    const docRef = doc(db, 'reflections', reflectionId);
    
    const updateData = {
        'commitment.status': success ? 'completed' : 'failed',
        'commitment.completedAt': new Date().toISOString()
    };
    
    if (success) {
        updateData['commitment.changeLevel'] = parseInt(changeLevel) || 1;
        updateData['commitment.changeStory'] = changeStory || "";
        updateData['commitment.impactOnOthers'] = impactOnOthers || "belum_tahu";
        updateData['commitment.obstacle'] = "";
    } else {
        updateData['commitment.changeLevel'] = 0;
        updateData['commitment.changeStory'] = "";
        updateData['commitment.impactOnOthers'] = "belum_tahu";
        updateData['commitment.obstacle'] = obstacle || "";
    }
    
    await updateDoc(docRef, updateData);
}

/**
 * Get active weekly focus
 */
export async function getActiveWeeklyFocus() {
    const q = query(
        collection(db, 'weekly_focus'),
        where('isActive', '==', true)
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const list = [];
    snapshot.forEach(d => {
        list.push({ id: d.id, ...d.data() });
    });
    // Sort descending by startDate
    list.sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
    return list[0] || null;
}

/**
 * Set/Save weekly focus (Admin only)
 */
export async function saveWeeklyFocus(conceptId, startDate, endDate, selectedMaterials, adminEmail) {
    const conceptDetails = CONCEPTS[conceptId];
    if (!conceptDetails) throw new Error("Konsep tidak valid.");
    
    // First deactivate any currently active weekly focus
    const activeQ = query(collection(db, 'weekly_focus'), where('isActive', '==', true));
    const activeSnap = await getDocs(activeQ);
    for (const docSnap of activeSnap.docs) {
        await updateDoc(doc(db, 'weekly_focus', docSnap.id), { isActive: false });
    }
    
    // Create new weekly focus
    const newFocus = {
        conceptId,
        conceptTitle: conceptDetails.title,
        conceptTheme: conceptDetails.theme,
        startDate,
        endDate,
        selectedMaterials: selectedMaterials.map(id => parseInt(id)),
        isActive: true,
        createdBy: adminEmail,
        createdAt: new Date().toISOString()
    };
    
    await addDoc(collection(db, 'weekly_focus'), newFocus);
}

/**
 * Get user's concept progress map
 */
export async function getUserConceptProgress(userId) {
    if (!userId) return {};
    const docRef = doc(db, 'user_concept_progress', userId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return {};
    return docSnap.data().concepts || {};
}

/**
 * Get user ownership journey level
 */
export async function getUserOwnershipJourney(userId) {
    if (!userId) return { level: 1, history: [] };
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return { level: 1, history: [] };
    
    const journey = docSnap.data().ownershipJourney;
    if (journey) {
        return {
            level: parseInt(journey.level) || 1,
            history: journey.history || []
        };
    }
    
    // Fallback if old format ownershipLevel exists
    const oldLevel = docSnap.data().ownershipLevel || 1;
    return {
        level: oldLevel,
        history: [{ level: oldLevel, date: new Date().toISOString() }]
    };
}

export async function saveUserOwnershipJourney(userId, level) {
    if (!userId) return;
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    
    let existingJourney = null;
    if (docSnap.exists()) {
        existingJourney = docSnap.data().ownershipJourney;
    }
    
    const now = new Date().toISOString();
    let history = [];
    if (existingJourney && Array.isArray(existingJourney.history)) {
        history = [...existingJourney.history];
    } else if (docSnap.exists()) {
        const oldLevel = docSnap.data().ownershipLevel || 1;
        history.push({ level: oldLevel, date: now });
    }
    
    if (history.length === 0 || history[history.length - 1].level !== level) {
        history.push({ level: parseInt(level), date: now });
    }
    
    const journeyData = {
        level: parseInt(level),
        updatedAt: now,
        history: history
    };
    
    await setDoc(docRef, {
        ownershipJourney: journeyData,
        ownershipLevel: parseInt(level)
    }, { merge: true });
}

/**
 * Fetch all users for Admin Dashboard progress table
 */
export async function getAllUsersProgress() {
    // We can fetch from 'users' collection to list users, and match with reflections/progress
    const usersSnap = await getDocs(collection(db, 'users'));
    const users = [];
    usersSnap.forEach(d => {
        users.push({ email: d.id, ...d.data() });
    });
    
    // Fetch all reflections to calculate metrics per user
    const reflectionsSnap = await getDocs(collection(db, 'reflections'));
    const reflectionsByUser = {};
    reflectionsSnap.forEach(d => {
        const data = d.data();
        const email = data.userId ? data.userId.toLowerCase() : "";
        if (email) {
            if (!reflectionsByUser[email]) reflectionsByUser[email] = [];
            reflectionsByUser[email].push(data);
        }
    });
    
    // Fetch all progress to calculate materials read
    const progressSnap = await getDocs(collection(db, 'progress'));
    const progressByUser = {};
    progressSnap.forEach(d => {
        const data = d.data();
        const email = data.userId ? data.userId.toLowerCase() : "";
        if (email) {
            if (!progressByUser[email]) progressByUser[email] = [];
            progressByUser[email].push(data);
        }
    });

    // Fetch all scores to calculate quizzes completed
    const scoresSnap = await getDocs(collection(db, 'scores'));
    const scoresByUser = {};
    scoresSnap.forEach(d => {
        const data = d.data();
        const uid = data.userId;
        if (uid) {
            if (!scoresByUser[uid]) scoresByUser[uid] = [];
            scoresByUser[uid].push(data);
        }
    });
    
    return { users, reflectionsByUser, progressByUser, scoresByUser };
}

/**
 * Compile Admin Dashboard Analytics
 */
export async function getAdminStats(allowedEmails = null) {
    const reflectionsSnap = await getDocs(collection(db, 'reflections'));
    
    const behaviorGapCounts = {};
    const perubahanCounts = {};
    const impactCounts = {}; // { fatwaId: { title, countLevel3_4, total } }
    const commitmentCounts = {};
    
    const insights = [];
    const stories = [];
    
    let totalReflections = 0;
    let sudahFollowUp = 0;
    let belumFollowUp = 0;
    let completedCount = 0;
    let failedCount = 0;
    
    const impactBreakdown = {
        belum_tahu: 0,
        satu_orang: 0,
        beberapa_orang: 0
    };
    
    const conceptPerformance = {}; // { conceptId: { completed: 0, failed: 0 } }
    
    reflectionsSnap.forEach(d => {
        const r = d.data();
        const email = (r.userId || "").toLowerCase();
        if (allowedEmails && !allowedEmails.has(email)) return;
        
        // Follow-up KPIs
        if (r.commitment) {
            totalReflections++;
            if (r.commitment.status === 'pending') {
                belumFollowUp++;
            } else {
                sudahFollowUp++;
                if (r.commitment.status === 'completed') {
                    completedCount++;
                    const io = r.commitment.impactOnOthers || "belum_tahu";
                    impactBreakdown[io] = (impactBreakdown[io] || 0) + 1;
                } else if (r.commitment.status === 'failed') {
                    failedCount++;
                }
            }
            
            // Top Commitments counts normalized by category (type)
            if (r.commitment.type) {
                const type = r.commitment.type;
                commitmentCounts[type] = (commitmentCounts[type] || 0) + 1;
            } else if (r.behaviorGap && r.behaviorGap.conceptId) {
                const type = r.behaviorGap.conceptId;
                commitmentCounts[type] = (commitmentCounts[type] || 0) + 1;
            }
        }
        
        // Performance for failure analytics
        if (r.commitment && r.commitment.status !== 'pending' && r.behaviorGap) {
            const cid = r.behaviorGap.conceptId || "default";
            if (!conceptPerformance[cid]) {
                conceptPerformance[cid] = { completed: 0, failed: 0 };
            }
            if (r.commitment.status === 'completed') {
                conceptPerformance[cid].completed++;
            } else if (r.commitment.status === 'failed') {
                conceptPerformance[cid].failed++;
            }
        }
        
        // 1. Behavior Gap counts
        if (r.behaviorGap && r.behaviorGap.conceptTitle) {
            const title = r.behaviorGap.conceptTitle;
            behaviorGapCounts[title] = (behaviorGapCounts[title] || 0) + 1;
        }
        
        // 2. Perubahan counts (completed commitments with weighted points)
        if (r.commitment && r.commitment.status === 'completed' && r.behaviorGap) {
            const conceptId = r.behaviorGap.conceptId || "default";
            const positiveTitle = POSITIVE_CHANGES[conceptId] || r.behaviorGap.conceptTitle || "Lainnya";
            const points = parseInt(r.commitment.changeLevel) || 1;
            perubahanCounts[positiveTitle] = (perubahanCounts[positiveTitle] || 0) + points;
            
            // Stories with character moderation (> 20 chars)
            if (r.commitment.changeStory && r.commitment.changeStory.trim().length >= 20) {
                stories.push({
                    userName: r.userName || "User",
                    materiTitle: r.materiTitle || `Materi #${r.fatwaId}`,
                    changeStory: r.commitment.changeStory.trim(),
                    changeLevel: r.commitment.changeLevel || 1,
                    completedAt: r.commitment.completedAt || "",
                    conceptTitle: positiveTitle
                });
            }
        }
        
        // 3. Impact Level per material
        if (r.fatwaId && r.materiTitle) {
            const fid = r.fatwaId;
            if (!impactCounts[fid]) {
                impactCounts[fid] = { title: r.materiTitle, highImpactCount: 0, totalCount: 0 };
            }
            if (r.impactLevel >= 3) {
                impactCounts[fid].highImpactCount++;
            }
            impactCounts[fid].totalCount++;
        }

        // 4. Favorite Insights
        if (r.favoriteInsight && r.favoriteInsight.trim()) {
            insights.push({
                userName: r.userName || "User",
                materiTitle: r.materiTitle || `Materi #${r.fatwaId}`,
                favoriteInsight: r.favoriteInsight.trim(),
                createdAt: r.commitment?.createdAt || ""
            });
        }
    });
    
    // Sort Behavior Gaps
    const topGaps = Object.entries(behaviorGapCounts)
        .map(([title, count]) => ({ title, count }))
        .sort((a, b) => b.count - a.count);
        
    // Sort Perubahan (by weighted points descending)
    const topPerubahan = Object.entries(perubahanCounts)
        .map(([title, count]) => ({ title, count }))
        .sort((a, b) => b.count - a.count);
        
    // Normalise Commitments using COMMITMENT_TYPES_MAP
    const topCommitments = Object.entries(commitmentCounts)
        .map(([type, count]) => {
            const title = COMMITMENT_TYPES_MAP[type] || CONCEPTS[type]?.title || type;
            return { text: title, count };
        })
        .sort((a, b) => b.count - a.count);
        
    // Sort Impactful Materials
    const impactfulMaterials = Object.entries(impactCounts)
        .map(([fatwaId, data]) => ({ fatwaId, ...data }))
        .sort((a, b) => b.highImpactCount - a.highImpactCount);
        
    // Sort Insights by date descending
    insights.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    const topInsights = insights.slice(0, 15);
    
    // Sort Stories by date descending
    stories.sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
    const topStories = stories.slice(0, 10);
    
    // Failure analytics list
    const performanceList = Object.entries(conceptPerformance).map(([cid, data]) => {
        const total = data.completed + data.failed;
        const failureRate = total > 0 ? Math.round((data.failed / total) * 100) : 0;
        const conceptDetails = CONCEPTS[cid] || { title: cid };
        return {
            conceptId: cid,
            conceptTitle: conceptDetails.title,
            completed: data.completed,
            failed: data.failed,
            total,
            failureRate
        };
    })
    .filter(p => p.total > 0)
    .sort((a, b) => b.failureRate - a.failureRate || b.failed - a.failed);
        
    // Auto recommendation logic
    let autoRecommendation = {
        theme: "Belum ada data",
        reason: "Belum ada data refleksi masuk untuk dianalisis."
    };
    
    if (topGaps.length > 0) {
        const topGap = topGaps[0];
        const difficultConcepts = performanceList.filter(p => p.failureRate >= 30);
        
        if (difficultConcepts.length > 0) {
            const topDifficult = difficultConcepts[0];
            autoRecommendation = {
                theme: topDifficult.conceptTitle.toUpperCase(),
                reason: `Konsep ini memiliki tingkat kegagalan tertinggi (${topDifficult.failureRate}%) dari total ${topDifficult.total} evaluasi tindakan nyata, menunjukkan bahwa pengurus sangat kesulitan mempraktikkan konsep ini di lapangan.`
            };
        } else {
            // Find concept id of topGap
            const matchedConcept = Object.entries(CONCEPTS).find(([id, meta]) => meta.title === topGap.title);
            const titleUpper = topGap.title.toUpperCase();
            autoRecommendation = {
                theme: titleUpper,
                reason: `Konsep ini merupakan Behavior Gap yang paling banyak dipilih oleh pengurus (tercatat sebanyak ${topGap.count} kali dalam refleksi), menjadikannya prioritas utama untuk dibahas pada sesi pembinaan selanjutnya.`
            };
        }
    }
    
    const followUpRate = totalReflections > 0 ? Math.round((sudahFollowUp / totalReflections) * 100) : 0;
    const completedPlusFailed = completedCount + failedCount;
    const successRate = completedPlusFailed > 0 ? Math.round((completedCount / completedPlusFailed) * 100) : 0;
    const estimatedPeopleHelped = (impactBreakdown.satu_orang * 1) + (impactBreakdown.beberapa_orang * 3);
    
    return {
        topGaps,
        topPerubahan,
        topCommitments,
        impactfulMaterials,
        topInsights,
        topStories,
        recommendedTheme: autoRecommendation.theme,
        recommendedReason: autoRecommendation.reason,
        performanceList,
        kpis: {
            totalReflections,
            sudahFollowUp,
            belumFollowUp,
            completedCount,
            failedCount,
            followUpRate,
            successRate,
            estimatedPeopleHelped
        }
    };
}
