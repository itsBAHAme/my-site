const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score-val');
const levelEl = document.getElementById('level-val');
const healthBar = document.getElementById('health-bar');
const menuOverlay = document.getElementById('menu-overlay');
const gameOverOverlay = document.getElementById('game-over-overlay');
const finalScoreEl = document.getElementById('final-score');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');

// Game State
let gameState = 'MENU';
let score = 0;
let level = 1;
let health = 100;
let mouse = { x: 0, y: 0 };
let keys = { w: false, a: false, s: false, d: false };
let enemies = [];
let particles = [];
let bullets = [];
let powerups = [];
let animationId;
let frameCount = 0;

// Config
const COLORS = {
    player: '#00f2ff',
    enemy: '#ff007a',
    particle: '#bc13fe',
    bullet: '#ffff00',
    star: '#ffffff'
};

// Resize Canvas
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Input Listeners
window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

window.addEventListener('mousedown', () => {
    if (gameState === 'PLAYING') {
        player.shoot();
    }
});

window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (keys.hasOwnProperty(key)) keys[key] = true;
});

window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (keys.hasOwnProperty(key)) keys[key] = false;
});

// Classes
class Player {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.radius = 15;
        this.angle = 0;
        this.speed = 1.2;
        this.vx = 0;
        this.vy = 0;
        this.friction = 0.92;
        this.bulletLevel = 1; // Number of bullets fired
    }

    update() {
        // WASD Movement
        if (keys.w) this.vy -= this.speed;
        if (keys.s) this.vy += this.speed;
        if (keys.a) this.vx -= this.speed;
        if (keys.d) this.vx += this.speed;

        this.x += this.vx;
        this.y += this.vy;

        this.vx *= this.friction;
        this.vy *= this.friction;

        if (this.x < this.radius) { this.x = this.radius; this.vx *= -0.5; }
        if (this.x > canvas.width - this.radius) { this.x = canvas.width - this.radius; this.vx *= -0.5; }
        if (this.y < this.radius) { this.y = this.radius; this.vy *= -0.5; }
        if (this.y > canvas.height - this.radius) { this.y = canvas.height - this.radius; this.vy *= -0.5; }

        const dx = mouse.x - this.x;
        const dy = mouse.y - this.y;
        this.angle = Math.atan2(dy, dx);
        
        if (Math.abs(this.vx) > 0.5 || Math.abs(this.vy) > 0.5) {
            particles.push(new Particle(this.x, this.y, COLORS.player, Math.atan2(this.vy, this.vx) + Math.PI, 0.5));
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        ctx.shadowBlur = 15;
        ctx.shadowColor = COLORS.player;

        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-10, -12);
        ctx.lineTo(-10, 12);
        ctx.closePath();
        ctx.strokeStyle = COLORS.player;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    shoot() {
        const spread = 0.2; // Radians between bullets
        const startAngle = this.angle - (this.bulletLevel - 1) * spread / 2;
        
        for (let i = 0; i < this.bulletLevel; i++) {
            const angle = startAngle + i * spread;
            bullets.push(new Bullet(this.x, this.y, angle));
        }

        // Recoil
        this.vx -= Math.cos(this.angle) * (2 + this.bulletLevel);
        this.vy -= Math.sin(this.angle) * (2 + this.bulletLevel);
        
        createExplosion(this.x + Math.cos(this.angle) * 20, this.y + Math.sin(this.angle) * 20, COLORS.bullet, 2, 5);
    }
}

class PowerUp {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 10;
        this.color = '#00ff00';
        this.pulse = 0;
    }

    update() {
        this.pulse += 0.1;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 15 + Math.sin(this.pulse) * 5;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner "plus" sign
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.x - 5, this.y);
        ctx.lineTo(this.x + 5, this.y);
        ctx.moveTo(this.x, this.y - 5);
        ctx.lineTo(this.x, this.y + 5);
        ctx.stroke();
        ctx.restore();
    }
}

class Bullet {
    constructor(x, y, angle) {
        this.x = x + Math.cos(angle) * 20;
        this.y = y + Math.sin(angle) * 20;
        this.vx = Math.cos(angle) * 15;
        this.vy = Math.sin(angle) * 15;
        this.radius = 3;
        this.life = 1.0;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = COLORS.bullet;
        ctx.fillStyle = COLORS.bullet;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class Enemy {
    constructor(playerX, playerY) {
        const side = Math.floor(Math.random() * 4);
        if (side === 0) { this.x = Math.random() * canvas.width; this.y = -50; }
        else if (side === 1) { this.x = canvas.width + 50; this.y = Math.random() * canvas.height; }
        else if (side === 2) { this.x = Math.random() * canvas.width; this.y = canvas.height + 50; }
        else { this.x = -50; this.y = Math.random() * canvas.height; }

        this.size = 25 + Math.random() * 15;
        const baseSpeed = (2 + Math.random() * 3) * (1 + level * 0.1);
        
        // Calculate direction towards player position AT SPAWN
        const dx = playerX - this.x;
        const dy = playerY - this.y;
        const angle = Math.atan2(dy, dx);
        
        this.vx = Math.cos(angle) * baseSpeed;
        this.vy = Math.sin(angle) * baseSpeed;
        
        this.color = COLORS.enemy;
        this.rotation = 0;
        this.rotSpeed = (Math.random() - 0.5) * 0.1;
        this.hp = Math.ceil(level / 2);
    }

    update() {
        // Move in a constant straight line
        this.x += this.vx;
        this.y += this.vy;
        this.rotation += this.rotSpeed;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.size/2, -this.size/2, this.size, this.size);
        
        if (this.hp > 1) {
            ctx.fillStyle = 'white';
            ctx.font = '12px Orbitron';
            ctx.textAlign = 'center';
            ctx.fillText(this.hp, 0, 5);
        }
        
        ctx.restore();
    }
}

class Particle {
    constructor(x, y, color, angle, speedMult = 1) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = Math.random() * 3 + 1;
        this.life = 1.0;
        this.decay = Math.random() * 0.03 + 0.01;
        
        const speed = (Math.random() * 5 + 1) * speedMult;
        this.vx = Math.cos(angle) * speed + (Math.random() - 0.5) * 2;
        this.vy = Math.sin(angle) * speed + (Math.random() - 0.5) * 2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
    }

    draw() {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

class Star {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2;
        this.speed = Math.random() * 0.5 + 0.1;
    }
    update() {
        this.y += this.speed;
        if(this.y > canvas.height) this.y = 0;
    }
    draw() {
        ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
        ctx.fillRect(this.x, this.y, this.size, this.size);
    }
}

const player = new Player();
const backgroundStars = Array.from({length: 150}, () => new Star());

function createExplosion(x, y, color, speedMult = 1, count = 15) {
    for(let i=0; i<count; i++) {
        const angle = Math.random() * Math.PI * 2;
        particles.push(new Particle(x, y, color, angle, speedMult));
    }
}

function init() {
    score = 0;
    level = 1;
    health = 100;
    enemies = [];
    particles = [];
    bullets = [];
    powerups = [];
    player.reset();
    scoreEl.innerText = '00000';
    levelEl.innerText = '1';
    healthBar.style.width = '100%';
}

function spawnEnemy() {
    if (frameCount % Math.max(20, (60 - level * 4)) === 0) {
        enemies.push(new Enemy(player.x, player.y));
    }
}

function checkCollisions() {
    // Bullets vs Enemies
    bullets.forEach((bullet, bIndex) => {
        enemies.forEach((enemy, eIndex) => {
            const dx = bullet.x - enemy.x;
            const dy = bullet.y - enemy.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist < bullet.radius + enemy.size/2) {
                bullets.splice(bIndex, 1);
                enemy.hp--;
                createExplosion(bullet.x, bullet.y, COLORS.bullet, 0.5, 5);
                
                if (enemy.hp <= 0) {
                    enemies.splice(eIndex, 1);
                    score += 100;
                    createExplosion(enemy.x, enemy.y, COLORS.enemy, 2, 20);
                    
                    // Drop power-up (20% chance)
                    if (Math.random() < 0.2) {
                        powerups.push(new PowerUp(enemy.x, enemy.y));
                    }
                }
            }
        });
    });

    // Player vs PowerUps
    powerups.forEach((pu, index) => {
        const dx = player.x - pu.x;
        const dy = player.y - pu.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        if (dist < player.radius + pu.radius) {
            powerups.splice(index, 1);
            player.bulletLevel++;
            score += 500;
            createExplosion(pu.x, pu.y, pu.color, 1.5, 10);
        }
    });

    // Player vs Enemies
    enemies.forEach((enemy, index) => {
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        if (dist < player.radius + enemy.size/2) {
            health -= 20;
            player.bulletLevel = 1; // Reset bullet level on hit
            enemies.splice(index, 1);
            createExplosion(enemy.x, enemy.y, COLORS.enemy, 3, 25);
            
            // Screen Shake
            canvas.style.transform = `translate(${(Math.random()-0.5)*30}px, ${(Math.random()-0.5)*30}px)`;
            setTimeout(() => canvas.style.transform = 'translate(0,0)', 100);

            if (health <= 0) endGame();
        }
    });
}

function updateHUD() {
    score += 1;
    if (score > 0 && score % 1500 === 0) {
        level++;
        levelEl.innerText = level;
    }
    scoreEl.innerText = score.toString().padStart(5, '0');
    healthBar.style.width = health + '%';
    
    if (health < 35) {
        healthBar.style.background = '#ff0044';
        healthBar.style.boxShadow = '0 0 20px #ff0044';
    } else {
        healthBar.style.background = 'linear-gradient(90deg, var(--neon-pink), var(--neon-purple))';
        healthBar.style.boxShadow = '0 0 15px var(--neon-pink)';
    }
}

function endGame() {
    gameState = 'GAME_OVER';
    cancelAnimationFrame(animationId);
    finalScoreEl.innerText = score;
    gameOverOverlay.classList.remove('hidden');
}

function gameLoop() {
    if (gameState !== 'PLAYING') return;

    ctx.fillStyle = 'rgba(5, 5, 5, 0.2)'; // Motion blur effect
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    backgroundStars.forEach(s => { s.update(); s.draw(); });

    player.update();
    player.draw();

    bullets.forEach((bullet, index) => {
        bullet.update();
        bullet.draw();
        if (bullet.x < -50 || bullet.x > canvas.width + 50 || bullet.y < -50 || bullet.y > canvas.height + 50) {
            bullets.splice(index, 1);
        }
    });

    powerups.forEach((pu, index) => {
        pu.update();
        pu.draw();
    });

    spawnEnemy();
    enemies.forEach((enemy, index) => {
        enemy.update();
        enemy.draw();
        if (enemy.x < -200 || enemy.x > canvas.width + 200 || enemy.y < -200 || enemy.y > canvas.height + 200) {
            enemies.splice(index, 1);
        }
    });

    particles.forEach((p, index) => {
        p.update();
        p.draw();
        if (p.life <= 0) particles.splice(index, 1);
    });

    checkCollisions();
    updateHUD();

    frameCount++;
    animationId = requestAnimationFrame(gameLoop);
}

// Button Events
startBtn.addEventListener('click', () => {
    menuOverlay.classList.add('hidden');
    gameState = 'PLAYING';
    init();
    gameLoop();
});

restartBtn.addEventListener('click', () => {
    gameOverOverlay.classList.add('hidden');
    gameState = 'PLAYING';
    init();
    gameLoop();
});

// Menu Background
function drawMenu() {
    if (gameState === 'MENU') {
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        backgroundStars.forEach(s => { s.update(); s.draw(); });
        requestAnimationFrame(drawMenu);
    }
}
drawMenu();
