/**
 * ACTIVEBOOK AGORA LAB — CLIENT APPLICATION ENGINE
 * Features: Telemetry Aggregation, Real-Time Search, Multi-Taxonomy Filtering,
 * Mouse Spotlight Shader, Dynamic Shimmer Skeletons, and Smooth Theme Transitions.
 */

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Footer Year
    const yearElem = document.getElementById('current-year');
    if (yearElem) {
        yearElem.textContent = new Date().getFullYear();
    }

    // 2. Initialize Theme Management
    initializeTheme();

    // 3. State Management
    let allRepos = [];
    let currentFilter = 'all';
    let currentSearchQuery = '';
    let currentSort = 'featured';

    const projectContainer = document.getElementById('project-list-container');
    const emptyState = document.getElementById('empty-state');
    const searchInput = document.getElementById('project-search');
    const searchClearBtn = document.getElementById('search-clear-btn');
    const filterChips = document.querySelectorAll('.filter-chip');
    const sortSelect = document.getElementById('project-sort');
    const resultsCountText = document.getElementById('results-count-text');
    const resetFiltersBtn = document.getElementById('reset-filters-btn');

    // Language Color Map (Authentic GitHub Language Palette)
    const languageColors = {
        'Go': '#00ADD8',
        'Swift': '#F05138',
        'TypeScript': '#3178C6',
        'JavaScript': '#F7DF1E',
        'Python': '#3572A5',
        'C': '#555555',
        'C++': '#F34B7D',
        'Rust': '#DEA584',
        'Dart': '#00B4AB',
        'HTML': '#E34F26',
        'CSS': '#563D7C',
        'Shell': '#89E051',
        'Kotlin': '#A97BFF'
    };

    // Curated Craftsmanship & Domain Capability Metadata
    const repoCraftsmanship = {
        'warpq': {
            badge: 'Go • WARP MASQUE',
            highlight: 'Local Keygen & Multi-Client Export',
            icon: 'fa-key'
        },
        'yt-spd': {
            badge: 'Rust • YouTube Probe',
            highlight: 'Latency, Throughput & 4K Verdict',
            icon: 'fa-gauge-high'
        },
        'IPGeo': {
            badge: 'Flutter • Web & Android',
            highlight: 'Multi-Provider Geo Consensus',
            icon: 'fa-map-location-dot'
        },
        'decider-studio': {
            badge: 'Vue 3 • Spacefast',
            highlight: 'Multimodal Decisions & Extractions',
            icon: 'fa-scale-balanced'
        },
        'iploc': {
            badge: 'Rust • BGP & RDAP',
            highlight: 'Exit IP & Physical Geo Verifier',
            icon: 'fa-location-crosshairs'
        },
        'read-along': {
            badge: 'SwiftUI • PDFKit',
            highlight: 'Synchronized PDF & Audio Reader',
            icon: 'fa-book-open'
        },
        'auto-click': {
            badge: 'Android • Accessibility',
            highlight: 'Floating-Hand Auto Tapper',
            icon: 'fa-hand-pointer'
        },
        'zenmux-chat': {
            badge: 'EdgeOne • AI Workstation',
            highlight: 'Serverless Multimodal AI Workstation',
            icon: 'fa-microchip'
        },
        'fast-furigana': {
            badge: 'Japanese Furigana',
            highlight: 'Instant Furigana Injection Engine',
            icon: 'fa-language'
        },
        'Glance': {
            badge: 'AppKit • Vision AI',
            highlight: 'Instant Screen Capture & Insight',
            icon: 'fa-eye'
        },
        'tranz-video': {
            badge: 'OCR & Video',
            highlight: 'In-Stream Subtitle Extraction',
            icon: 'fa-closed-captioning'
        },
        'tranz': {
            badge: 'AppKit • Accessibility',
            highlight: 'In-Place macOS LLM Injection',
            icon: 'fa-wand-magic-sparkles'
        },
        'clash_forge': {
            badge: 'Multi-Protocol Core',
            highlight: 'Automated YAML Proxy Pipeline',
            icon: 'fa-shield-halved'
        },
        'gllm': {
            badge: 'Multi-Agent CLI',
            highlight: 'Autonomous LLM Workflows & MCP',
            icon: 'fa-terminal'
        },
        'gllm-companion': {
            badge: 'IDE Workspace Bridge',
            highlight: 'Native Inline Diff & Context Sync',
            icon: 'fa-code-compare'
        },
        'tunnel-worker': {
            badge: 'Cloudflare Edge',
            highlight: 'Zero-Trust Global Edge Tunnel',
            icon: 'fa-network-wired'
        },
        'auto-wechat': {
            badge: 'CV Computer Vision',
            highlight: 'Non-Invasive GUI Driver',
            icon: 'fa-eye'
        },
        'unlock-wechat': {
            badge: 'Low-Level C Mutex',
            highlight: 'Multi-Instance Process Unlocker',
            icon: 'fa-lock-open'
        },
        'EverEtch': {
            badge: 'Spaced Repetition',
            highlight: 'Offline-First AI Vocabulary',
            icon: 'fa-brain'
        },
        'media_downloader': {
            badge: 'Chromium Sniffer',
            highlight: 'Automated Stream Extractor',
            icon: 'fa-download'
        },
        'atom-updater': {
            badge: 'Self-Updating Daemon',
            highlight: 'Atomic Binary Rollback Engine',
            icon: 'fa-arrows-rotate'
        },
        'tts-mcp-server': {
            badge: 'MCP Protocol',
            highlight: 'Google Neural Speech Server',
            icon: 'fa-server'
        },
        'copilot_sidebar': {
            badge: 'DOM Prompt Engine',
            highlight: 'Contextual AI Web Extractor',
            icon: 'fa-table-columns'
        },
        'speechie': {
            badge: 'Instant Hotkey TTS',
            highlight: 'Lightweight Web Audio Reader',
            icon: 'fa-volume-high'
        },
        'SakanaVision': {
            badge: 'Native Window Hook',
            highlight: 'Global Japanese In-Place OCR',
            icon: 'fa-language'
        },
        'SakanaLens': {
            badge: 'Python Vision Pipeline',
            highlight: 'Hotkeyed Screen Translator',
            icon: 'fa-magnifying-glass'
        },
        'GVoice': {
            badge: 'Gemini Audio Engine',
            highlight: 'Desktop Neural Speech Synthesis',
            icon: 'fa-microphone-lines'
        },
        'KokoroVoice': {
            badge: 'Local Neural Model',
            highlight: 'Kokoro-82M Zero-Token TTS',
            icon: 'fa-wave-square'
        }
    };

    // Category Classification Classifier
    function getCategoryForRepo(repo) {
        const name = (repo.name || '').toLowerCase();
        const type = (repo.type || '').toLowerCase();
        const desc = (repo.description || '').toLowerCase();

        const isAI = type.includes('agent') || type.includes('cli') || type.includes('mcp') || type.includes('workstation') || type.includes('ai') ||
                     name.includes('gllm') || name === 'glance' || name.includes('zenmux') || name.includes('decider') || desc.includes('llm') || desc.includes('model') || desc.includes('copilot') || desc.includes('ai') || desc.includes('openrouter');
        
        const isNative = type.includes('macos') || type.includes('native') || type.includes('cv') ||
                         name === 'tranz' || name === 'glance' || name.includes('sakana') || name.includes('wechat');

        const isExtension = type.includes('extension') || type.includes('chrome') || type.includes('vs code');

        const isVoice = type.includes('tts') || type.includes('voice') || name.includes('voice') || 
                        name.includes('speech') || name.includes('tts') || desc.includes('text-to-speech');

        const isTools = type.includes('worker') || type.includes('proxy') || type.includes('package') || 
                        type.includes('learning') || type.includes('android') || type.includes('geoip') || name === 'auto-click' || name === 'ipgeo' || name === 'iploc' || name === 'yt-spd' || name === 'warpq' || name.includes('decider') || name.includes('tunnel') || name.includes('updater') || name.includes('clash') || name.includes('zenmux');

        return { isAI, isNative, isExtension, isVoice, isTools };
    }

    function matchesCategory(repo, filter) {
        if (filter === 'all') return true;
        const cat = getCategoryForRepo(repo);
        switch (filter) {
            case 'ai-agent': return cat.isAI;
            case 'macos-native': return cat.isNative;
            case 'extensions': return cat.isExtension;
            case 'voice-audio': return cat.isVoice;
            case 'tools-edge': return cat.isTools;
            default: return true;
        }
    }

    // 4. Fetch Repos and Initialize Engine
    fetch('./repos.json?v=' + Date.now())
        .then(res => {
            if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
            return res.json();
        })
        .then(repos => {
            allRepos = repos;
            updateTelemetryKPIs(repos);
            updateFilterCounts(repos);
            renderProjects();
        })
        .catch(err => {
            console.error('Failed to load repos.json:', err);
            if (projectContainer) {
                projectContainer.innerHTML = `
                    <div class="empty-state glass-card" style="grid-column: 1/-1;">
                        <i class="fas fa-exclamation-triangle" style="font-size: 2.5rem; color: #ef4444; margin-bottom: 1rem;"></i>
                        <h3>Unable to load project data</h3>
                        <p style="color: var(--text-secondary);">${err.message}</p>
                    </div>
                `;
            }
        });

    // 5. KPI Telemetry Calculator
    function updateTelemetryKPIs(repos) {
        const totalProjectsElem = document.getElementById('kpi-projects-count');
        const totalDomainsElem = document.getElementById('kpi-domains-count');
        const totalLangsElem = document.getElementById('kpi-langs-count');

        if (totalProjectsElem) animateValue(totalProjectsElem, 0, repos.length, 800);

        // Core domain categories (AI & CLI, macOS Native, Extensions, Voice & TTS, Tools & Edge)
        const domainCount = 6;
        if (totalDomainsElem) animateValue(totalDomainsElem, 0, domainCount, 800);

        const uniqueLangs = new Set(repos.map(r => r.language).filter(Boolean));
        if (totalLangsElem) animateValue(totalLangsElem, 0, uniqueLangs.size, 800);
    }

    function updateFilterCounts(repos) {
        const countAll = document.getElementById('count-all');
        const countAI = document.getElementById('count-ai');
        const countNative = document.getElementById('count-native');
        const countExt = document.getElementById('count-ext');
        const countVoice = document.getElementById('count-voice');
        const countTools = document.getElementById('count-tools');

        if (countAll) countAll.textContent = repos.length;
        if (countAI) countAI.textContent = repos.filter(r => matchesCategory(r, 'ai-agent')).length;
        if (countNative) countNative.textContent = repos.filter(r => matchesCategory(r, 'macos-native')).length;
        if (countExt) countExt.textContent = repos.filter(r => matchesCategory(r, 'extensions')).length;
        if (countVoice) countVoice.textContent = repos.filter(r => matchesCategory(r, 'voice-audio')).length;
        if (countTools) countTools.textContent = repos.filter(r => matchesCategory(r, 'tools-edge')).length;
    }

    // Number Animation Helper
    function animateValue(element, start, end, duration) {
        if (start === end) {
            element.textContent = end;
            return;
        }
        const range = end - start;
        let current = start;
        const increment = end > start ? 1 : -1;
        const stepTime = Math.abs(Math.floor(duration / range)) || 20;
        const timer = setInterval(() => {
            current += increment;
            element.textContent = current;
            if (current === end) {
                clearInterval(timer);
            }
        }, stepTime);
    }

    // 6. Project Rendering & Filtering Core
    function renderProjects() {
        if (!projectContainer) return;

        // Filter by Category and Search Query
        let filtered = allRepos.filter(repo => {
            const matchesCat = matchesCategory(repo, currentFilter);
            if (!matchesCat) return false;

            if (!currentSearchQuery) return true;

            const q = currentSearchQuery.toLowerCase();
            const name = (repo.name || '').toLowerCase();
            const desc = (repo.description || '').toLowerCase();
            const type = (repo.type || '').toLowerCase();
            const lang = (repo.language || '').toLowerCase();

            return name.includes(q) || desc.includes(q) || type.includes(q) || lang.includes(q);
        });

        // Apply Sorting
        if (currentSort === 'name') {
            filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        } else if (currentSort === 'language') {
            filtered.sort((a, b) => (a.language || '').localeCompare(b.language || ''));
        }

        // Update Results Count Text
        if (resultsCountText) {
            resultsCountText.textContent = `Showing ${filtered.length} of ${allRepos.length} projects`;
        }

        // Handle Empty State
        if (filtered.length === 0) {
            projectContainer.innerHTML = '';
            if (emptyState) emptyState.style.display = 'flex';
            return;
        } else {
            if (emptyState) emptyState.style.display = 'none';
        }

        // Clear Container and Construct DOM Elements
        projectContainer.innerHTML = '';

        filtered.forEach((repo, idx) => {
            const delay = (idx % 6) * 0.08 + 's';
            const langColor = languageColors[repo.language] || 'var(--accent-indigo)';
            const isPrivate = Boolean(repo.isPrivate || repo.private);
            const meta = repoCraftsmanship[repo.name] || {
                badge: repo.type || 'Engineering Tool',
                highlight: repo.type || 'System Utility',
                icon: 'fa-cube'
            };

            const domainPillHTML = isPrivate
                ? `<span class="media-domain-pill private-pill"><i class="fas fa-lock text-amber"></i> ${meta.badge}</span>`
                : `<span class="media-domain-pill"><i class="fas ${meta.icon}"></i> ${meta.badge}</span>`;

            const exploreBubbleHTML = isPrivate
                ? `<span class="explore-icon-bubble private-bubble" aria-hidden="true" title="Private System"><i class="fas fa-lock"></i></span>`
                : `<span class="explore-icon-bubble" aria-hidden="true"><i class="fas fa-arrow-up-right-from-square"></i></span>`;

            const actionPillHTML = isPrivate
                ? `<div class="action-explore-pill private-action"><i class="fas fa-lock text-amber"></i><span>Private Access</span></div>`
                : `<div class="action-explore-pill"><span>View Architecture</span><i class="fas fa-arrow-right explore-arrow" aria-hidden="true"></i></div>`;

            const cardHTML = `
                <a href="${repo.html_url}" class="project-card-link ${isPrivate ? 'is-private-card' : ''}" ${isPrivate ? 'data-is-private="true"' : 'target="_blank" rel="noopener noreferrer"'} style="animation-delay: ${delay};" aria-label="Explore ${repo.name} repository">
                    <article class="project-card">
                        <div class="project-media-wrapper">
                            <img src="./images/${repo.name}.jpg" alt="${repo.name} Preview" class="project-image" loading="lazy" onerror="if(!this.dataset.pngTried){this.dataset.pngTried='1';this.src='./images/${repo.name}.png';}else{this.onerror=null;this.src='./images/icon.png';}">
                            <div class="media-overlay"></div>
                            <div class="media-shine-sweep" aria-hidden="true"></div>
                            <span class="media-type-badge">${repo.type || 'Tool'}</span>
                            ${domainPillHTML}
                        </div>
                        <div class="project-card-body">
                            <div class="project-header-row">
                                <div class="project-identity-group">
                                    <div class="project-icon-box">
                                        <img src="./images/${repo.name}-icon.png" alt="${repo.name} Icon" class="project-icon-img" loading="lazy" onerror="this.onerror=null;this.src='./images/icon.png';">
                                    </div>
                                    <h3 class="project-title">${repo.name}</h3>
                                </div>
                                ${exploreBubbleHTML}
                            </div>
                            <div class="project-highlight-badge ${isPrivate ? 'private-highlight' : ''}">
                                <i class="fas ${isPrivate ? 'fa-shield-halved text-amber' : 'fa-bolt text-indigo'}"></i>
                                <span>${meta.highlight}</span>
                            </div>
                            <p class="project-desc">${repo.description || 'No description provided.'}</p>
                            <div class="project-card-footer">
                                <div class="language-pill">
                                    <span class="lang-dot" style="background-color: ${langColor};"></span>
                                    <span>${repo.language || 'Plain'}</span>
                                </div>
                                ${actionPillHTML}
                            </div>
                        </div>
                    </article>
                </a>
            `;

            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = cardHTML.trim();
            const cardElement = tempDiv.firstElementChild;

            // Intercept Private Repositories
            if (isPrivate) {
                cardElement.addEventListener('click', (e) => {
                    e.preventDefault();
                    openPrivateModal(repo);
                });
            }

            // Attach Mouse Spotlight Coordinate Tracking with Immediate Enter Sync
            const cardArticle = cardElement.querySelector('.project-card');
            if (cardArticle) {
                const updateCoords = (e) => {
                    const rect = cardArticle.getBoundingClientRect();
                    const x = e.clientX - rect.left;
                    const y = e.clientY - rect.top;
                    cardArticle.style.setProperty('--mouse-x', `${x}px`);
                    cardArticle.style.setProperty('--mouse-y', `${y}px`);
                };
                cardArticle.addEventListener('mouseenter', updateCoords, { passive: true });
                cardArticle.addEventListener('mousemove', updateCoords, { passive: true });
            }

            projectContainer.appendChild(cardElement);
        });
    }

    // 7. Event Listeners for Controls
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            currentSearchQuery = e.target.value.trim();
            if (searchClearBtn) {
                searchClearBtn.style.display = currentSearchQuery ? 'flex' : 'none';
            }
            renderProjects();
        });
    }

    if (searchClearBtn) {
        searchClearBtn.addEventListener('click', () => {
            if (searchInput) {
                searchInput.value = '';
                currentSearchQuery = '';
                searchClearBtn.style.display = 'none';
                searchInput.focus();
                renderProjects();
            }
        });
    }

    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => {
                c.classList.remove('active');
                c.setAttribute('aria-selected', 'false');
            });
            chip.classList.add('active');
            chip.setAttribute('aria-selected', 'true');
            currentFilter = chip.getAttribute('data-filter') || 'all';
            renderProjects();
        });
    });

    if (sortSelect) {
        sortSelect.addEventListener('change', (e) => {
            currentSort = e.target.value;
            renderProjects();
        });
    }

    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', () => {
            currentFilter = 'all';
            currentSearchQuery = '';
            currentSort = 'featured';

            if (searchInput) {
                searchInput.value = '';
                if (searchClearBtn) searchClearBtn.style.display = 'none';
            }
            if (sortSelect) sortSelect.value = 'featured';

            filterChips.forEach(c => {
                const isAll = c.getAttribute('data-filter') === 'all';
                c.classList.toggle('active', isAll);
                c.setAttribute('aria-selected', isAll ? 'true' : 'false');
            });

            renderProjects();
        });
    }

    // 8. Theme Management Subsystem
    function initializeTheme() {
        const savedTheme = localStorage.getItem('theme');
        const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const theme = savedTheme || (systemPrefersDark ? 'dark' : 'light');

        document.documentElement.setAttribute('data-theme', theme);

        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', toggleTheme);
        }

        // Listen for OS Theme Changes
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (!localStorage.getItem('theme')) {
                const newTheme = e.matches ? 'dark' : 'light';
                document.documentElement.setAttribute('data-theme', newTheme);
            }
        });
    }

    function toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';

        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
    }

    // 9. Private Repository Access Modal Subsystem
    const privateModal = document.getElementById('private-repo-modal');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const modalDismissBtn = document.getElementById('modal-dismiss-btn');
    const modalRepoName = document.getElementById('modal-repo-name');
    const modalRepoDesc = document.getElementById('modal-repo-desc');
    const modalIconImg = document.getElementById('modal-repo-icon');

    function openPrivateModal(repo) {
        if (!privateModal) return;
        if (modalRepoName) modalRepoName.textContent = repo.name;
        if (modalRepoDesc) modalRepoDesc.textContent = repo.description || 'This codebase is maintained as an internal proprietary engineering system.';
        if (modalIconImg) {
            modalIconImg.src = `./images/${repo.name}-icon.png`;
            modalIconImg.onerror = () => { modalIconImg.src = './images/icon.png'; };
        }
        privateModal.classList.add('active');
        privateModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closePrivateModal() {
        if (!privateModal) return;
        privateModal.classList.remove('active');
        privateModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closePrivateModal);
    if (modalDismissBtn) modalDismissBtn.addEventListener('click', closePrivateModal);
    if (privateModal) {
        privateModal.addEventListener('click', (e) => {
            if (e.target === privateModal) closePrivateModal();
        });
    }
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && privateModal && privateModal.classList.contains('active')) {
            closePrivateModal();
        }
    });
});
