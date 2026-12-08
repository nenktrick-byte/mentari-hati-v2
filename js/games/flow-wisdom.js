import { getAllData } from '../data.js?v=16.0';
import { getCurrentUserJob } from '../auth.js?v=16.0';
import { generateFlowWisdom } from '../game-generator.js?v=16.0';

export async function initFlowWisdom(container) {
    container.innerHTML = `
        <style>
            #flowGameWrapper { display: none; width: 100%; max-width: 420px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
            #flowGame { position: relative; width: 100%; height: 460px; background: #0f172a; border-radius: 12px; overflow: hidden; border: 2px solid var(--emerald-800); box-shadow: var(--shadow-glow); }
            #flowCanvas { display: block; width: 100%; height: 100%; }
            
            .pin-overlay { width: 100%; background: rgba(15, 23, 42, 0.97); border: 1px solid var(--gold-500); border-radius: 12px; padding: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); display: none; }
            .pin-overlay.active { display: block; }
            .pin-question { font-size: 0.95rem; font-weight: 600; margin-bottom: 16px; color: #fff; line-height: 1.5; }
            .pin-question .pin-q-label { display: block; font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #60a5fa; margin-bottom: 8px; }
            .pin-options { display: flex; flex-direction: column; gap: 10px; }
            .pin-btn { background: var(--bg-input); border: 2px solid var(--border-subtle); padding: 12px 16px; border-radius: 8px; color: #fff; cursor: pointer; transition: all 0.2s; font-size: 0.85rem; font-weight: 500; text-align: left; line-height: 1.4; }
            .pin-btn:hover { background: rgba(16, 185, 129, 0.1); border-color: var(--emerald-500); transform: translateX(5px); }

            .flow-context-bar { display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 4px; flex-wrap: wrap; }
            .flow-context-tag { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; background: rgba(16,185,129,0.1); color: var(--emerald-400); border-radius: 20px; font-size: 0.7rem; font-weight: 600; }
            
            #oceanBar { position: absolute; bottom: 0; left: 0; height: 30px; width: 100%; background: linear-gradient(0deg, #1d4ed8, transparent); opacity: 0.8; pointer-events:none;}
            #flowHud { position: absolute; top: 15px; left: 15px; right: 15px; display: flex; justify-content: space-between; font-size: 0.9rem; font-weight: bold; color: rgba(255,255,255,0.9); pointer-events:none; background: rgba(0,0,0,0.4); padding: 8px 12px; border-radius: 20px; backdrop-filter: blur(4px);}
            
            .flow-loading { text-align: center; padding: 80px 20px; }
            .spinner { font-size: 4rem; animation: floatWave 2s ease-in-out infinite; margin-bottom: 24px; display:inline-block;}
            @keyframes floatWave { 0%, 100% { transform: translateY(0) rotate(-5deg); } 50% { transform: translateY(-15px) rotate(5deg); } }
            
            #flowEndScreen { position: absolute; top: 0; left:0; width:100%; height:100%; background: rgba(15, 23, 42, 0.97); display: flex; flex-direction: column; align-items:center; justify-content: center; opacity:0; pointer-events:none; transition: opacity 0.5s; padding: 30px; text-align:center; backdrop-filter: blur(8px);}
            #flowEndScreen.active { opacity: 1; pointer-events: auto; z-index: 20;}
            #flowEndIcon { font-size: 5rem; margin-bottom: 20px; filter: drop-shadow(0 0 20px rgba(255,255,255,0.2));}
            #flowEndTitle { font-size: 1.6rem; font-weight: 800; margin-bottom: 16px; line-height:1.2;}
            #flowEndDesc { font-size: 0.95rem; color: var(--text-muted); margin-bottom: 24px; line-height: 1.6; max-width: 300px;}
            .flow-end-actions { display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 260px; }
        </style>

        <div id="flowLoader" class="flow-loading">
            <div class="spinner">🌊</div>
            <h2 id="flowLoadText">Merakit Skenario...</h2>
            <p class="text-muted" style="font-size:0.95rem; margin-top:12px;">AI sedang menenun kisah kebijaksanaan untuk Anda (±10 detik)</p>
        </div>

        <div id="flowGameWrapper" style="display: none;">
            <div class="flow-context-bar" id="flowContextBar"></div>
            
            <div id="flowGame">
                <canvas id="flowCanvas" width="420" height="460"></canvas>
                <div id="oceanBar"></div>
                <div id="flowHud">
                    <span style="color:#93c5fd;">💧 Air Jernih: <span id="waterCount">0</span></span>
                    <span style="color:#fca5a5;">🔥 Lava: <span id="lavaCount">0</span></span>
                </div>
                <div id="flowEndScreen">
                    <div id="flowEndIcon">🎉</div>
                    <div id="flowEndTitle">Aliran Samudra Rida</div>
                    <div id="flowEndDesc">Penjelasan tadabbur</div>
                    <div class="flow-end-actions">
                        <button class="btn btn-primary" onclick="openGame('flow-wisdom')" style="font-size: 1rem; padding: 10px 20px;">🌊 Main Lagi</button>
                        <button class="btn btn-secondary" onclick="closeGame()" style="font-size: 0.9rem; padding: 8px 16px;">← Kembali ke Pilihan</button>
                    </div>
                </div>
            </div>
            <div id="pinUI" class="pin-overlay">
                <div class="pin-question" id="pinQ">
                    <span class="pin-q-label">📋 Studi Kasus — Pilih Tindakan Anda:</span>
                    <span id="pinQText">Skenario...</span>
                </div>
                <div class="pin-options" id="pinOpts"></div>
            </div>
        </div>
    `;

    // 1. Fetch Scenario from AI
    let allData;
    try {
        allData = await getAllData();
        if(!allData || allData.length === 0) throw new Error("Data fatwa kosong. Harap migrasi dulu.");
    } catch(err) {
        document.getElementById('flowLoader').innerHTML = `
            <div class="empty-state" style="text-align:center; padding:40px;">
                <div style="font-size:3rem;">⚠️</div>
                <h3 style="margin:16px 0;">Gagal Memuat Data</h3>
                <p style="color:var(--text-muted); margin-bottom:24px;">${err.message}</p>
                <button class="btn btn-primary" onclick="openGame('flow-wisdom')">Coba Lagi</button>
            </div>`;
        return;
    }
    
    const randomFatwa = allData[Math.floor(Math.random() * allData.length)];
    const rawText = randomFatwa.fatwa || randomFatwa.text || '';
    if (!rawText.trim()) {
        document.getElementById('flowLoader').innerHTML = `
            <div class="empty-state" style="text-align:center; padding:40px;">
                <div style="font-size:3rem;">⚠️</div>
                <h3 style="margin:16px 0;">Fatwa Kosong</h3>
                <p style="color:var(--text-muted); margin-bottom:24px;">Fatwa terpilih tidak memiliki konten. Silakan coba lagi.</p>
                <button class="btn btn-primary" onclick="openGame('flow-wisdom')">Coba Lagi</button>
            </div>`;
        return;
    }
    const userJob = getCurrentUserJob();

    let scenarioData = null;
    try {
        scenarioData = await generateFlowWisdom(randomFatwa.id, rawText, userJob);
    } catch(err) {
        document.getElementById('flowLoader').innerHTML = `
            <div class="empty-state" style="text-align:center; padding:40px;">
                <div style="font-size:3rem;">⚠️</div>
                <h3 style="margin:16px 0;">AI Gagal Merespons</h3>
                <p style="color:var(--text-muted); margin-bottom:24px;">Silakan tutup dan coba lagi. Detail: ${err.message}</p>
                <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
                    <button class="btn btn-primary" onclick="openGame('flow-wisdom')">🔄 Coba Lagi</button>
                    <button class="btn btn-secondary" onclick="closeGame()">← Kembali</button>
                </div>
            </div>`;
        return;
    }

    // Initialize Game UI
    document.getElementById('flowLoader').style.display = 'none';
    document.getElementById('flowGameWrapper').style.display = 'flex';

    // Set context bar
    const contextBar = document.getElementById('flowContextBar');
    contextBar.innerHTML = `
        <span class="flow-context-tag">🌊 Flow of Wisdom</span>
        <span class="flow-context-tag">📖 Materi #${randomFatwa.id}</span>
        ${scenarioData.meta?.metaphor ? `<span class="flow-context-tag">🪄 ${scenarioData.meta.metaphor}</span>` : ''}
    `;

    const pinQText = document.getElementById('pinQText');
    const pinOpts = document.getElementById('pinOpts');
    pinQText.textContent = scenarioData.scenario;
    
    // Randomize options
    const opts = [
        { text: scenarioData.bad_option, isGood: false },
        { text: scenarioData.good_option, isGood: true }
    ];
    if(Math.random() > 0.5) opts.reverse();

    opts.forEach(opt => {
        const b = document.createElement('button');
        b.className = 'pin-btn';
        b.textContent = opt.text;
        b.onclick = () => window.handlePinPull(opt.isGood);
        pinOpts.appendChild(b);
    });

    // 2. Vector Particle Physics Engine
    const canvas = document.getElementById('flowCanvas');
    const ctx = canvas.getContext('2d');
    const W = 420;
    const H = 460;

    let particles = [];
    let walls = [];
    
    // Build Level
    function buildLevel() {
        // Borders
        walls.push({x: -10, y: 0, w: 10, h: H, type: 'wall'});
        walls.push({x: W, y: 0, w: 10, h: H, type: 'wall'});
        
        // Spawn Water
        for(let i=0; i<320; i++) {
            particles.push({
                x: 160 + Math.random()*100,
                y: 10 + Math.random()*50,
                vx: (Math.random()-0.5)*2,
                vy: Math.random()*2,
                type: 'water',
                active: true,
                radius: 4
            });
        }
        
        // Main Pin holding water
        walls.push({x: 50, y: 90, w: 320, h: 20, type: 'pin', id: 'main_pin'});
        
        // Spawn Lava Trap
        for(let i=0; i<80; i++) {
            particles.push({
                x: 30 + Math.random()*80,
                y: 140 + Math.random()*40,
                vx: (Math.random()-0.5),
                vy: Math.random()*2,
                type: 'lava',
                active: true,
                radius: 4
            });
        }
        // Wall holding Lava
        walls.push({x: 0, y: 200, w: 150, h: 20, type: 'lava_wall'});
        
        // Funnels to guide water
        walls.push({x: 0, y: 290, w: 170, h: 20, type: 'wall', angle: 0.2});
        walls.push({x: 250, y: 290, w: 170, h: 20, type: 'wall', angle: -0.2});
        
        // Gold Trap in the center
        walls.push({x: 195, y: 355, w: 40, h: 20, type: 'gold'});
    }

    buildLevel();
    
    let gameState = 'playing'; 
    let pinPulled = false;
    let oceanWaterCount = 0;
    let oceanLavaCount = 0;

    setTimeout(() => { document.getElementById('pinUI').classList.add('active'); }, 500);

    window.handlePinPull = function(isGood) {
        if(pinPulled) return;
        pinPulled = true;
        document.getElementById('pinUI').classList.remove('active');
        
        // Remove main pin
        walls = walls.filter(w => w.id !== 'main_pin');

        // If bad choice, break lava wall!
        if(!isGood) {
            walls = walls.filter(w => w.type !== 'lava_wall');
        }
    };

    function updatePhysics() {
        if(gameState === 'ended') return;
        
        let currentWater = 0;
        let currentLava = 0;

        // Move particles
        for(let p of particles) {
            if(!p.active) continue;
            
            p.vy += 0.2; // Gravity
            p.y += p.vy;
            p.x += p.vx;
            
            // Friction
            p.vx *= 0.98;
            
            // Wall Collision
            for(let w of walls) {
                // Simple AABB collision
                if(p.x + p.radius > w.x && p.x - p.radius < w.x + w.w &&
                   p.y + p.radius > w.y && p.y - p.radius < w.y + w.h) {
                    
                    if(w.type === 'gold') {
                        if(p.type === 'water') p.active = false; // Water evaporates
                    } else {
                        // Bounce up
                        p.y = w.y - p.radius;
                        p.vy = -p.vy * 0.3; // Dampen bounce
                        p.vx += (Math.random() - 0.5) * 2; // Splash sideways
                        
                        // If slope
                        if(w.angle) {
                            p.vx += w.angle * 2;
                        }
                    }
                }
            }
            
            // Ocean limits (Bottom of canvas)
            if(p.y > H - 30) {
                p.active = false;
                if(p.type === 'water') oceanWaterCount++;
                if(p.type === 'lava') oceanLavaCount++;
            }
            
            if(p.active) {
                if(p.type === 'water') currentWater++;
                else if(p.type === 'lava') currentLava++;
            }
        }
        
        // Lava + Water collision (Infects water)
        if (currentLava > 0) {
            for(let i=0; i<particles.length; i++) {
                let p1 = particles[i];
                if(!p1.active || p1.type !== 'lava') continue;
                
                for(let j=0; j<particles.length; j++) {
                    let p2 = particles[j];
                    if(!p2.active || p2.type !== 'water') continue;
                    
                    const dx = p1.x - p2.x;
                    const dy = p1.y - p2.y;
                    if(dx*dx + dy*dy < 100) {
                        p2.type = 'lava';
                    }
                }
            }
        }
        
        // HUD
        const waterCountEl = document.getElementById('waterCount');
        const lavaCountEl = document.getElementById('lavaCount');
        if (waterCountEl) waterCountEl.textContent = currentWater;
        if (lavaCountEl) lavaCountEl.textContent = currentLava;
        
        // Check Win/Loss Condition
        if(pinPulled) {
            if(currentWater === 0) {
                if (gameState === 'playing') {
                    gameState = 'finishing';
                    setTimeout(() => {
                        if(oceanLavaCount > 0 || oceanWaterCount === 0) {
                            showEndScreen(false);
                        } else {
                            showEndScreen(true);
                        }
                    }, 1000);
                }
            }
            // Immediate loss if Lava touches ocean
            if(oceanLavaCount > 0 && gameState === 'playing') {
                gameState = 'finishing';
                setTimeout(() => showEndScreen(false), 500);
            }
        }
    }

    function showEndScreen(isWin) {
        gameState = 'ended';
        const scr = document.getElementById('flowEndScreen');
        scr.classList.add('active');
        
        if (isWin) {
            document.getElementById('flowEndIcon').textContent = "🌊✨";
            document.getElementById('flowEndTitle').textContent = "Samudra Rida Tercapai";
            document.getElementById('flowEndTitle').style.color = "#34d399";
            document.getElementById('flowEndDesc').textContent = scenarioData.tadabbur_win;
        } else {
            document.getElementById('flowEndIcon').textContent = "🔥☠️";
            document.getElementById('flowEndTitle').textContent = "Kejernihan Hati Tercemar";
            document.getElementById('flowEndTitle').style.color = "#ef4444";
            document.getElementById('flowEndDesc').textContent = scenarioData.tadabbur_lose;
        }
    }

    // Render Loop
    function render() {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, W, H);

        // Draw Walls
        for(let w of walls) {
            if(w.type === 'pin' || w.type === 'lava_wall') ctx.fillStyle = '#b45309'; // Brown
            else if(w.type === 'gold') ctx.fillStyle = '#eab308'; // Gold
            else ctx.fillStyle = '#334155'; // Slate wall
            
            ctx.beginPath();
            if(w.angle) {
                ctx.save();
                ctx.translate(w.x, w.y);
                ctx.rotate(w.angle);
                ctx.fillRect(0, 0, w.w, w.h);
                ctx.restore();
            } else {
                ctx.fillRect(w.x, w.y, w.w, w.h);
            }
        }

        // Draw Particles
        for(let p of particles) {
            if(!p.active) continue;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2);
            if(p.type === 'water') {
                ctx.fillStyle = 'rgba(96, 165, 250, 0.85)';
            } else {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.95)';
            }
            ctx.fill();
        }
    }

    function loop() {
        updatePhysics();
        render();
        if(gameState !== 'ended') {
            requestAnimationFrame(loop);
        }
    }

    loop();
}
