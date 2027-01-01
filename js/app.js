/* js/app.js */
document.addEventListener('DOMContentLoaded', () => {

    // ─── Tab visibility tracking (para pausar el timer cuando el usuario está en otra pestaña) ───
    let isTabActive = !document.hidden;
    document.addEventListener("visibilitychange", () => {
        isTabActive = !document.hidden;
    });

    // ─── Timer de estudio (1 tick por segundo) ───
    setInterval(() => {
        if (isTabActive && typeof STATE !== 'undefined') {
            STATE.updateStudyTime(1);
        }
    }, 1000);

    // ─── Auto-save al cerrar ───
    window.addEventListener('beforeunload', () => {
        if (typeof STATE !== 'undefined') STATE.saveTimeOnly();
    });

    // ─── Navegación entre tabs (con hash routing) ───
    const navBtns = document.querySelectorAll('.nav-btn');

    function activateTab(targetId, updateHash = true) {
        const targetSection = document.getElementById(targetId);
        if (!targetSection) return;

        const currentSection = document.querySelector('.view-section.active');
        if (targetSection === currentSection) return;

        // Update nav buttons
        navBtns.forEach(b => b.classList.remove('active'));
        const btn = document.querySelector(`.nav-btn[data-target="${targetId}"]`);
        if (btn) btn.classList.add('active');

        // Switch sections
        if (currentSection) currentSection.classList.remove('active');
        targetSection.classList.add('active');

        // Hooks específicos
        if (targetId === 'tab-profile') {
            renderBadges();
            handleRankUpSound();
        }

        // Actualizar hash sin crear entrada de historial
        if (updateHash) {
            const hash = '#' + targetId.replace('tab-', '');
            if (window.location.hash !== hash) {
                history.replaceState(null, '', hash);
            }
        }
    }

    function handleRankUpSound() {
        if (typeof STATE !== 'undefined' && typeof AUDIO !== 'undefined') {
            const currentRank = STATE.getRank().name;
            if (STATE.lastRank !== null && STATE.lastRank !== currentRank) {
                AUDIO.playLevelUp();
            }
            STATE.lastRank = currentRank;
            STATE.save();
        }
    }

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            activateTab(btn.getAttribute('data-target'), true);
        });
    });

    // Hash routing: activar tab al cargar si hay hash en la URL
    (function initFromHash() {
        const hash = window.location.hash.replace('#', '');
        if (!hash) return;
        const targetId = hash.startsWith('tab-') ? hash : 'tab-' + hash;
        if (document.getElementById(targetId)) {
            activateTab(targetId, false);
        }
    })();

    // Hashchange: navegación del navegador (back/forward) o edición manual del hash
    window.addEventListener('hashchange', () => {
        const hash = window.location.hash.replace('#', '');
        if (!hash) return;
        const targetId = hash.startsWith('tab-') ? hash : 'tab-' + hash;
        if (document.getElementById(targetId)) {
            activateTab(targetId, false);
        }
    });

    // ─── Diccionario: filtros, búsqueda, opciones ───
    const filterChips = document.querySelectorAll('#dict-filter-chips .chip');
    const searchInput = document.getElementById('dict-search');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const searchBtn = document.getElementById('search-btn');
    const randomRepasitoBtn = document.getElementById('random-repasito-btn');
    const toggleSoundsBtn = document.getElementById('toggle-sounds-btn');
    const toggleThemeBtn = document.getElementById('toggle-theme-btn');
    const refreshDataBtn = document.getElementById('refresh-data-btn');
    const exportProgressBtn = document.getElementById('export-progress-btn');
    const importProgressBtn = document.getElementById('import-progress-btn');
    const importFileInput = document.getElementById('import-file-input');

    if (randomRepasitoBtn) {
        randomRepasitoBtn.addEventListener('click', () => {
            if (typeof DICTIONARY !== 'undefined') DICTIONARY.startRandomReview();
        });
    }

    if (toggleSoundsBtn) {
        toggleSoundsBtn.addEventListener('click', () => {
            if (typeof STATE !== 'undefined') STATE.toggleSounds();
        });
    }

    if (toggleThemeBtn) {
        toggleThemeBtn.addEventListener('click', () => {
            if (typeof STATE !== 'undefined') STATE.toggleTheme();
        });
    }

    if (refreshDataBtn) {
        refreshDataBtn.addEventListener('click', () => refreshAllData());
    }

    if (exportProgressBtn) {
        exportProgressBtn.addEventListener('click', () => exportProgress());
    }

    if (importProgressBtn && importFileInput) {
        importProgressBtn.addEventListener('click', () => importFileInput.click());
        importFileInput.addEventListener('change', importProgress);
    }

    // Input de búsqueda: mostrar/ocultar botón X y desactivar chips al tipear manualmente
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            if (clearSearchBtn) {
                clearSearchBtn.style.display = searchInput.value.length > 0 ? 'block' : 'none';
            }
            // Al escribir manualmente, los chips ya no representan el filtro activo
            filterChips.forEach(c => c.classList.remove('active'));
            if (searchInput.value === '') {
                const allChip = document.querySelector('#dict-filter-chips .chip[data-filter="all"]');
                if (allChip) allChip.classList.add('active');
            }
        });
    }

    if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            clearSearchBtn.style.display = 'none';
            searchInput.focus();
            searchInput.dispatchEvent(new Event('input'));
        });
    }

    // Botón buscar: shake si 0 resultados
    if (searchBtn && searchInput) {
        searchBtn.addEventListener('click', () => {
            const countEl = document.getElementById('dict-results-count');
            const resultsText = countEl ? countEl.textContent : "";
            const match = resultsText.match(/\d+/);
            const count = match ? parseInt(match[0]) : 0;

            if (searchInput.value.trim() !== "" && count === 0) {
                searchBtn.classList.add('shake');
                if (typeof AUDIO !== 'undefined') AUDIO.playError();
                setTimeout(() => searchBtn.classList.remove('shake'), 500);
            }
        });
    }

    // Chips de filtro: activan el filtro llamando DICTIONARY.render() directo
    // (sin disparar 'input' event → evita doble render y no toca la lógica de tipeo manual)
    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');

            const filter = chip.getAttribute('data-filter');

            if (searchInput) {
                searchInput.value = (filter === 'all') ? '' : filter;
                if (clearSearchBtn) {
                    clearSearchBtn.style.display = searchInput.value.length > 0 ? 'block' : 'none';
                }
                if (typeof DICTIONARY !== 'undefined') {
                    DICTIONARY.render(searchInput.value);
                }
            }
        });
    });

    // ─── Canvas de estrellas (con DPR para pantallas retina) ───
    const canvas = document.getElementById('starsCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        let cssWidth = 0;
        let cssHeight = 0;

        function resizeCanvas() {
            const dpr = window.devicePixelRatio || 1;
            const parent = canvas.parentElement;
            cssWidth = parent.offsetWidth;
            cssHeight = parent.offsetHeight;
            // Backing store a resolución nativa
            canvas.width = cssWidth * dpr;
            canvas.height = cssHeight * dpr;
            // Tamaño visual en CSS pixels
            canvas.style.width = cssWidth + 'px';
            canvas.style.height = cssHeight + 'px';
            // Escalar el contexto para dibujar con coordenadas CSS
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();

        const stars = [];
        for (let i = 0; i < 50; i++) {
            stars.push({
                x: Math.random() * cssWidth,
                y: Math.random() * cssHeight,
                size: Math.random() * 2,
                speed: Math.random() * 0.5 + 0.1
            });
        }

        function animate() {
            ctx.clearRect(0, 0, cssWidth, cssHeight);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';

            stars.forEach(star => {
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
                ctx.fill();

                star.y -= star.speed;
                if (star.y < 0) {
                    star.y = cssHeight;
                    star.x = Math.random() * cssWidth;
                }
            });

            requestAnimationFrame(animate);
        }
        animate();
    }
});

/* ═══════════════════════════════════════════════
   Actualización de datos (REAL: borra caches + reload)
   ═══════════════════════════════════════════════ */
async function refreshAllData() {
    const btn = document.getElementById('refresh-data-btn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⌛...';
    }

    if (typeof AUDIO !== 'undefined') AUDIO.playPop();

    try {
        // 1) Borrar SOLO los caches de la app (no los de terceros)
        if ('caches' in window) {
            const cacheNames = await caches.keys();
            for (const name of cacheNames) {
                if (name.startsWith('yachakuna')) {
                    await caches.delete(name);
                }
            }
        }

        // 2) Desregistrar el Service Worker para forzar recarga fresca
        if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            for (const reg of registrations) {
                await reg.unregister();
            }
        }

        // 3) Avisar y recargar (la próxima carga bajará todo de nuevo)
        alert("✅ Contenido actualizado.\n\nLa app se va a recargar para aplicar los cambios.");
        window.location.reload();
    } catch (e) {
        console.error("Error al actualizar:", e);
        alert("❌ Error al actualizar: " + e.message);
        if (btn) {
            btn.disabled = false;
            btn.textContent = '🔄 Actualizar';
        }
    }
}

/* ═══════════════════════════════════════════════
   Export / Import de progreso
   ═══════════════════════════════════════════════ */
function exportProgress() {
    if (window.STATE) window.STATE.save();
    if (typeof AUDIO !== 'undefined') AUDIO.playPop();

    const backup = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('rimay_')) {
            backup[key] = localStorage.getItem(key);
        }
    }

    if (Object.keys(backup).length === 0) {
        alert("No se encontró progreso guardado para exportar.");
        return;
    }

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const date = new Date().toISOString().split('T')[0];

    const a = document.createElement('a');
    a.href = url;
    a.download = `yachakuna_progreso_${date}.json`;
    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 100);
}

function importProgress(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (typeof AUDIO !== 'undefined') AUDIO.playPop();

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            const keys = Object.keys(data);
            const hasRimayKeys = keys.some(k => k.startsWith('rimay_'));

            if (!hasRimayKeys) {
                throw new Error("El archivo no parece ser un respaldo válido de Yachakuna.");
            }

            if (confirm("⚠️ Al importar se sobrescribirá tu progreso actual por el contenido del archivo. ¿Deseas continuar?")) {
                // Limpiar entradas previas de la app (iterar al revés para evitar saltos de índice)
                for (let i = localStorage.length - 1; i >= 0; i--) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('rimay_')) {
                        localStorage.removeItem(key);
                    }
                }

                // Insertar nuevos datos
                keys.forEach(key => {
                    if (key.startsWith('rimay_')) {
                        localStorage.setItem(key, data[key]);
                    }
                });

                alert("✅ Progreso restaurado con éxito. La aplicación se reiniciará.");
                window.location.reload();
            }
        } catch (err) {
            console.error("Error al importar:", err);
            alert("❌ Error al importar el archivo: " + err.message);
        }
        // Limpiar el input para permitir re-importar el mismo archivo
        event.target.value = '';
    };
    reader.readAsText(file);
}

/* ═══════════════════════════════════════════════
   Renderizado de insignias en Perfil
   ═══════════════════════════════════════════════ */
function renderBadges() {
    const container = document.getElementById('badges-container');
    if (!container || !window.STATE || !window.STATE.badges) return;

    container.innerHTML = '';

    const shareBadges = {
        'share_1': { icon: '📢', name: 'Primer Eco' },
        'share_5': { icon: '🏔️', name: 'Vocero de los Andes' },
        'share_15': { icon: '👑', name: 'Gran Amauta Digital' }
    };

    Object.keys(window.STATE.badges).forEach(id => {
        const data = shareBadges[id];
        if (!data) return;

        const badgeEl = document.createElement('div');
        badgeEl.className = 'badge-item';
        badgeEl.title = `${data.name}: Desbloqueada por compartir logros.`;
        badgeEl.innerHTML = `<span class="badge-icon">${data.icon}</span>`;
        container.appendChild(badgeEl);
    });
}