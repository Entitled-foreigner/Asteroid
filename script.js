const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        const scoreVal = document.getElementById('score-val');
        const livesVal = document.getElementById('lives-val');
        const overlay = document.getElementById('overlay');
        const overlayTitle = document.getElementById('overlay-title');
        const overlayDesc = document.getElementById('overlay-desc');
        const startBtn = document.getElementById('start-btn');
        const mobileControls = document.getElementById('mobile-controls');

        // Game State
        let gameState = 'START';
        let score = 0;
        let lives = 3;
        let width, height;
        let animationId;

        // Player Config
        const player = {
            x: 0,
            y: 0,
            radius: 15,
            angle: -Math.PI / 2,
            rotation: 0,
            velocity: { x: 0, y: 0 },
            thrust: 0,
            friction: 0.98,
            acceleration: 0.4,
            rotationSpeed: 0.1,
            lastShot: 0,
            shootDelay: 250,
            invulnerable: 0
        };

        // Arrays
        let asteroids = [];
        let bullets = [];
        let particles = [];
        let stars = [];

        // Inputs
        const keys = {};
        let touchX = null, touchY = null;
        let isShooting = false;

        // --- Initialization ---

        function init() {
            resize();
            createStars();
            window.addEventListener('resize', resize);
            
            // Desktop Controls
            window.addEventListener('keydown', e => keys[e.code] = true);
            window.addEventListener('keyup', e => keys[e.code] = false);
            window.addEventListener('mousedown', () => { if(gameState === 'PLAYING') isShooting = true; });
            window.addEventListener('mouseup', () => isShooting = false);

            // Mobile Joystick
            const joystick = document.getElementById('joystick-zone');
            const knob = document.getElementById('joystick-knob');
            
            joystick.addEventListener('touchstart', handleJoystick, {passive: false});
            joystick.addEventListener('touchmove', handleJoystick, {passive: false});
            joystick.addEventListener('touchend', () => {
                player.thrust = 0;
                knob.style.transform = 'translate(-50%, -50%)';
            });

            document.getElementById('shoot-btn').addEventListener('touchstart', () => isShooting = true);
            document.getElementById('shoot-btn').addEventListener('touchend', () => isShooting = false);

            startBtn.addEventListener('click', startGame);
        }

        function resize() {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            player.x = width / 2;
            player.y = height / 2;
        }

        function createStars() {
            stars = [];
            for (let i = 0; i < 200; i++) {
                stars.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    size: Math.random() * 2,
                    opacity: Math.random()
                });
            }
        }

        function handleJoystick(e) {
            e.preventDefault();
            const touch = e.touches[0];
            const rect = e.currentTarget.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            
            const dx = touch.clientX - centerX;
            const dy = touch.clientY - centerY;
            const dist = Math.sqrt(dx*dx + dy*dy);
            const maxDist = rect.width / 2;
            
            const limitedDist = Math.min(dist, maxDist);
            const angle = Math.atan2(dy, dx);
            
            const knobX = Math.cos(angle) * limitedDist;
            const knobY = Math.sin(angle) * limitedDist;
            
            document.getElementById('joystick-knob').style.transform = `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`;
            
            player.angle = angle;
            player.thrust = limitedDist / maxDist;
        }

        // --- Game Logic ---

        function startGame() {
            gameState = 'PLAYING';
            score = 0;
            lives = 3;
            asteroids = [];
            bullets = [];
            particles = [];
            player.velocity = { x: 0, y: 0 };
            player.x = width / 2;
            player.y = height / 2;
            player.invulnerable = 120; // 2 seconds at 60fps
            
            scoreVal.innerText = score;
            livesVal.innerText = lives;
            overlay.classList.add('hidden');
            
            if (!animationId) animate();
        }

        function gameOver() {
            gameState = 'OVER';
            overlay.classList.remove('hidden');
            overlayTitle.innerText = "GAME OVER";
            overlayTitle.classList.replace('text-cyan-400', 'text-red-500');
            overlayDesc.innerText = `Final Score: ${score}`;
            startBtn.innerText = "TRY AGAIN";
        }

        function spawnAsteroid() {
            if (Math.random() > 0.97 && asteroids.length < 15) {
                const size = Math.random() * 40 + 20;
                let x, y;
                
                // Spawn off-screen
                if (Math.random() < 0.5) {
                    x = Math.random() < 0.5 ? -size : width + size;
                    y = Math.random() * height;
                } else {
                    x = Math.random() * width;
                    y = Math.random() < 0.5 ? -size : height + size;
                }

                asteroids.push({
                    x, y,
                    radius: size,
                    vx: (Math.random() - 0.5) * 4,
                    vy: (Math.random() - 0.5) * 4,
                    rotation: 0,
                    rotationSpeed: (Math.random() - 0.5) * 0.05,
                    points: Math.floor(60 - size)
                });
            }
        }

        function createExplosion(x, y, color, count = 10) {
            for (let i = 0; i < count; i++) {
                particles.push({
                    x, y,
                    vx: (Math.random() - 0.5) * 10,
                    vy: (Math.random() - 0.5) * 10,
                    life: 1,
                    decay: Math.random() * 0.03 + 0.02,
                    color: color
                });
            }
        }

        function update() {
            if (gameState !== 'PLAYING') return;

            // Player Rotation & Thrust (Desktop)
            if (keys['ArrowLeft'] || keys['KeyA']) player.angle -= player.rotationSpeed;
            if (keys['ArrowRight'] || keys['KeyD']) player.angle += player.rotationSpeed;
            
            const isThrusting = keys['ArrowUp'] || keys['KeyW'] || player.thrust > 0;
            if (isThrusting) {
                const power = player.thrust > 0 ? player.thrust : 1;
                player.velocity.x += Math.cos(player.angle) * player.acceleration * power;
                player.velocity.y += Math.sin(player.angle) * player.acceleration * power;
            }

            // Physics
            player.x += player.velocity.x;
            player.y += player.velocity.y;
            player.velocity.x *= player.friction;
            player.velocity.y *= player.friction;

            // Screen Wrap
            if (player.x < -player.radius) player.x = width + player.radius;
            if (player.x > width + player.radius) player.x = -player.radius;
            if (player.y < -player.radius) player.y = height + player.radius;
            if (player.y > height + player.radius) player.y = -player.radius;

            if (player.invulnerable > 0) player.invulnerable--;

            // Shooting
            if ((keys['Space'] || isShooting) && Date.now() - player.lastShot > player.shootDelay) {
                bullets.push({
                    x: player.x + Math.cos(player.angle) * player.radius,
                    y: player.y + Math.sin(player.angle) * player.radius,
                    vx: Math.cos(player.angle) * 8,
                    vy: Math.sin(player.angle) * 8,
                    life: 100
                });
                player.lastShot = Date.now();
            }

            // Update Bullets
            bullets = bullets.filter(b => {
                b.x += b.vx;
                b.y += b.vy;
                b.life--;
                return b.life > 0 && b.x > 0 && b.x < width && b.y > 0 && b.y < height;
            });

            // Update Asteroids
            spawnAsteroid();
            asteroids.forEach((ast, aIdx) => {
                ast.x += ast.vx;
                ast.y += ast.vy;
                ast.rotation += ast.rotationSpeed;

                // Wrap asteroids
                if (ast.x < -ast.radius) ast.x = width + ast.radius;
                if (ast.x > width + ast.radius) ast.x = -ast.radius;
                if (ast.y < -ast.radius) ast.y = height + ast.radius;
                if (ast.y > height + ast.radius) ast.y = -ast.radius;

                // Collision with Player
                if (player.invulnerable <= 0) {
                    const dx = player.x - ast.x;
                    const dy = player.y - ast.y;
                    const dist = Math.sqrt(dx*dx + dy*dy);
                    if (dist < player.radius + ast.radius) {
                        lives--;
                        livesVal.innerText = lives;
                        createExplosion(player.x, player.y, '#0ff', 20);
                        player.x = width / 2;
                        player.y = height / 2;
                        player.velocity = {x:0, y:0};
                        player.invulnerable = 120;
                        if (lives <= 0) gameOver();
                    }
                }

                // Collision with Bullets
                bullets.forEach((bull, bIdx) => {
                    const dx = bull.x - ast.x;
                    const dy = bull.y - ast.y;
                    const dist = Math.sqrt(dx*dx + dy*dy);
                    if (dist < ast.radius) {
                        createExplosion(ast.x, ast.y, '#aaa');
                        score += ast.points;
                        scoreVal.innerText = score;
                        
                        // Split or remove
                        if (ast.radius > 20) {
                            for(let i=0; i<2; i++) {
                                asteroids.push({
                                    x: ast.x, y: ast.y,
                                    radius: ast.radius / 2,
                                    vx: (Math.random() - 0.5) * 6,
                                    vy: (Math.random() - 0.5) * 6,
                                    rotation: 0,
                                    rotationSpeed: (Math.random() - 0.5) * 0.1,
                                    points: 20
                                });
                            }
                        }
                        asteroids.splice(aIdx, 1);
                        bullets.splice(bIdx, 1);
                    }
                });
            });

            // Update Particles
            particles = particles.filter(p => {
                p.x += p.vx;
                p.y += p.vy;
                p.life -= p.decay;
                return p.life > 0;
            });
        }

        // --- Rendering ---

        function draw() {
            ctx.fillStyle = '#050505';
            ctx.fillRect(0, 0, width, height);

            // Stars
            stars.forEach(s => {
                ctx.fillStyle = `rgba(255, 255, 255, ${s.opacity})`;
                ctx.fillRect(s.x, s.y, s.size, s.size);
            });

            // Particles
            particles.forEach(p => {
                ctx.globalAlpha = p.life;
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x, p.y, 3, 3);
            });
            ctx.globalAlpha = 1;

            // Bullets
            ctx.fillStyle = '#ff3300';
            bullets.forEach(b => {
                ctx.beginPath();
                ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
                ctx.fill();
            });

            // Asteroids
            ctx.strokeStyle = '#aaa';
            ctx.lineWidth = 2;
            asteroids.forEach(ast => {
                ctx.save();
                ctx.translate(ast.x, ast.y);
                ctx.rotate(ast.rotation);
                ctx.beginPath();
                // Draw jagged asteroid
                for (let i = 0; i < 8; i++) {
                    const angle = (i / 8) * Math.PI * 2;
                    const r = ast.radius * (0.8 + Math.random() * 0.2);
                    const px = Math.cos(angle) * r;
                    const py = Math.sin(angle) * r;
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
                ctx.restore();
            });

            // Player
            if (gameState === 'PLAYING' || gameState === 'OVER') {
                if (player.invulnerable % 10 < 5) {
                    ctx.save();
                    ctx.translate(player.x, player.y);
                    ctx.rotate(player.angle);
                    
                    // Ship body
                    ctx.strokeStyle = '#00ffff';
                    ctx.lineWidth = 3;
                    ctx.shadowBlur = 10;
                    ctx.shadowColor = '#00ffff';
                    ctx.beginPath();
                    ctx.moveTo(player.radius, 0);
                    ctx.lineTo(-player.radius, player.radius * 0.8);
                    ctx.lineTo(-player.radius * 0.5, 0);
                    ctx.lineTo(-player.radius, -player.radius * 0.8);
                    ctx.closePath();
                    ctx.stroke();

                    // Thrust flame
                    if (keys['ArrowUp'] || keys['KeyW'] || player.thrust > 0) {
                        ctx.strokeStyle = '#ffaa00';
                        ctx.shadowColor = '#ffaa00';
                        ctx.beginPath();
                        ctx.moveTo(-player.radius * 0.6, 0);
                        ctx.lineTo(-player.radius * 1.5 - Math.random() * 10, 0);
                        ctx.stroke();
                    }
                    ctx.restore();
                }
            }
        }

        function animate() {
            update();
            draw();
            animationId = requestAnimationFrame(animate);
        }

        window.onload = initi;