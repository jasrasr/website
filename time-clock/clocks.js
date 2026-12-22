/*
 * Filename   : clocks.js
 * Revision   : 1.0.0
 * Description: Gives each kiosk a unique ID, reports in to clocks.php and shows messages sent from the portal
 * Author     : Jason Lamb (with help from Claude Code CLI)
 * Created    : 2026-12-22
 * Modified   : 2026-12-22
 * Changelog  :
 * 1.0.0  initial release
 */
(() => {
    // Values can come from the URL (#host=..&ip=..&id=.. or ?id=..), e.g. set by kiosk.sh
    const params = new URLSearchParams(location.search);
    new URLSearchParams(location.hash.slice(1)).forEach((v, k) => params.set(k, v));
    if (params.has('preview') || location.hash === '#preview') return; // admin preview, not a real clock

    const STORE = 'tc_clock_id';
    const valid = v => /^[A-Z0-9-]{4,32}$/.test(v || '');

    function newId() {
        const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alike characters
        return 'TC-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => chars[b % chars.length]).join('');
    }

    let id = (params.get('id') || '').toUpperCase();
    if (!valid(id)) id = localStorage.getItem(STORE);
    if (!valid(id)) id = newId();
    localStorage.setItem(STORE, id);

    const host = params.get('host') || '';
    const ip   = (params.get('ip') || '').trim().split(' ')[0];

    const style = document.createElement('style');
    style.textContent = `
        #clock-badge { position: fixed; right: 8px; bottom: calc(25vh + 6px); z-index: 50;
            font: 700 clamp(14px, 1.6vw, 30px) 'Open Sans', Calibri, 'Segoe UI', sans-serif; color: #707372; }
        @media (max-height: 500px) and (orientation: landscape) { #clock-badge { bottom: calc(18vh + 4px); } }
        /* z-index 9000 keeps every emergency overlay (9999 and up) on top of portal messages */
        #clock-message { position: fixed; inset: 0; z-index: 9000; display: none; flex-direction: column;
            align-items: center; justify-content: center; text-align: center; gap: 3vh; padding: 40px;
            background: #000; color: #fff; border: 2vmin solid #CB2C30;
            font-family: 'Open Sans', Calibri, 'Segoe UI', sans-serif; }
        #clock-message.active { display: flex; }
        #clock-message .cm-title { font: 400 4vw 'Century Gothic', Futura, 'Segoe UI', sans-serif;
            text-transform: uppercase; letter-spacing: 0.05em; }
        #clock-message .cm-text { font-size: 7vw; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; max-width: 100%; }
        #clock-message .cm-id { font-size: 3vw; }`;
    document.head.appendChild(style);

    const el = (tag, props, parent) => parent.appendChild(Object.assign(document.createElement(tag), props));

    const badge   = el('div', { id: 'clock-badge', textContent: id }, document.body);
    const overlay = el('div', { id: 'clock-message' }, document.body);
    const title   = el('div', { className: 'cm-title' }, overlay);
    const text    = el('div', { className: 'cm-text' }, overlay);
    const details = el('div', { className: 'cm-id' }, overlay);

    let shown = '';
    let hideTimer = null;

    function hide() {
        overlay.classList.remove('active');
        shown = '';
    }

    function show(message, name) {
        clearTimeout(hideTimer);
        if (!message) return hide();
        const label = name || 'Unnamed clock';
        title.textContent   = message.identify ? 'This clock is' : label;
        text.textContent    = message.identify ? `${label} · ${id}` : message.text;
        details.textContent = [message.identify ? message.text : id, host, ip].filter(Boolean).join('  ·  ');
        overlay.classList.add('active');
        shown = message.id;
        hideTimer = setTimeout(hide, message.remaining * 1000);
    }

    async function heartbeat() {
        try {
            const res = await fetch('clocks.php?action=heartbeat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, host, ip, screen: `${screen.width}x${screen.height}`, ack: shown })
            });
            const data = await res.json();
            if (!data.ok) return;
            badge.textContent = data.name ? `${data.name} · ${id}` : id;
            show(data.message, data.name);
        } catch (err) {
            // offline or server error: keep what is on screen until its timer ends
        }
    }

    heartbeat();
    setInterval(heartbeat, 10 * 1000);
})();
