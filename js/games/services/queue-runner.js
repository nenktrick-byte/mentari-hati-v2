import { GenerationPipeline } from './generation-pipeline.js?v=16.0';
import { eventBus } from '../core/event-bus.js?v=16.0';
import { EVENTS } from '../constants/events.js?v=16.0';

let _queue = [];
let _running = false;
let _currentTask = null;
const MAX_RETRIES = 3;
const RPM_DELAY = 6000; // Jeda 6 detik antar request Groq demi rate limit
const sessionId = Math.random().toString(36).substring(2, 10);

export const QueueRunner = {
    load(pendingTasks) {
        // Gabungkan tugas unik berdasarkan tipe dan ID fatwa
        const currentKeys = new Set(_queue.map(t => `${t.assetType}::${t.fatwaId}`));
        for (const task of pendingTasks) {
            const key = `${task.assetType}::${task.fatwaId}`;
            if (!currentKeys.has(key)) {
                _queue.push({
                    assetType: task.assetType,
                    fatwaId: task.fatwaId,
                    retry: 0
                });
                currentKeys.add(key);
            }
        }
        console.log(`[QueueRunner] Loaded ${pendingTasks.length} tasks. Queue size: ${_queue.length}`);
    },

    add(task) {
        const key = `${task.assetType}::${task.fatwaId}`;
        const exists = _queue.some(t => `${t.assetType}::${t.fatwaId}` === key) ||
                       (_currentTask && `${_currentTask.assetType}::${_currentTask.fatwaId}` === key);
        
        if (!exists) {
            _queue.push({
                assetType: task.assetType,
                fatwaId: task.fatwaId,
                retry: 0
            });
            console.log(`[QueueRunner] Task added: ${key}. Queue size: ${_queue.length}`);
        }
    },

    async start(onProgressCallback = null) {
        if (_running) {
            console.log('[QueueRunner] Already running.');
            return;
        }
        _running = true;
        console.log('[QueueRunner] Started processing memory queue...');
        
        while (_running && _queue.length > 0) {
            _currentTask = _queue.shift();
            const key = `${_currentTask.assetType}::${_currentTask.fatwaId}`;
            console.log(`[QueueRunner] Processing task: ${key} (Attempt ${_currentTask.retry + 1})`);
            
            if (onProgressCallback) {
                onProgressCallback({
                    status: 'processing',
                    task: _currentTask,
                    queueLength: _queue.length
                });
            }

            try {
                // Ambil data fatwa secara dinamis dari modul data.js
                const { loadFatwaData } = await import('../../data.js?v=16.0');
                const allFatwas = await loadFatwaData();
                const fatwa = allFatwas.find(f => String(f.id) === String(_currentTask.fatwaId));
                
                if (!fatwa) {
                    throw new Error(`Materi dengan ID #${_currentTask.fatwaId} tidak ditemukan.`);
                }

                // Distributed Lock Lease - dapatkan lock di database sebelum memproses
                const { AssetCatalogService } = await import('./asset-catalog-service.js?v=16.0');
                const { getCurrentUser } = await import('../../auth.js?v=16.0');
                const user = getCurrentUser ? getCurrentUser() : null;
                const lockOwner = `${user?.email || 'admin'}_${sessionId}`;
                
                const acquired = await AssetCatalogService.acquireLock(_currentTask.fatwaId, _currentTask.assetType, lockOwner);
                if (!acquired) {
                    console.warn(`[QueueRunner] Skip task ${key} - Gagal mendapatkan lock (sedang diproses oleh sesi admin lain).`);
                    if (onProgressCallback) {
                        onProgressCallback({
                            status: 'failed',
                            task: _currentTask,
                            queueLength: _queue.length,
                            error: 'Sedang diproses oleh admin lain (lock aktif).'
                        });
                    }
                    continue;
                }

                // Eksekusi pipeline generasi
                await GenerationPipeline.execute({
                    assetType: _currentTask.assetType,
                    fatwa
                });

                console.log(`[QueueRunner] Success: ${key}`);
                if (onProgressCallback) {
                    onProgressCallback({
                        status: 'success',
                        task: _currentTask,
                        queueLength: _queue.length
                    });
                }
                
                // Jeda rate limit Groq sebelum memproses item berikutnya
                if (_queue.length > 0) {
                    console.log(`[QueueRunner] Waiting ${RPM_DELAY / 1000}s for RPM safety...`);
                    await new Promise(resolve => setTimeout(resolve, RPM_DELAY));
                }
            } catch (err) {
                console.error(`[QueueRunner] Error processing task ${key}:`, err);
                _currentTask.retry += 1;
                
                if (_currentTask.retry < MAX_RETRIES) {
                    console.warn(`[QueueRunner] Retrying task ${key} in 5 seconds...`);
                    // Kembalikan ke depan antrean untuk dicoba lagi
                    _queue.unshift(_currentTask);
                    
                    if (onProgressCallback) {
                        onProgressCallback({
                            status: 'retrying',
                            task: _currentTask,
                            queueLength: _queue.length,
                            error: err.message
                        });
                    }
                    await new Promise(resolve => setTimeout(resolve, 5000));
                } else {
                    console.error(`[QueueRunner] Max retries reached for task ${key}. Dropping task.`);
                    
                    // Emit event failed
                    eventBus.emit(EVENTS.ASSET_FAILED, {
                        fatwaId: String(_currentTask.fatwaId),
                        assetType: _currentTask.assetType,
                        error: err.message || String(err)
                    });

                    if (onProgressCallback) {
                        onProgressCallback({
                            status: 'failed',
                            task: _currentTask,
                            queueLength: _queue.length,
                            error: err.message
                        });
                    }
                }
            }
        }
        
        _running = false;
        _currentTask = null;
        console.log('[QueueRunner] Processing queue finished.');
        if (onProgressCallback) {
            onProgressCallback({ status: 'idle', queueLength: 0 });
        }
    },

    stop() {
        _running = false;
        console.log('[QueueRunner] Stopped processing queue.');
    },

    isProcessing() {
        return _running;
    },

    getQueue() {
        return [..._queue];
    },

    clear() {
        _queue = [];
        console.log('[QueueRunner] Queue cleared.');
    }
};

// Daftarkan listener pada request event
eventBus.on('request.created', ({ assetType, fatwaId }) => {
    QueueRunner.add({ assetType, fatwaId });
});
