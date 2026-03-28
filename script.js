/**
 * NEURONÓMADA: EL LABERINTO 3D
 * Core Game Logic
 */

let scene, camera, renderer, player, mazeGroup;
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false;
let currentLevel = 1;
let mazeSize = 10; // Inicia en 10x10
let cellSize = 4;
let mazeData = [];
let playerStats = { speed: 0.15, vision: 10, special: false };
let isGameRunning = false;

// Configuración de Personajes
const characters = {
    android: { speed: 0.18, vision: 12, special: 'Aumento de velocidad temporal' },
    hacker: { speed: 0.14, vision: 18, special: 'Revelar salida temporalmente' },
    ai: { speed: 0.16, vision: 15, special: 'Atravesar una pared' },
    cyborg: { speed: 0.20, vision: 20, special: 'Sprint sónico' }
};

function selectChar(type) {
    document.querySelectorAll('.char-card').forEach(el => el.classList.remove('selected'));
    event.currentTarget.classList.add('selected');
    window.selectedChar = type;
    playerStats = { ...characters[type] };
}

function startGame() {
    if (!window.selectedChar) {
        alert("¡Selecciona tu avatar primero!");
        return;
    }
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('gesture-panel').classList.remove('hidden');
    isGameRunning = true;
    
    // Iniciar Sistemas
    initThreeJS();
    setupControls();
    generateLevel();
    
    // Iniciar IA después de la interacción del usuario
    if (typeof initAI === 'function') {
        initAI().catch(e => console.log("Error IA:", e));
    }
    
    animate();
}

function initThreeJS() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050510);
    scene.fog = new THREE.FogExp2(0x050510, 0.05);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    document.getElementById('game-container').appendChild(renderer.domElement);

    // Luces
    const ambientLight = new THREE.AmbientLight(0x404040, 1.5);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x00f3ff, 2, 50);
    scene.add(pointLight);
    window.playerLight = pointLight;

    mazeGroup = new THREE.Group();
    scene.add(mazeGroup);
}

// Generación de Laberinto (Recursive Backtracking)
function generateMaze(rows, cols) {
    let maze = Array(rows).fill().map(() => Array(cols).fill(0b1111)); // N, S, E, W
    let visited = Array(rows).fill().map(() => Array(cols).fill(false));
    let stack = [[0, 0]];
    visited[0][0] = true;

    const dirs = [[-1, 0, 1, 2], [1, 0, 2, 1], [0, 1, 4, 8], [0, -1, 8, 4]]; // rowOff, colOff, wall, opposite

    while (stack.length > 0) {
        let [r, c] = stack[stack.length - 1];
        let neighbors = [];

        dirs.forEach(([dr, dc, wall]) => {
            let nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc]) {
                neighbors.push([nr, nc, wall]);
            }
        });

        if (neighbors.length > 0) {
            let [nr, nc, wall] = neighbors[Math.floor(Math.random() * neighbors.length)];
            maze[r][c] ^= wall;
            maze[nr][nc] ^= (wall === 1 ? 2 : wall === 2 ? 1 : wall === 4 ? 8 : 4);
            visited[nr][nc] = true;
            stack.push([nr, nc]);
        } else {
            stack.pop();
        }
    }
    return maze;
}

let wallsBBoxes = []; // Array para precalcular colisiones

function drawMaze(maze) {
    mazeGroup.clear();
    wallsBBoxes = []; // Resetear cajas de colisión
    
    // ... resto del suelo ...
    const floorGeo = new THREE.PlaneGeometry(mazeSize * cellSize, mazeSize * cellSize);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x101020 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((mazeSize * cellSize) / 2 - cellSize / 2, -2, (mazeSize * cellSize) / 2 - cellSize / 2);
    mazeGroup.add(floor);

    for (let r = 0; r < maze.length; r++) {
        for (let c = 0; c < maze[r].length; c++) {
            let x = c * cellSize;
            let z = r * cellSize;
            
            if (maze[r][c] & 1) createWall(x, z - cellSize / 2, 0); // North
            if (maze[r][c] & 2) createWall(x, z + cellSize / 2, 0); // South
            if (maze[r][c] & 4) createWall(x + cellSize / 2, z, Math.PI / 2); // East
            if (maze[r][c] & 8) createWall(x - cellSize / 2, z, Math.PI / 2); // West
        }
    }

    // Salida
    const exitGeo = new THREE.TorusGeometry(1, 0.2, 16, 100);
    const exitMat = new THREE.MeshBasicMaterial({ color: 0x39ff14 });
    const exit = new THREE.Mesh(exitGeo, exitMat);
    exit.position.set((maze.length - 1) * cellSize, 0, (maze.length - 1) * cellSize);
    exit.name = "exit";
    mazeGroup.add(exit);
}

function createWall(x, z, rot) {
    const wallGeo = new THREE.BoxGeometry(cellSize, 4, 0.6); // Pared un poco más ancha para colisión
    const wallMat = new THREE.MeshStandardMaterial({ 
        color: 0x00f3ff, 
        emissive: 0x00f3ff, 
        emissiveIntensity: 0.4
    });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(x, 0, z);
    wall.rotation.y = rot;
    mazeGroup.add(wall);

    // PRECALCULAR BOUNDING BOX
    const bbox = new THREE.Box3().setFromObject(wall);
    wallsBBoxes.push(bbox);
}

function generateLevel() {
    mazeSize = 10 + currentLevel * 2;
    const maze = generateMaze(mazeSize, mazeSize);
    drawMaze(maze);
    mazeData = maze;

    // Crear/Resetear Jugador
    if (!player) {
        const pGeo = new THREE.SphereGeometry(0.8, 32, 32);
        const pMat = new THREE.MeshStandardMaterial({ color: 0x39ff14, emissive: 0x39ff14, emissiveIntensity: 1 });
        player = new THREE.Mesh(pGeo, pMat);
        scene.add(player);
    }
    player.position.set(0, 0, 0);
    document.getElementById('level-indicator').innerText = `NIVEL: ${currentLevel}`;
}

function setupControls() {
    window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') moveForward = true;
        if (e.key === 'ArrowDown') moveBackward = true;
        if (e.key === 'ArrowLeft') moveLeft = true;
        if (e.key === 'ArrowRight') moveRight = true;
    });
    window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowUp') moveForward = false;
        if (e.key === 'ArrowDown') moveBackward = false;
        if (e.key === 'ArrowLeft') moveLeft = false;
        if (e.key === 'ArrowRight') moveRight = false;
    });
}

function updatePlayer() {
    if (!player || !isGameRunning) return;

    const speed = playerStats.speed;
    const playerRadius = 0.6; // Margen de colisión del jugador
    
    // Rotación
    if (moveLeft) player.rotation.y += 0.05;
    if (moveRight) player.rotation.y -= 0.05;

    // Calcular movimiento deseado
    let moveX = 0;
    let moveZ = 0;

    if (moveForward) {
        moveX = -Math.sin(player.rotation.y) * speed;
        moveZ = -Math.cos(player.rotation.y) * speed;
    }
    if (moveBackward) {
        moveX = Math.sin(player.rotation.y) * speed;
        moveZ = Math.cos(player.rotation.y) * speed;
    }

    // --- SISTEMA DE COLISIONES SÓLIDO ---
    
    // Intentar mover en eje X
    let oldPosX = player.position.x;
    player.position.x += moveX;
    let playerBBoxX = new THREE.Box3().setFromCenterAndSize(
        player.position, 
        new THREE.Vector3(playerRadius, 2, playerRadius)
    );
    
    let collisionX = false;
    for (let bbox of wallsBBoxes) {
        if (playerBBoxX.intersectsBox(bbox)) {
            collisionX = true;
            break;
        }
    }
    if (collisionX) player.position.x = oldPosX;

    // Intentar mover en eje Z
    let oldPosZ = player.position.z;
    player.position.z += moveZ;
    let playerBBoxZ = new THREE.Box3().setFromCenterAndSize(
        player.position, 
        new THREE.Vector3(playerRadius, 2, playerRadius)
    );

    let collisionZ = false;
    for (let bbox of wallsBBoxes) {
        if (playerBBoxZ.intersectsBox(bbox)) {
            collisionZ = true;
            break;
        }
    }
    if (collisionZ) player.position.z = oldPosZ;

    // --- FIN COLISIONES ---

    // Cámara sigue al jugador
    const camOffset = new THREE.Vector3(
        Math.sin(player.rotation.y) * 12,
        15,
        Math.cos(player.rotation.y) * 12
    );
    camera.position.copy(player.position).add(camOffset);
    camera.lookAt(player.position);

    window.playerLight.position.copy(player.position).y += 2;

    // Verificar meta
    const distToExit = player.position.distanceTo(new THREE.Vector3((mazeSize-1)*cellSize, 0, (mazeSize-1)*cellSize));
    if (distToExit < 2) {
        currentLevel++;
        alert(`¡CONEXIÓN ESTABLECIDA! Avanzando al nivel ${currentLevel}...`);
        playerStats.speed += 0.012;
        generateLevel();
    }
}

function animate() {
    requestAnimationFrame(animate);
    updatePlayer();
    renderer.render(scene, camera);
}

// Exportar funciones para control gestual
window.controlGame = (direction) => {
    moveForward = direction === 'arriba';
    moveBackward = direction === 'abajo';
    moveLeft = direction === 'izquierda';
    moveRight = direction === 'derecha';
    
    const indicator = document.getElementById('gesture-indicator');
    indicator.innerText = `GESTO: ${direction.toUpperCase()}`;
    indicator.style.color = 'var(--neon-green)';
};
