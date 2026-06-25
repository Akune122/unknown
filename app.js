const canvas = document.getElementById('spaceCanvas');
const ctx = canvas.getContext('2d');
let audioCtx, neonHum, filterNode, glitchOsc, poolEchoNode, endMusicInterval;

const dialogueBox = document.getElementById('dialogue-box');
const dialogueText = document.getElementById('dialogue-text');
const dialogueOptions = document.getElementById('dialogue-options');
const startBtn = document.getElementById('start-btn');
const intro = document.getElementById('intro');
const fadeOverlay = document.getElementById('fade-overlay');
const container = document.getElementById('canvas-container');

let scene3D, camera3D, renderer3D, waterMesh, sunEyeMesh, poolStalkerMesh, officeLights = [];
let columns = [], glowingEyes = [];

let time = 0, sanity = 99.8, pitch = 0, yaw = 0, stepTimer = 0;
const mouseSensitivity = 0.0025;
let currentLevel = 0, transitioning = false;

const keys = { forward: false, backward: false, left: false, right: false };
window.addEventListener('keydown', (e) => {
    if (e.key === 'z' || e.key === 'Z' || e.key === 'ArrowUp') keys.forward = true;
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.backward = true;
    if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') keys.left = true;
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.right = true;
});
window.addEventListener('keyup', (e) => {
    if (e.key === 'z' || e.key === 'Z' || e.key === 'ArrowUp') keys.forward = false;
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.backward = false;
    if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') keys.left = false;
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.right = false;
});

container.addEventListener('click', () => { if (currentLevel >= 2) container.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === container) document.addEventListener('mousemove', updateRotation, false);
    else document.removeEventListener('mousemove', updateRotation, false);
});

function updateRotation(e) {
    yaw -= e.movementX * mouseSensitivity; pitch -= e.movementY * mouseSensitivity;
    pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch));
    if (camera3D) camera3D.rotation.set(pitch, yaw, 0, 'YXZ');
}

function resizeCanvas() {
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    if (renderer3D) { camera3D.aspect = window.innerWidth / window.innerHeight; camera3D.updateProjectionMatrix(); renderer3D.setSize(window.innerWidth, window.innerHeight); }
}
window.addEventListener('resize', resizeCanvas); resizeCanvas();

function initAudio() {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    neonHum = audioCtx.createOscillator(); neonHum.type = 'sawtooth'; neonHum.frequency.setValueAtTime(58, audioCtx.currentTime);
    filterNode = audioCtx.createBiquadFilter(); filterNode.type = 'lowpass'; filterNode.frequency.setValueAtTime(140, audioCtx.currentTime);
    glitchOsc = audioCtx.createOscillator(); let glitchGain = audioCtx.createGain(); glitchOsc.type = 'square'; glitchOsc.frequency.setValueAtTime(8, audioCtx.currentTime); glitchGain.gain.setValueAtTime(12, audioCtx.currentTime);
    let mainGain = audioCtx.createGain(); mainGain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    glitchOsc.connect(glitchGain); glitchGain.connect(neonHum.frequency); neonHum.connect(filterNode); filterNode.connect(mainGain); mainGain.connect(audioCtx.destination);
    poolEchoNode = audioCtx.createDelay(); poolEchoNode.delayTime.setValueAtTime(0.4, audioCtx.currentTime);
    let echoFeedback = audioCtx.createGain(); echoFeedback.gain.setValueAtTime(0.6, audioCtx.currentTime);
    poolEchoNode.connect(echoFeedback); echoFeedback.connect(poolEchoNode); poolEchoNode.connect(audioCtx.destination);
    neonHum.start(); glitchOsc.start();
}

function playPantingSound() {
    if (!audioCtx) return;
    let bufferSize = audioCtx.sampleRate * 2; let buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate); let data = buffer.getChannelData(0); for (let i = 0; i < bufferSize; i++) { data[i] = Math.random() * 2 - 1; }
    let source = audioCtx.createBufferSource(); source.buffer = buffer; let filter = audioCtx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.setValueAtTime(350, audioCtx.currentTime);
    let gain = audioCtx.createGain(); gain.gain.setValueAtTime(0, audioCtx.currentTime); source.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination); source.start();
    let now = audioCtx.currentTime; gain.gain.linearRampToValueAtTime(0.3, now + 0.3); gain.gain.linearRampToValueAtTime(0.0, now + 1.5);
    setTimeout(() => { source.stop(); }, 1800);
}

function playDrowningTransitionSound() {
    if (!audioCtx) return;
    let now = audioCtx.currentTime; let osc = audioCtx.createOscillator(); let gain = audioCtx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(120, now); osc.frequency.exponentialRampToValueAtTime(30, now + 1.8);
    gain.gain.setValueAtTime(0.15, now); gain.gain.linearRampToValueAtTime(0.001, now + 2.0);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); setTimeout(() => { osc.stop(); }, 2100);
}

function playRealityTearSound() {
    if (!audioCtx) return;
    let now = audioCtx.currentTime; let osc = audioCtx.createOscillator(); let gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(60, now); osc.frequency.linearRampToValueAtTime(350, now + 1.8);
    gain.gain.setValueAtTime(0.04, now); gain.gain.linearRampToValueAtTime(0.0001, now + 2.0);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); setTimeout(() => { osc.stop(); }, 2100);
}

function playNoClipGlitchSound() {
    if (!audioCtx) return;
    let now = audioCtx.currentTime;
    for(let i=0; i<6; i++) {
        let offset = i * 0.15; let osc = audioCtx.createOscillator(); let gain = audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(Math.random() * 600 + 100, now + offset);
        gain.gain.setValueAtTime(0.05, now + offset); gain.gain.setValueAtTime(0.0, now + offset + 0.05);
        osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now + offset); osc.stop(now + offset + 0.06);
    }
}

function playEndGameNote(freq, startTime, duration) {
    if (!audioCtx) return;
    let osc = audioCtx.createOscillator(); let gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0, startTime); gain.gain.linearRampToValueAtTime(0.08, startTime + 0.1); gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain); gain.connect(poolEchoNode); osc.start(startTime); osc.stop(startTime + duration);
}

function startChillEndMusic() {
    if (!audioCtx) return;
    const notes = [220.00, 261.63, 329.63, 392.00]; let currentNoteIndex = 0;
    endMusicInterval = setInterval(() => {
        let now = audioCtx.currentTime; playEndGameNote(notes[currentNoteIndex], now, 3.5);
        currentNoteIndex = (currentNoteIndex + 1) % notes.length;
    }, 1200);
}

function playWaterSound() {
    if (!audioCtx || currentLevel !== 2) return;
    let osc = audioCtx.createOscillator(); let gain = audioCtx.createGain(); osc.type = 'sine'; osc.frequency.setValueAtTime(250 + Math.random() * 150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, audioCtx.currentTime + 0.25); gain.gain.setValueAtTime(0.03, audioCtx.currentTime); gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
    osc.connect(gain); gain.connect(poolEchoNode); osc.start(); osc.stop(audioCtx.currentTime + 0.25);
}

document.addEventListener('mousemove', (e) => { if (currentLevel < 2) { mouseX = e.clientX; mouseY = e.clientY; } });

function playDistantLaugh() {
    if (!audioCtx || currentLevel !== 2) return;
    let now = audioCtx.currentTime; let base = 400 + Math.random() * 100;
    for(let i = 0; i < 2; i++) {
        let osc = audioCtx.createOscillator(); let gain = audioCtx.createGain(); osc.type = 'sine'; osc.frequency.setValueAtTime(base + (i * 100), now);
        gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(0.004, now + 0.1); gain.gain.linearRampToValueAtTime(0, now + 0.5);
        osc.connect(gain); gain.connect(poolEchoNode); osc.start(now); osc.stop(now + 0.6);
    }
}

function playGrassStep() {
    if (!audioCtx || (currentLevel !== 4 && currentLevel !== 5)) return;
    let bufferSize = audioCtx.sampleRate * 0.12; let buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate); let data = buffer.getChannelData(0); for (let i = 0; i < bufferSize; i++) { data[i] = Math.random() * 2 - 1; }
    let source = audioCtx.createBufferSource(); source.buffer = buffer; let filter = audioCtx.createBiquadFilter(); filter.type = 'bandpass';
    filter.frequency.setValueAtTime((currentLevel === 4) ? 1000 : 300, audioCtx.currentTime);
    let gain = audioCtx.createGain(); gain.gain.setValueAtTime(0.04, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
    source.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination); source.start();
}

function playBirdChirp() {
    if (!audioCtx || currentLevel !== 4) return;
    let now = audioCtx.currentTime; let osc = audioCtx.createOscillator(); let gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(2200, now); osc.frequency.exponentialRampToValueAtTime(1500, now + 0.08);
    gain.gain.setValueAtTime(0.005, now); gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(gain); gain.connect(poolEchoNode); osc.start(now); osc.stop(now + 0.09);
}

function triggerQuestion() {
    if (currentLevel !== 0) return; dialogueText.innerText = "Vous êtes coincés ici ?"; dialogueOptions.innerHTML = "";
    const bO = document.createElement('button'); bO.className = 'dialogue-btn'; bO.innerText = "Oui"; bO.onclick = handleOui;
    const bN = document.createElement('button'); bN.className = 'dialogue-btn'; bN.innerText = "Non"; bN.onclick = handleNon;
    dialogueOptions.appendChild(bO); dialogueOptions.appendChild(bN); dialogueBox.classList.add('active');
}
function handleNon() { dialogueText.innerText = "Très bien."; dialogueOptions.innerHTML = ""; setTimeout(() => { dialogueBox.classList.remove('active'); setTimeout(triggerQuestion, 12000); }, 1800); }
function handleOui() { dialogueText.innerText = "Il est l'heure de se reposer."; dialogueOptions.innerHTML = ""; const bS = document.createElement('button'); bS.className = 'dialogue-btn'; bS.innerText = "..."; bS.onclick = triggerNextLevel; dialogueOptions.appendChild(bS); }
function triggerNextLevel() {
    dialogueBox.classList.remove('active'); currentLevel = 1;
    if (audioCtx) { neonHum.frequency.setValueAtTime(26, audioCtx.currentTime); filterNode.frequency.setValueAtTime(70, audioCtx.currentTime); }
    document.getElementById('hud-status').innerText = "SYSTEM_FAILURE • CORRUPTED"; document.getElementById('hud-env').innerText = "Espace : Effondrement Dimensionnel"; document.getElementById('hud-env').style.color = "#ff3333";
    setTimeout(initPoolroomsLevel, 4000);
}

function initPoolroomsLevel() {
    currentLevel = 2; canvas.style.display = 'none';
    if (audioCtx) { neonHum.type = 'sine'; neonHum.frequency.setValueAtTime(40, audioCtx.currentTime); filterNode.frequency.setValueAtTime(180, audioCtx.currentTime); }
    let waterInt = setInterval(playWaterSound, 2500); let laughInt = setInterval(() => { if(Math.random() > 0.4) playDistantLaugh(); }, 9000);

    scene3D = new THREE.Scene(); scene3D.fog = new THREE.FogExp2(0x0e2f35, 0.04);
    camera3D = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    renderer3D = new THREE.WebGLRenderer({ antialias: true }); renderer3D.setSize(window.innerWidth, window.innerHeight);
    document.getElementById('canvas-container').appendChild(renderer3D.domElement);

    const tCan = document.createElement('canvas'); tCan.width = 128; tCan.height = 128; const tCtx = tCan.getContext('2d'); tCtx.fillStyle = '#eefdfd'; tCtx.fillRect(0, 0, 128, 128); tCtx.strokeStyle = '#b2dfdb'; tCtx.lineWidth = 2; tCtx.strokeRect(0, 0, 128, 128);
    const tTex = new THREE.CanvasTexture(tCan); tTex.wrapS = THREE.RepeatWrapping; tTex.wrapT = THREE.RepeatWrapping; tTex.repeat.set(20, 20);

    const wallMat = new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.2 });
    const roomMesh = new THREE.Mesh(new THREE.BoxGeometry(60, 20, 160), wallMat); roomMesh.geometry.scale(-1, 1, 1); roomMesh.position.set(0, 6, -20); scene3D.add(roomMesh);

    tTex.repeat.set(2, 8); const colMat = new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.1 });
    for (let z = -80; z <= 40; z += 20) {
        let c1 = new THREE.Mesh(new THREE.BoxGeometry(4, 25, 4), colMat); c1.position.set(-12, 5, z); scene3D.add(c1); columns.push(c1);
        let c2 = new THREE.Mesh(new THREE.BoxGeometry(4, 25, 4), colMat); c2.position.set(12, 5, z); scene3D.add(c2); columns.push(c2);
    }

    waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 160, 15, 15), new THREE.MeshStandardMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.55, roughness: 0.1 }));
    waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.set(0, -2, -20); scene3D.add(waterMesh);

    poolStalkerMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 5.5, 12), new THREE.MeshBasicMaterial({ color: 0x060a0a }));
    poolStalkerMesh.position.set(0, 0.75, 15); scene3D.add(poolStalkerMesh);

    scene3D.add(new THREE.AmbientLight(0x1a4d54, 0.6));
    const lght = new THREE.PointLight(0xffffff, 0.8, 100); lght.position.set(0, 14, -20); scene3D.add(lght);
    camera3D.position.set(0, 1.5, 45);
    window.cleanupL2 = () => { clearInterval(waterInt); clearInterval(laughInt); };

    document.getElementById('hud-status').innerText = "SYSTEM_RESTORED • LOG_37"; document.getElementById('hud-status').style.color = "#00f5d4";
    document.getElementById('hud-env').innerText = "Espace : Niveau 37 - Les Poolrooms"; document.getElementById('hud-env').style.color = "#00f5d4";
    document.querySelector('.danger-alert').innerText = "ALERTE : AGORAPHOBIE DÉTECTÉE"; document.querySelector('.danger-alert').style.color = "#00f5d4";
    animateThreeD();
}

function triggerFadeToLevel3() {
    transitioning = true; fadeOverlay.style.transition = 'opacity 2s ease'; fadeOverlay.classList.add('blackout'); playPantingSound();
    setTimeout(() => {
        window.cleanupL2(); while(scene3D.children.length > 0){ scene3D.remove(scene3D.children[0]); }
        initLevel188(); fadeOverlay.classList.remove('blackout'); transitioning = false;
    }, 3000);
}

function initLevel188() {
    currentLevel = 3; glowingEyes = [];
    if (audioCtx) { neonHum.type = 'triangle'; neonHum.frequency.setValueAtTime(30, audioCtx.currentTime); filterNode.frequency.setValueAtTime(60, audioCtx.currentTime); }
    scene3D.fog = new THREE.FogExp2(0x040406, 0.025);

    const cCan = document.createElement('canvas'); cCan.width = 128; cCan.height = 128; const cCtx = cCan.getContext('2d'); cCtx.fillStyle = '#1e1e22'; cCtx.fillRect(0, 0, 128, 128);
    for(let i=0; i<1000; i++) { cCtx.fillStyle = '#151518'; cCtx.fillRect(Math.random()*128, Math.random()*128, 2, 2); }
    const cTex = new THREE.CanvasTexture(cCan); cTex.wrapS = THREE.RepeatWrapping; cTex.wrapT = THREE.RepeatWrapping; cTex.repeat.set(4, 20);
    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(40, 300, 40), new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.9 })); courtyard.geometry.scale(-1, 1, 1); scene3D.add(courtyard);

    const winGeo = new THREE.PlaneGeometry(1.5, 2.3); const dMat = new THREE.MeshBasicMaterial({ color: 0x010102 }); const lMat = new THREE.MeshBasicMaterial({ color: 0xeedca5 });
    const eGeo = new THREE.BufferGeometry(); eGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.25, 0, 0, 0.25, 0, 0]), 3));
    const eMat = new THREE.PointsMaterial({ color: 0xff0000, size: 0.35, sizeAttenuation: true });

    for (let y = -140; y <= 140; y += 15) {
        for (let x = -15; x <= 15; x += 6) {
            if (x === 0) continue;
            let rand = Math.random(); let currentMat = (rand > 0.94) ? lMat : dMat;
            let positions = [{ x: x, y: y, z: -19.8, rY: 0 }, { x: x, y: y, z: 19.8, rY: Math.PI }, { x: -19.8, y: y, z: x, rY: Math.PI / 2 }, { x: 19.8, y: y, z: x, rY: -Math.PI / 2 }];
            positions.forEach(pos => {
                let win = new THREE.Mesh(winGeo, currentMat); win.position.set(pos.x, pos.y, pos.z); win.rotation.y = pos.rY; scene3D.add(win);
                if (currentMat === dMat && Math.random() > 0.5) {
                    let eyes = new THREE.Points(eGeo, eMat.clone()); let off = 0.05;
                    eyes.position.set(pos.x + (pos.rY === Math.PI/2 ? off : pos.rY === -Math.PI/2 ? -off : 0), pos.y, pos.z + (pos.rY === 0 ? off : pos.rY === Math.PI ? -off : 0));
                    eyes.rotation.y = pos.rY; scene3D.add(eyes); glowingEyes.push(eyes);
                }
            });
        }
    }
    scene3D.add(new THREE.AmbientLight(0x06060a, 0.5)); camera3D.position.set(0, 120, 0);
    document.getElementById('hud-status').innerText = "CRITICAL_STATE • LOG_188"; document.getElementById('hud-status').style.color = "#8b8b9c";
    document.getElementById('hud-env').innerText = "Espace : Niveau 188 - Cour des Fenêtres";
    keys.forward = false; keys.backward = false;
}

function triggerFadeToLevel94() {
    transitioning = true; fadeOverlay.style.transition = 'opacity 2s ease'; fadeOverlay.classList.add('blackout'); playDrowningTransitionSound();
    setTimeout(() => {
        while(scene3D.children.length > 0){ scene3D.remove(scene3D.children[0]); }
        initLevel94(); fadeOverlay.classList.remove('blackout'); transitioning = false;
    }, 3000);
}

function initLevel94() {
    currentLevel = 4;
    if (audioCtx) { neonHum.type = 'sine'; neonHum.frequency.setValueAtTime(70, audioCtx.currentTime); filterNode.frequency.setValueAtTime(300, audioCtx.currentTime); }
    let birdInt = setInterval(playBirdChirp, 4500); window.cleanupL4 = () => { clearInterval(birdInt); };

    scene3D.fog = new THREE.FogExp2(0xcca3a3, 0.015);
    const gGeo = new THREE.PlaneGeometry(300, 300, 10, 10); 
    const ground = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ color: 0x82a65d, roughness: 0.9 })); 
    ground.rotation.x = -Math.PI / 2; ground.position.y = -5; scene3D.add(ground);

    const eCan = document.createElement('canvas'); eCan.width = 512; eCan.height = 512; const eCtx = eCan.getContext('2d'); eCtx.fillStyle = '#fdfbf7'; eCtx.fillRect(0,0,512,512);
    eCtx.strokeStyle = 'rgba(200, 30, 30, 0.7)'; for(let i=0; i<30; i++){ eCtx.lineWidth = 1.5; eCtx.beginPath(); eCtx.moveTo(256,256); eCtx.bezierCurveTo(256 + Math.random()*200-100, 256 + Math.random()*200-100, Math.random()*512, Math.random()*512, Math.random()*512, Math.random()*512); eCtx.stroke(); }
    let iris = eCtx.createRadialGradient(256,256,20, 256,256,140); iris.addColorStop(0, '#111'); iris.addColorStop(0.2, '#aa7e2a'); iris.addColorStop(1, '#2b1f07'); eCtx.fillStyle = iris; eCtx.beginPath(); eCtx.arc(256,256,140,0,Math.PI*2); eCtx.fill();
    eCtx.fillStyle = '#050508'; eCtx.beginPath(); eCtx.arc(256,256,60,0,Math.PI*2); eCtx.fill();

    sunEyeMesh = new THREE.Mesh(new THREE.SphereGeometry(15, 32, 32), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(eCan) })); sunEyeMesh.position.set(0, 50, -110); scene3D.add(sunEyeMesh);
    scene3D.add(new THREE.AmbientLight(0xaa8877, 0.6)); const sL = new THREE.DirectionalLight(0xfff5dd, 0.8); sL.position.set(0, 45, -100); sL.intensity = 1.2; scene3D.add(sL);
    camera3D.position.set(0, 1.5, 70);

    document.getElementById('hud-status').innerText = "DATA_OVERFLOW • LOG_94"; document.getElementById('hud-env').innerText = "Espace : Niveau 94 - L'Asile de Crépuscule"; document.getElementById('hud-env').style.color = "#dfaa45";
}

function initLevel4Office() {
    currentLevel = 5; pitch = 0; yaw = 0; officeLights = [];
    if (audioCtx) { neonHum.type = 'sawtooth'; neonHum.frequency.setValueAtTime(60, audioCtx.currentTime); filterNode.frequency.setValueAtTime(200, audioCtx.currentTime); }

    scene3D = new THREE.Scene(); 
    scene3D.fog = new THREE.FogExp2(0x181814, 0.025); 
    camera3D = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 150);

    const cCan = document.createElement('canvas'); cCan.width = 64; cCan.height = 64; const cCtx = cCan.getContext('2d'); cCtx.fillStyle = '#ad986b'; cCtx.fillRect(0,0,64,64);
    const carpetTex = new THREE.CanvasTexture(cCan); carpetTex.wrapS = THREE.RepeatWrapping; carpetTex.wrapT = THREE.RepeatWrapping; carpetTex.repeat.set(25, 25);
    
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.9 })); floor.rotation.x = -Math.PI/2; floor.position.y = -2; scene3D.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0xbfbeb4, roughness: 0.8 })); ceil.rotation.x = Math.PI/2; ceil.position.y = 10; scene3D.add(ceil);

    const wCan = document.createElement('canvas'); wCan.width = 32; wCan.height = 32; const wCtx = wCan.getContext('2d'); wCtx.fillStyle = '#c1bbb0'; wCtx.fillRect(0,0,32,32); wCtx.strokeStyle = '#9c8c82'; wCtx.strokeRect(0,0,32,32);
    const wMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(wCan), roughness: 0.7 });

    for(let i=0; i<30; i++) {
        let wall = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 1), wMat); let wX = (Math.random()-0.5)*130; let wZ = (Math.random()-0.5)*130;
        if (Math.abs(wX) < 8 && Math.abs(wZ) < 8) wZ -= 15;
        wall.position.set(wX, 4, wZ); if(Math.random()>0.5) wall.rotation.y = Math.PI/2; scene3D.add(wall);
    }
    
    scene3D.add(new THREE.AmbientLight(0x22221c, 0.4));
    for(let z = -60; z <= 60; z += 40) {
        for(let x = -60; x <= 60; x += 40) {
            let light = new THREE.PointLight(0xfffec8, 0.7, 50); light.position.set(x, 9.5, z); scene3D.add(light); officeLights.push(light);
        }
    }
    camera3D.position.set(0, 1.5, 0); camera3D.rotation.set(0,0,0);
    document.getElementById('hud-status').innerText = "SYSTEM_RESTORED • LOG_04"; document.getElementById('hud-env').innerText = "Espace : Niveau 4 - Bureaux Abandonnés"; document.getElementById('hud-env').style.color = "#a49556";
    
    setTimeout(triggerEndGameFade, 15000);
}

function triggerGlitchNoClip() {
    transitioning = true; playNoClipGlitchSound();
    fadeOverlay.style.transition = 'opacity 2s ease-in-out'; fadeOverlay.classList.add('blackout');
    setTimeout(() => {
        window.cleanupL4(); while(scene3D.children.length > 0){ scene3D.remove(scene3D.children[0]); }
        initLevel4Office(); setTimeout(() => { fadeOverlay.classList.remove('blackout'); transitioning = false; }, 500);
    }, 2000);
}

// --- RENDU STABLE DE L'ÉCRAN DE FIN ---
function triggerEndGameFade() {
    transitioning = true;
    document.exitPointerLock(); 
    
    fadeOverlay.style.transition = 'opacity 20s linear';
    fadeOverlay.classList.add('blackout'); 
    
    startChillEndMusic();

    if (neonHum && audioCtx) {
        neonHum.frequency.setValueAtTime(58, audioCtx.currentTime);
        neonHum.frequency.linearRampToValueAtTime(10, audioCtx.currentTime + 20);
    }

    setTimeout(() => {
        currentLevel = 6; 
        if (neonHum) { try { neonHum.stop(); } catch(e){} }

        // Injection CSS forte et brute du calque blanc par-dessus la 3D
        fadeOverlay.style.transition = 'none';
        fadeOverlay.style.background = '#ffffff'; 
        fadeOverlay.style.opacity = '1';
        fadeOverlay.style.pointerEvents = 'auto';
        
        // Création de l'affichage textuel centré
        const thankYouText = document.createElement('div');
        thankYouText.id = 'thank-you-screen';
        thankYouText.style.position = 'fixed'; thankYouText.style.top = '50%'; thankYouText.style.left = '50%';
        thankYouText.style.transform = 'translate(-50%, -50%)'; thankYouText.style.color = '#000000'; 
        thankYouText.style.fontFamily = '"Courier New", monospace'; thankYouText.style.fontSize = '2.5rem';
        thankYouText.style.letterSpacing = '8px'; thankYouText.style.zIndex = '999';
        thankYouText.style.fontWeight = 'bold';
        thankYouText.innerText = "Thank you";
        document.body.appendChild(thankYouText);

        // Actualisation totale après les 6 secondes réglementaires
        setTimeout(() => {
            clearInterval(endMusicInterval);
            window.location.reload(); 
        }, 6000);

    }, 20000); 
}

function animateThreeD() {
    if (currentLevel < 2 || currentLevel === 6) return; 
    time += 0.01;

    if (currentLevel === 2) {
        if (keys.forward) { camera3D.position.z -= Math.cos(yaw) * 0.08; camera3D.position.x -= Math.sin(yaw) * 0.08; }
        if (keys.backward) { camera3D.position.z += Math.cos(yaw) * 0.08; camera3D.position.x += Math.sin(yaw) * 0.08; }
        if (keys.left) { camera3D.position.x -= Math.cos(yaw) * 0.08; camera3D.position.z += Math.sin(yaw) * 0.08; }
        if (keys.right) { camera3D.position.x += Math.cos(yaw) * 0.08; camera3D.position.z -= Math.sin(yaw) * 0.08; }
        camera3D.position.y = 1.5 + ((keys.forward || keys.backward || keys.left || keys.right) ? Math.sin(time * 3.5) * 0.05 : Math.sin(time * 0.8) * 0.01);
        if (camera3D.position.z < -25 && !transitioning) triggerFadeToLevel3();
        if (poolStalkerMesh) {
            if (camera3D.position.distanceTo(poolStalkerMesh.position) < 22 && !transitioning) {
                fadeOverlay.style.transition = 'none'; fadeOverlay.style.opacity = '1'; 
                setTimeout(() => { poolStalkerMesh.position.z = camera3D.position.z - 35; poolStalkerMesh.position.x = camera3D.position.x + (Math.random() - 0.5) * 10; fadeOverlay.style.opacity = '0'; }, 150);
            }
        }
        const pos = waterMesh.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { pos.setZ(i, Math.sin(pos.getX(i) * 0.2 + time * 1.5) * 0.1 + Math.cos(pos.getY(i) * 0.2 + time * 1.2) * 0.1); } pos.needsUpdate = true;
    } else if (currentLevel === 3) {
        camera3D.position.y -= 0.11; camera3D.position.x = Math.sin(time * 20) * 0.04; camera3D.position.z = Math.cos(time * 18) * 0.04;
        if (camera3D.position.y < -35 && !transitioning) {
            transitioning = true; fadeOverlay.style.transition = 'opacity 2.5s ease'; fadeOverlay.classList.add('blackout'); playRealityTearSound();
            setTimeout(() => { while(scene3D.children.length > 0){ scene3D.remove(scene3D.children[0]); } initLevel94(); fadeOverlay.classList.remove('blackout'); transitioning = false; }, 3000);
        }
        glowingEyes.forEach((eye, index) => { let b = 0.5 + (index % 3) * 0.4; eye.material.opacity = (Math.sin(time * b + index) > 0.88) ? 0 : 1; eye.material.transparent = true; });
    } else if (currentLevel === 4) {
        if (keys.forward) { camera3D.position.z -= Math.cos(yaw) * 0.07; camera3D.position.x -= Math.sin(yaw) * 0.07; }
        if (keys.backward) { camera3D.position.z += Math.cos(yaw) * 0.07; camera3D.position.x += Math.sin(yaw) * 0.07; }
        if (keys.forward || keys.backward) { stepTimer++; camera3D.position.y = 1.5 + Math.sin(time * 4) * 0.06; if (stepTimer % 22 === 0) playGrassStep(); } else { camera3D.position.y = 1.5 + Math.sin(time * 0.6) * 0.015; }
        if (sunEyeMesh) { sunEyeMesh.lookAt(camera3D.position); sunEyeMesh.scale.setScalar(1 + Math.sin(time * 3) * 0.03); }
        if (camera3D.position.z < -10 && !transitioning) triggerGlitchNoClip();
    } else if (currentLevel === 5) {
        if (keys.forward) { camera3D.position.z -= Math.cos(yaw) * 0.07; camera3D.position.x -= Math.sin(yaw) * 0.07; }
        if (keys.backward) { camera3D.position.z += Math.cos(yaw) * 0.07; camera3D.position.x += Math.sin(yaw) * 0.07; }
        if (keys.left) { camera3D.position.x -= Math.cos(yaw) * 0.07; camera3D.position.z += Math.sin(yaw) * 0.07; }
        if (keys.right) { camera3D.position.x += Math.cos(yaw) * 0.07; camera3D.position.z -= Math.sin(yaw) * 0.07; }
        if (keys.forward || keys.backward || keys.left || keys.right) { stepTimer++; camera3D.position.y = 1.5 + Math.sin(time * 4) * 0.05; if (stepTimer % 24 === 0) playGrassStep(); } else { camera3D.position.y = 1.5 + Math.sin(time * 0.5) * 0.01; }
        officeLights.forEach(light => { if(Math.random() > 0.996) light.intensity = Math.random() > 0.5 ? 0.4 : 1.2; });
    }
    if (renderer3D && scene3D && camera3D) renderer3D.render(scene3D, camera3D); 
    requestAnimationFrame(animateThreeD);
}

function drawLiminalSpace() {
    if (currentLevel >= 2) return; time += 0.01;
    let mXS = canvas.width / 2 + (mouseX - canvas.width / 2) * 0.4; let mYS = canvas.height / 2 + (mouseY - canvas.height / 2) * 0.4;
    ctx.fillStyle = 'rgba(11, 11, 8, 0.2)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    let cX = canvas.width / 2 + (mXS - canvas.width / 2) * 0.4; let cY = canvas.height / 2 + (mYS - canvas.height / 2) * 0.4;
    if (currentLevel === 1) { cX += Math.sin(time * 50) * 5; cY += Math.cos(time * 50) * 5; }

    let segs = 12;
    for (let i = segs; i > 0; i--) {
        let z = (i - (time % 1)) / segs; if (z <= 0) continue;
        let w = canvas.width * z * 1.5; let h = canvas.height * z * 1.5; let x = cX - w / 2; let y = cY - h / 2;
        let r = (currentLevel === 0) ? Math.floor(180 * z + 20) : Math.floor(120 * z); let g = (currentLevel === 0) ? Math.floor(165 * z + 15) : 0; let b = (currentLevel === 0) ? Math.floor(100 * z + 10) : Math.floor(5 * z);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${1 - z})`; ctx.lineWidth = (1 - z) * 4;
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.moveTo(x, y); ctx.lineTo(cX - (w / z) * 0.5, cY - (h / z) * 0.5); ctx.moveTo(x + w, y); ctx.lineTo(cX + (w / z) * 0.5, cY - (h / z) * 0.5); ctx.stroke();
    }
    if (currentLevel === 0) {
        ctx.save(); ctx.translate(cX, cY); let sS = 0.16 + Math.abs(Math.sin(time * 1.2)) * 0.04; ctx.scale(sS, sS);
        ctx.fillStyle = 'rgba(6, 5, 3, 0.97)'; ctx.filter = 'blur(4px)'; let hO = 0; if (Math.floor(time * 0.4) % 3 === 0) { hO = Math.sin(time * 28) * 7; }
        ctx.beginPath(); ctx.arc(hO, -35, 12, 0, Math.PI * 2); ctx.moveTo(-15, -20); ctx.lineTo(15, -20); ctx.lineTo(8, 60); ctx.lineTo(-8, 60); ctx.closePath(); ctx.fill(); ctx.restore(); // CORRIGÉ : Nettoyage de la variable DB parasite ici
    }
    let nD = (currentLevel === 1) ? 15 : 4; ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * (currentLevel === 1 ? 0.15 : 0.03)})`;
    for (let i = 0; i < nD; i++) { ctx.fillRect(0, Math.random() * canvas.height, canvas.width, Math.random() * (currentLevel === 1 ? 30 : 6)); }
    if (Math.random() > (currentLevel === 1 ? 0.93 : 0.988)) { ctx.drawImage(canvas, Math.random() * 20 - 10, Math.random() * 20 - 10); }
    requestAnimationFrame(drawLiminalSpace);
}

startBtn.addEventListener('click', () => {
    intro.style.opacity = '0'; setTimeout(() => intro.style.display = 'none', 2000); initAudio(); drawLiminalSpace();
    let sTime = Date.now();
    setInterval(() => {
        let eT = Date.now() - sTime;
        if (document.getElementById('timer')) document.getElementById('timer').innerText = String(Math.floor(eT / 3600000)).padStart(2, '0') + ":" + String(Math.floor((eT % 3600000) / 60000)).padStart(2, '0') + ":" + String(Math.floor((eT % 60000) / 1000)).padStart(2, '0');
        if (currentLevel === 0) { sanity -= Math.random() * 0.02; if(document.getElementById('sanity')) document.getElementById('sanity').innerText = `SANTÉ MENTALE : ${sanity.toFixed(2)}%`; }
    }, 500);
    setTimeout(triggerQuestion, 6000);
});