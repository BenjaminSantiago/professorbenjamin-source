(function(host) {
    'use strict';
    const document = host.document || globalThis.document;
    let fontLoaded = !document?.fonts;
    const fontReady = document?.fonts ? document.fonts.load('16px "Dungeon Dialogue"').then(faces => {
        fontLoaded = faces.length > 0;
        if(fontLoaded) document.documentElement.classList.remove('dungeon-font-loading');
        return fontLoaded;
    }).catch(() => false) : Promise.resolve(true);
    if(document?.fonts) document.documentElement.classList.add('dungeon-font-loading');

    function health(element, current, maximum = 5) {
        if(!element) return;
        const value = Math.max(0, Math.min(maximum, Number(current) || 0));
        const stamp = `${value}/${maximum}`;
        if(element.dataset.health === stamp) return;
        element.dataset.health = stamp;
        element.setAttribute('data-dungeon-health', '');
        element.setAttribute('aria-label', `Health: ${value} of ${maximum}`);
        element.replaceChildren();
        const label = document.createElement('span');
        label.className = 'hp-label';
        label.textContent = 'HP';
        label.setAttribute('aria-hidden', 'true');
        element.append(label);
        const hearts = document.createElement('span');
        hearts.className = 'hp-hearts';
        hearts.setAttribute('aria-hidden', 'true');
        for(let index = 0; index < Math.ceil(value / maximum * 5); index++) {
            const heart = document.createElement('span');
            heart.className = 'dungeon-heart';
            heart.textContent = '\u2665';
            hearts.append(heart);
        }
        element.append(hearts);
    }

    function luminance(hex) {
        if(!/^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(hex || '')) return null;
        const text = hex.length === 4 ? [...hex.slice(1)].map(value => value + value).join('') : hex.slice(1);
        const rgb = [0, 2, 4].map(index => parseInt(text.slice(index, index + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    }
    function readableColor(theme = {}) {
        const background = luminance(theme.background) ?? 0;
        const contrast = color => {
            const light = luminance(color);
            return light === null ? 0 : (Math.max(light, background) + 0.05) / (Math.min(light, background) + 0.05);
        };
        const colors = (Array.isArray(theme.colors) ? theme.colors : []).filter(color => contrast(color) >= 4.5).sort((a, b) => contrast(b) - contrast(a));
        return colors[0] || [theme.foreground, '#000000', '#ffffff'].filter(color => contrast(color) >= 4.5).sort((a, b) => contrast(b) - contrast(a))[0] || '#ffffff';
    }
    function applyTheme(theme) {
        if(!theme || !document?.documentElement) return;
        const style = document.documentElement.style;
        if(luminance(theme.background) !== null) style.setProperty('--dungeon-bg', theme.background);
        style.setProperty('--dungeon-text', readableColor(theme));
        style.setProperty('--dungeon-accent', readableColor({ ...theme, colors: [theme.colors?.[1]] }));
    }

    function place(panel) {
        const game = document.getElementById('game');
        if(!game?.getBoundingClientRect) return;
        const rect = game.getBoundingClientRect();
        const available = Math.max(0, rect.width * 0.92);
        const width = panel.dataset.dialogueSize === 'compact' ? Math.min(available, 420) : available;
        const centered = panel.dataset.dialoguePosition === 'center';
        Object.assign(panel.style, { position: 'fixed', top: centered ? `${rect.bottom - rect.height / 2}px` : 'auto', left: `${rect.left + (rect.width - width) / 2}px`, right: 'auto', bottom: centered ? 'auto' : `${host.innerHeight - rect.bottom + rect.height * 0.05}px`, transform: centered ? 'translateY(-50%)' : 'none', width: `${width}px`, maxHeight: `${Math.max(0, rect.height * 0.7)}px` });
    }

    function cornerControls({ exit, restart, onExit, onRestart }) {
        const game = document.getElementById('game');
        const controls = document.createElement('nav');
        controls.className = 'dungeon-corner-actions';
        controls.setAttribute('aria-label', 'Dungeon controls');
        if(!exit) { exit = document.createElement('button'); exit.type = 'button'; exit.textContent = 'EXIT'; }
        if(!restart) { restart = document.createElement('button'); restart.type = 'button'; restart.textContent = 'RESTART'; }
        if(onExit) exit.addEventListener('click', onExit);
        if(onRestart) restart.addEventListener('click', onRestart);
        controls.append(exit, restart);
        game.append(controls);
        return { exit, restart };
    }

    // Passive messages never focus a control, open a dialog, or stop the world.
    // Overflow waits its turn; each message gets its full lifetime when visible.
    function statusQueue({ container, maximum = 4 }) {
        const visible = [], pending = [];
        let now = 0;
        container.classList.add('dungeon-statuses');
        container.setAttribute('role', 'log');
        container.setAttribute('aria-live', 'polite');
        container.setAttribute('aria-relevant', 'additions text');
        container.hidden = true;
        function refresh() {
            while(visible.length < maximum && pending.length) {
                const entry = pending.shift();
                entry.expiresAt = now + entry.duration;
                visible.push(entry);
                container.append(entry.node);
            }
            let previousTitle = '';
            for(const entry of visible) {
                entry.heading.hidden = !entry.title || entry.title === previousTitle;
                previousTitle = entry.title;
            }
            container.hidden = visible.length === 0;
        }
        function push(message, { title = '', duration = 4000, key } = {}) {
            const existing = key && [...visible, ...pending].find(entry => entry.key === key);
            if(existing) {
                existing.text.textContent = String(message);
                existing.expiresAt = now + duration;
                existing.duration = duration;
                return;
            }
            const node = document.createElement('div');
            node.className = 'dungeon-status-entry';
            const heading = document.createElement('h2');
            heading.className = 'dungeon-title';
            heading.textContent = title;
            const text = document.createElement('p');
            text.className = 'dungeon-status';
            text.textContent = String(message);
            node.append(heading, text);
            pending.push({ node, heading, text, title, duration, key });
            refresh();
        }
        function remove(key) {
            for(const entries of [visible, pending]) for(let index = entries.length - 1; index >= 0; index--) {
                if(entries[index].key !== key) continue;
                entries[index].node.remove();
                entries.splice(index, 1);
            }
            refresh();
        }
        function update(time) {
            now = time;
            for(let index = visible.length - 1; index >= 0; index--) {
                if(visible[index].expiresAt > now) continue;
                visible[index].node.remove();
                visible.splice(index, 1);
            }
            refresh();
        }
        function clear(time = now) { visible.length = 0; pending.length = 0; now = time; container.replaceChildren(); container.hidden = true; }
        return { push, remove, update, clear };
    }

    async function loadContext(onState) {
        const match = host.location.pathname.match(/^\/api\/dungeon\/assets\/campaigns\/(\d+)\//);
        const chamberId = Number(new URLSearchParams(host.location.search).get('chamberId'));
        if(!match || !Number.isSafeInteger(chamberId) || chamberId < 1) return;
        const response = await host.fetch(`/api/dungeon/state?campaignId=${match[1]}`, { cache: 'no-store' });
        if(response.ok) onState({ ...await response.json(), currentChamberId: chamberId });
    }

    function dialogue({ panel, text, actions, controls = [], onReady = () => {} }) {
        text.classList.add('dialogue-text');
        actions.classList.add('dialogue-actions');
        let token = 0, timer = null, fullText = '', count = 0, rate = 1, interval = 32, spoken = false, ready = false, active = false, heldAccelerator = false;
        function finish() {
            if(!active || count < fullText.length || !spoken || ready) return;
            ready = true;
            actions.hidden = false;
            for(const control of controls) control.inert = false;
            panel.removeAttribute?.('data-speaking');
            panel.classList.add('ready');
            onReady();
        }
        function tick() {
            if(!active) return;
            count = Math.min(fullText.length, count + Math.ceil(rate));
            text.textContent = fullText.slice(0, count);
            finish();
            if(count < fullText.length) timer = setTimeout(tick, interval);
        }
        function accelerate() {
            if(!active || ready) return false;
            rate = 3;
            host.DungeonStandards.speech.accelerate?.(host.DungeonStandards.SPEECH_FAST_RATE);
            return true;
        }
        function reveal() {
            if(!active || ready) return false;
            clearTimeout(timer);
            count = fullText.length;
            text.textContent = fullText;
            accelerate();
            finish();
            return true;
        }
        function stop() {
            token++;
            active = false;
            panel.classList.remove('ready');
            clearTimeout(timer);
            host.DungeonStandards.speech.stop();
        }
        function show(line, speaker = 'narrator', { instant = false, speak = true } = {}) {
            stop();
            const current = token;
            active = true; ready = false; spoken = false; rate = 1; count = 0; interval = 32;
            fullText = String(line);
            text.textContent = '';
            actions.hidden = true;
            for(const control of controls) control.inert = true;
            panel.setAttribute('data-speaking', '');
            panel.setAttribute('tabindex', '-1');
            place(panel);
            panel.focus?.({ preventScroll: true });
            let started = false;
            function begin(info = {}) {
                if(started || !active || token !== current) return;
                started = true;
                if(instant) { count = fullText.length; spoken = true; }
                if(Number.isFinite(info.duration) && fullText.length) interval = Math.max(12, Math.min(80, info.duration * 1000 / fullText.length));
                tick();
            }
            if(!speak) { spoken = true; begin(); return; }
            Promise.resolve(host.DungeonStandards.speech.say(fullText, speaker, { onStart: begin })).then(() => {
                if(!active || token !== current) return;
                spoken = true;
                begin(); // Audio unavailable: keep the text and controls usable.
                finish();
            });
        }
        panel.addEventListener('keydown', event => {
            if((event.key === 'Enter' || event.key === ' ') && active && (!ready || heldAccelerator || event.repeat)) {
                event.preventDefault();
                event.stopImmediatePropagation();
                heldAccelerator = true;
                if(event.key === 'Enter') reveal();
                else accelerate();
            }
        }, true);
        panel.addEventListener('keyup', event => { if(event.key === 'Enter' || event.key === ' ') heldAccelerator = false; });
        host.addEventListener?.('resize', () => place(panel));
        host.addEventListener?.('scroll', () => place(panel));
        return { show, stop, accelerate, reveal, get ready() { return ready; }, get text() { return fullText; } };
    }

    host.DungeonUI = Object.freeze({ health, readableColor, applyTheme, dialogue, statusQueue, cornerControls, loadContext, fontReady, get fontLoaded() { return fontLoaded; } });
    host.addEventListener?.('message', event => {
        if(event.source === host.parent && event.origin === host.location?.origin && event.data?.type === 'professorbenjamin:theme') applyTheme(event.data.theme);
    });
})(typeof window === 'undefined' ? globalThis : window);
