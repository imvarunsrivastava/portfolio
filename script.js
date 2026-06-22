// ==========================================
// 1. Three.js Particle Constellation Network
// ==========================================

let scene, camera, renderer, particleGeometry, particleSystem, lineSegments;
const particleCount = 75; // Kept clean and performant
const maxDistance = 150;
const particlesData = [];
let positions, velocities;
let linePositions, lineColors;

// Mouse track for parallax
let mouseX = 0, mouseY = 0;
let targetX = 0, targetY = 0;
const windowHalfX = window.innerWidth / 2;
const windowHalfY = window.innerHeight / 2;

function initThree() {
    const canvas = document.getElementById('three-canvas');
    if (!canvas) return;

    // Scene
    scene = new THREE.Scene();

    // Camera
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 4000);
    camera.position.z = 700;

    // Renderer
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    // Group for holding particle constellation
    const group = new THREE.Group();
    scene.add(group);

    // Create particles data structures
    positions = new Float32Array(particleCount * 3);
    velocities = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
        // Random positions within a 3D box
        const x = Math.random() * 800 - 400;
        const y = Math.random() * 800 - 400;
        const z = Math.random() * 800 - 400;

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        // Slow drift velocities
        velocities[i * 3] = (Math.random() - 0.5) * 1.0;
        velocities[i * 3 + 1] = (Math.random() - 0.5) * 1.0;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.0;

        particlesData.push({
            numConnections: 0
        });
    }

    // Particle geometry and material
    particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Custom circular points
    const pMaterial = new THREE.PointsMaterial({
        color: 0x6366f1, // Indigo primary
        size: 4,
        blending: THREE.AdditiveBlending,
        transparent: true,
        sizeAttenuation: true,
        opacity: 0.8
    });

    particleSystem = new THREE.Points(particleGeometry, pMaterial);
    group.add(particleSystem);

    // Lines geometry and material
    // Each line segment requires 2 vertices (start and end)
    const maxConnections = particleCount * particleCount;
    linePositions = new Float32Array(maxConnections * 3);
    lineColors = new Float32Array(maxConnections * 3);

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));

    const lineMaterial = new THREE.LineBasicMaterial({
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.4
    });

    lineSegments = new THREE.LineSegments(lineGeometry, lineMaterial);
    group.add(lineSegments);

    // Events
    document.addEventListener('mousemove', onMouseMove);
    window.addEventListener('resize', onWindowResize);

    // Animation Loop
    function animate() {
        requestAnimationFrame(animate);

        // Update positions
        let vertexIdx = 0;
        let colorIdx = 0;
        let lineCount = 0;

        for (let i = 0; i < particleCount; i++) {
            particlesData[i].numConnections = 0;
        }

        // Apply velocity & boundary check
        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] += velocities[i * 3];
            positions[i * 3 + 1] += velocities[i * 3 + 1];
            positions[i * 3 + 2] += velocities[i * 3 + 2];

            // Bounce on boundaries
            if (positions[i * 3] < -400 || positions[i * 3] > 400) velocities[i * 3] *= -1;
            if (positions[i * 3 + 1] < -400 || positions[i * 3 + 1] > 400) velocities[i * 3 + 1] *= -1;
            if (positions[i * 3 + 2] < -400 || positions[i * 3 + 2] > 400) velocities[i * 3 + 2] *= -1;
        }

        // Calculate connections
        for (let i = 0; i < particleCount; i++) {
            const x1 = positions[i * 3];
            const y1 = positions[i * 3 + 1];
            const z1 = positions[i * 3 + 2];

            for (let j = i + 1; j < particleCount; j++) {
                const x2 = positions[j * 3];
                const y2 = positions[j * 3 + 1];
                const z2 = positions[j * 3 + 2];

                const dx = x1 - x2;
                const dy = y1 - y2;
                const dz = z1 - z2;
                const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

                if (dist < maxDistance) {
                    particlesData[i].numConnections++;
                    particlesData[j].numConnections++;

                    // Connect vertices
                    linePositions[vertexIdx++] = x1;
                    linePositions[vertexIdx++] = y1;
                    linePositions[vertexIdx++] = z1;

                    linePositions[vertexIdx++] = x2;
                    linePositions[vertexIdx++] = y2;
                    linePositions[vertexIdx++] = z2;

                    // Color gradient based on distance
                    const alpha = 1.0 - dist / maxDistance;
                    
                    // Indigo (99, 102, 241) to Cyan (6, 182, 212)
                    lineColors[colorIdx++] = 0.388 * alpha; // R (indigo normalized)
                    lineColors[colorIdx++] = 0.4 * alpha;   // G
                    lineColors[colorIdx++] = 0.945 * alpha; // B

                    lineColors[colorIdx++] = 0.02 * alpha;  // R (cyan normalized)
                    lineColors[colorIdx++] = 0.71 * alpha;  // G
                    lineColors[colorIdx++] = 0.83 * alpha;  // B

                    lineCount++;
                }
            }
        }

        particleGeometry.attributes.position.needsUpdate = true;
        lineSegments.geometry.attributes.position.needsUpdate = true;
        lineSegments.geometry.attributes.color.needsUpdate = true;
        lineSegments.geometry.setDrawRange(0, lineCount * 2);

        // Slow group rotation
        group.rotation.y += 0.001;

        // Smooth camera movement based on mouse input (parallax)
        targetX = mouseX * 0.05;
        targetY = mouseY * 0.05;

        camera.position.x += (targetX - camera.position.x) * 0.05;
        camera.position.y += (-targetY - camera.position.y) * 0.05;
        camera.lookAt(scene.position);

        renderer.render(scene, camera);
    }

    animate();
}

function onMouseMove(event) {
    mouseX = event.clientX - windowHalfX;
    mouseY = event.clientY - windowHalfY;
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}


// ==========================================
// 2. Typing Animation in Hero
// ==========================================

const typingElement = document.getElementById('typing-text');
const titles = [
    "Full Stack Java Developer",
    "Microservices Architect",
    "EY Govt. Tech Consultant",
    "Angular & UI Engineer"
];
let titleIndex = 0;
let charIndex = 0;
let isDeleting = false;
let typeDelay = 100;

function typeEffect() {
    const currentTitle = titles[titleIndex];
    
    if (isDeleting) {
        typingElement.textContent = currentTitle.substring(0, charIndex - 1);
        charIndex--;
        typeDelay = 50;
    } else {
        typingElement.textContent = currentTitle.substring(0, charIndex + 1);
        charIndex++;
        typeDelay = 120;
    }

    if (!isDeleting && charIndex === currentTitle.length) {
        isDeleting = true;
        typeDelay = 2000; // Pause at full title
    } else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        titleIndex = (titleIndex + 1) % titles.length;
        typeDelay = 500; // Small delay before next title
    }

    setTimeout(typeEffect, typeDelay);
}


// ==========================================
// 3. Developer Interactive Terminal (CLI)
// ==========================================

const terminalInput = document.getElementById('terminal-input');
const terminalOutput = document.getElementById('terminal-output');
const terminalBody = document.getElementById('terminal-body');

const terminalCommands = {
    help: `Available commands:
  - <b>about</b>      : Who is Varun Srivastava?
  - <b>skills</b>     : Core tech stack details
  - <b>experience</b> : Professional history highlights
  - <b>projects</b>   : Detailed list of key builds
  - <b>contact</b>    : Active phone/email/links
  - <b>clear</b>      : Clear terminal screen`,
    
    about: `<b>VARUN SRIVASTAVA - Full Stack Java Developer</b>
Full Stack Java Developer with 4+ years of experience designing, developing, and maintaining enterprise-grade and government applications.
Active consultant at Ernst & Young LLP, shaping SPPP/SHPP architectures for the Government of Rajasthan. Core focuses include REST APIs, microservices stability, document encryption, and client UI dashboards.`,
    
    skills: `<b>TECHNICAL SKILLS SUMMARY</b>
• <b>Languages/Core:</b> Java 8/11/17/21, TypeScript, JavaScript, SQL
• <b>Backend Frameworks:</b> Spring Boot, Spring MVC, Helidon MicroProfile, Hibernate/JPA
• <b>Frontend Frameworks:</b> Angular, HTML5, CSS3, Bootstrap, PrimeFaces
• <b>Infrastructure/Cloud:</b> AWS, MinIO, Docker, Apache Superset, Strapi Headless CMS
• <b>DevOps/Workflows:</b> Jenkins, GitLab CI, Maven, Gradle, Git, Postman, Datadog`,
    
    experience: `<b>PROFESSIONAL EXPERIENCE CHRONOLOGY</b>
• <b>Project Consultant - Ernst & Young LLP (Nov 2024 - Present)</b>
  - Single Holistic Procurement Portal (Govt of Rajasthan)
  - Custom cryptographic USB-token digital signing (DSC)
  - MinIO document storage + RBAC
  - Superset telemetry dashboards
• <b>Software Engineer - Cognizant (Oct 2021 - Apr 2024)</b>
  - RESTful systems for Deutsche Telekom (Germany)
  - DB Query Tuning & Optimization (Oracle/MySQL)
  - Maven / Gradle builds modernization`,
    
    projects: `<b>PROJECT SPOTLIGHTS</b>
• <b>Single Holistic Procurement Portal (SHPP)</b>
  Unified Government platform consolidating SPPP, e-Proc, and GeM portals. Built with Java 21, Spring Boot, Helidon, MinIO, Oracle DB.
• <b>DSC Digital Signing Module</b>
  USB hardware token authentication engine facilitating secure, authenticated PDF document signatures on government orders.
• <b>MinIO Document Management Engine</b>
  High throughput document distribution gateway leveraging S3 buckets with strict multi-role checker rules.`,
    
    contact: `<b>CONNECT WITH VARUN</b>
• <b>Email:</b> <a href="mailto:varun.ch1mp@gmail.com" style="color:var(--secondary)">varun.ch1mp@gmail.com</a>
• <b>Phone:</b> +91 7275686562
• <b>LinkedIn:</b> <a href="https://linkedin.com/in/imvarunsrivastava" target="_blank" style="color:var(--secondary)">linkedin.com/in/imvarunsrivastava</a>
• <b>GitHub:</b> <a href="https://github.com/imvarunsrivastava" target="_blank" style="color:var(--secondary)">github.com/imvarunsrivastava</a>
• <b>Location:</b> Jaipur, Rajasthan, India`
};

if (terminalInput) {
    terminalInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            const rawCommand = this.value;
            const command = rawCommand.trim().toLowerCase();
            this.value = '';

            // Echo command
            const echoLine = document.createElement('div');
            echoLine.className = 'terminal-line terminal-command-echo';
            echoLine.textContent = rawCommand;
            terminalOutput.appendChild(echoLine);

            const responseLine = document.createElement('div');
            responseLine.className = 'terminal-line';

            if (command === '') {
                // Empty command, do nothing
                return;
            } else if (command === 'clear') {
                terminalOutput.innerHTML = `
                    <div class="terminal-line terminal-system-msg">Welcome to Varun Srivastava's interactive terminal! (v1.0.0)</div>
                    <div class="terminal-line terminal-system-msg">Type 'help' to see list of available commands.</div>
                `;
                return;
            } else if (terminalCommands[command]) {
                responseLine.innerHTML = terminalCommands[command];
            } else {
                responseLine.innerHTML = `command not found: ${command}. Type 'help' for available actions.`;
                responseLine.style.color = 'var(--accent)';
            }

            terminalOutput.appendChild(responseLine);
            terminalBody.scrollTop = terminalBody.scrollHeight;
        }
    });

    // Make terminal wrapper clickable to focus input
    terminalBody.addEventListener('click', () => {
        terminalInput.focus();
    });
}


// ==========================================
// 4. Skills Filters Grid
// ==========================================

const filterButtons = document.querySelectorAll('.filter-btn');
const skillCards = document.querySelectorAll('.skill-card');

filterButtons.forEach(btn => {
    btn.addEventListener('click', function () {
        // Toggle Active class
        filterButtons.forEach(b => b.classList.remove('active'));
        this.classList.add('active');

        const filterVal = this.getAttribute('data-filter');

        skillCards.forEach(card => {
            const category = card.getAttribute('data-category');
            if (filterVal === 'all' || category === filterVal) {
                card.style.display = 'block';
                // Trigger reflow for animation
                card.style.opacity = '0';
                card.style.transform = 'scale(0.95)';
                setTimeout(() => {
                    card.style.opacity = '1';
                    card.style.transform = 'scale(1)';
                    card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                }, 10);
            } else {
                card.style.display = 'none';
            }
        });
    });
});


// ==========================================
// 5. Mobile Nav Toggle Menu
// ==========================================

const mobileToggle = document.querySelector('.mobile-nav-toggle');
const navLinks = document.querySelector('.nav-links');

if (mobileToggle) {
    mobileToggle.addEventListener('click', () => {
        const isVisible = navLinks.style.display === 'flex';
        
        if (isVisible) {
            navLinks.style.display = 'none';
        } else {
            navLinks.style.display = 'flex';
            navLinks.style.flexDirection = 'column';
            navLinks.style.position = 'absolute';
            navLinks.style.top = 'var(--nav-height)';
            navLinks.style.left = '0';
            navLinks.style.width = '100%';
            navLinks.style.background = 'rgba(3, 7, 18, 0.95)';
            navLinks.style.padding = '1.5rem';
            navLinks.style.borderBottom = '1px solid var(--border-color)';
            navLinks.style.gap = '1.5rem';
        }
    });

    // Close mobile nav on click of link
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                navLinks.style.display = 'none';
            }
        });
    });
}


// ==========================================
// 6. Form Submission Simulation
// ==========================================

const contactForm = document.getElementById('contact-form');
const formStatus = document.getElementById('form-status');

if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
        e.preventDefault();
        
        const submitBtn = this.querySelector('button[type="submit"]');
        const originalText = submitBtn.innerHTML;
        
        // Show loading state
        submitBtn.disabled = true;
        submitBtn.innerHTML = `Sending... <span style="display:inline-block;animation:spin 1s linear infinite;">↻</span>`;
        
        // Custom animation style injection
        if (!document.getElementById('spin-keyframes')) {
            const style = document.createElement('style');
            style.id = 'spin-keyframes';
            style.innerHTML = `@keyframes spin { 100% { transform: rotate(360deg); } }`;
            document.head.appendChild(style);
        }

        setTimeout(() => {
            // Success response
            formStatus.className = 'form-status success';
            formStatus.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Thank you! Your message has been sent successfully.`;
            
            // Clear input fields
            contactForm.reset();
            
            // Restore button
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
            
            // Clear message after 5 seconds
            setTimeout(() => {
                formStatus.style.display = 'none';
            }, 5000);
            
        }, 1500);
    });
}


// ==========================================
// 7. Initialization
// ==========================================

window.addEventListener('DOMContentLoaded', () => {
    // Start typing title text
    if (typingElement) typeEffect();
    
    // Start 3D particle background scene
    initThree();
});
