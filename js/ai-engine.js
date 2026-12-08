/**
 * ============================================
 * AI Engine (Client Bridge)
 * ============================================
 * Menghubungkan UI dengan Backend PHP untuk Asisten Belajar
 */

const API_ENDPOINT = 'api/chat.php';

/**
 * Memanggil backend AI
 * @param {string} question - Pertanyaan pengguna
 * @param {Array} context - Opsional, referensi spesifik yang sudah ada di frontend (berguna jika sedang di halaman materi)
 * @param {string|number} materiId - Opsional, ID materi untuk difokuskan (Context-Aware)
 * @returns {Promise<Object>} Respons dari server
 */
export async function askAI(question, context = [], materiId = null) {
    if (!question || !question.trim()) {
        throw new Error('Pertanyaan tidak boleh kosong.');
    }

    const payload = {
        question: question.trim(),
        context: context,
        materiId: materiId
    };

    try {
        const response = await fetch(API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();
        
        if (data.status === 'error') {
            throw new Error(data.answer || 'Terjadi kesalahan pada sistem AI.');
        }

        return data;
    } catch (err) {
        console.error('[AI Engine] Error:', err);
        throw err;
    }
}
