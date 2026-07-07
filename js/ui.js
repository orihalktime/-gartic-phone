// ui.js — Управление интерфейсом (v2 — исправлено)
const UI = (() => {
    const screens = {
        menu: document.getElementById('screen-menu'),
        lobby: document.getElementById('screen-lobby'),
        input: document.getElementById('screen-input'),
        history: document.getElementById('screen-history')
    };

    function showScreen(name) {
        Object.values(screens).forEach(s => s.classList.remove('active'));
        if (screens[name]) screens[name].classList.add('active');
    }

    function showError(message) {
        document.getElementById('error-message').textContent = message;
        document.getElementById('error-overlay').style.display = 'flex';
    }

    function hideError() {
        document.getElementById('error-overlay').style.display = 'none';
    }

    function showConnectionStatus(message) {
        document.getElementById('connection-status').textContent = message;
        document.getElementById('connection-overlay').style.display = 'flex';
    }

    function hideConnectionStatus() {
        document.getElementById('connection-overlay').style.display = 'none';
    }

    function setRoomCode(code) {
        document.getElementById('room-code').textContent = code;
    }

    function updatePlayersList(players) {
        const ul = document.getElementById('players-list');
        ul.innerHTML = '';
        players.forEach((p, i) => {
            const li = document.createElement('li');
            const isHost = (i === 0);
            li.className = isHost ? 'is-host' : '';
            li.innerHTML = `
                <span class="player-dot"></span>
                <span>${escapeHtml(p.name)}${isHost ? ' ★' : ''}</span>
            `;
            ul.appendChild(li);
        });
    }

    function showStartButton(show) {
        document.getElementById('btn-start').style.display = show ? 'block' : 'none';
        document.getElementById('waiting-text').style.display = show ? 'none' : 'block';
    }

    function showLobbySettings(show) {
        document.getElementById('lobby-settings').style.display = show ? 'block' : 'none';
    }

    function setupRoundScreen(round, totalRounds, assignedSentence) {
        const displayRound = round + 1;
        document.getElementById('round-label').textContent = `Раунд ${displayRound} / ${totalRounds + 1}`;

        const promptArea = document.getElementById('prompt-area');
        const promptText = document.getElementById('prompt-text');

        if (round === 0) {
            promptArea.style.display = 'block';
            promptText.textContent = 'Напишите своё исходное предложение:';
        } else {
            promptArea.style.display = 'block';
            promptText.textContent = `Предложение от предыдущего игрока:\n"${assignedSentence}"`;
        }

        const textarea = document.getElementById('input-sentence');
        textarea.value = '';
        document.getElementById('char-count').textContent = '0';
        document.getElementById('waiting-others').style.display = 'none';
        document.getElementById('btn-submit').style.display = 'block';
        textarea.disabled = false;
        document.getElementById('btn-submit').disabled = false;
    }

    function showWaitingOthers() {
        document.getElementById('waiting-others').style.display = 'flex';
        document.getElementById('btn-submit').style.display = 'none';
        document.getElementById('input-sentence').disabled = true;
    }

    function updateTimer(seconds) {
        const el = document.getElementById('timer');
        el.textContent = seconds;
        el.className = 'timer';
        if (seconds <= 10) el.classList.add('danger');
        else if (seconds <= 20) el.classList.add('warning');
    }

    function showHistory(chains, players) {
        const container = document.getElementById('history-chain');
        container.innerHTML = '';

        players.forEach(player => {
            const chain = chains[player.id];
            if (!chain) return;

            const playerDiv = document.createElement('div');
            playerDiv.className = 'chain-player';
            playerDiv.innerHTML = `<h4>${escapeHtml(player.name)}</h4>`;

            chain.forEach((step, i) => {
                const stepDiv = document.createElement('div');
                stepDiv.className = 'chain-step' + (i === 0 ? ' original' : '');

                const label = i === 0 ? 'Исходная фраза' : `Раунд ${i}`;
                const writer = players.find(p => p.id === step.playerId);
                const writerName = writer ? writer.name : '?';

                stepDiv.innerHTML = `
                    <div class="step-label">${label} (${escapeHtml(writerName)})</div>
                    <div class="step-text">${escapeHtml(step.text)}</div>
                `;
                playerDiv.appendChild(stepDiv);

                if (i < chain.length - 1) {
                    const arrow = document.createElement('div');
                    arrow.className = 'chain-arrow';
                    arrow.textContent = '\u2193';
                    playerDiv.appendChild(arrow);
                }
            });

            container.appendChild(playerDiv);
        });
    }

    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;').replace(/\n/g, '<br>');
    }

    return {
        showScreen,
        showError,
        hideError,
        showConnectionStatus,
        hideConnectionStatus,
        setRoomCode,
        updatePlayersList,
        showStartButton,
        showLobbySettings,
        setupRoundScreen,
        showWaitingOthers,
        updateTimer,
        showHistory,
        escapeHtml
    };
})();
