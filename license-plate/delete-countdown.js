/*
    License Plate Photo Logger
    Revision: 1.2.34
    Description: Live lockout countdown with commentary, shown after a wrong delete password.
*/
(function () {
    const QUIPS = [
        'Nope. The plates are safe for now.',
        'Officer, this person right here.',
        'Pulled over for reckless password guessing.',
        'Take a lap around the parking lot.',
        'The delete button is in timeout. So are you.',
        'Have you tried remembering it?',
        'Recalculating your life choices...',
        'Caps Lock says hello.',
        'This is the DMV line experience, free of charge.',
    ];

    function formatTime(seconds) {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        return (h ? `${h}h ` : '') + (h || m ? `${m}m ` : '') + `${s}s`;
    }

    // Counts down in `element` with `buttons` disabled. Returns a function that cancels it.
    window.startDeleteCountdown = function (element, seconds, buttons) {
        const end = Date.now() + seconds * 1000;
        const first = Math.floor(Math.random() * QUIPS.length);
        let ticks = 0;
        let timer = null;

        function stop() {
            clearInterval(timer);
            buttons.forEach(button => { button.disabled = false; });
        }

        function tick() {
            // Based on the clock, so a background tab does not fall behind.
            const left = Math.ceil((end - Date.now()) / 1000);
            if (left <= 0) {
                stop();
                element.textContent = 'Parole granted. Try again, carefully.';
                return;
            }
            const quip = QUIPS[(first + Math.floor(ticks / 4)) % QUIPS.length];
            element.textContent = `⏳ ${formatTime(left)} - ${quip}`;
            ticks++;
        }

        buttons.forEach(button => { button.disabled = true; });
        timer = setInterval(tick, 1000);
        tick();
        return stop;
    };
})();
