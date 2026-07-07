// app.js — Главный модуль приложения (v2 — исправлено)
(function() {
    let selectedRounds = 3;

    // ========== MENU ==========
    document.getElementById('btn-create').addEventListener('click', () => {
        const name = document.getElementById('input-name').value.trim();
        if (!name) { UI.showError('Введите имя!'); return; }

        UI.showConnectionStatus('Создание комнаты...');
        Network.createRoom(name, (err, code) => {
            UI.hideConnectionStatus();
            if (err) { UI.showError('Ошибка: ' + err); return; }

            UI.setRoomCode(code);
            UI.showLobbySettings(true);
            UI.showStartButton(false);
            Game.addPlayer(Network.getMyId(), name, true);
            updateLobby();
            UI.showScreen('lobby');
        });
    });

    document.getElementById('btn-join').addEventListener('click', () => {
        const name = document.getElementById('input-name').value.trim();
        if (!name) { UI.showError('Введите имя!'); return; }

        const code = prompt('Введите код комнаты (4 символа):');
        if (!code || code.length !== 4) { UI.showError('Неверный код!'); return; }

        UI.showConnectionStatus('Подключение к комнате...');
        Network.joinRoom(code.toUpperCase(), name, (err) => {
            UI.hideConnectionStatus();
            if (err) { UI.showError('Ошибка: ' + err); return; }

            Game.addPlayer(Network.getMyId(), name, true);
            UI.setRoomCode(code.toUpperCase());
            UI.showScreen('lobby');
        });
    });

    // ========== LOBBY ==========
    document.getElementById('btn-copy-code').addEventListener('click', () => {
        const code = document.getElementById('room-code').textContent;
        navigator.clipboard.writeText(code).then(() => {
            document.getElementById('btn-copy-code').textContent = 'Скопировано!';
            setTimeout(() => { document.getElementById('btn-copy-code').textContent = 'Копировать'; }, 1500);
        });
    });

    document.getElementById('btn-start').addEventListener('click', () => {
        if (!Network.getIsHost()) return;
        const players = Game.getState().players;
        if (players.length < 2) { UI.showError('Нужно минимум 2 игрока!'); return; }

        Network.broadcast({
            type: 'game-start',
            totalRounds: selectedRounds,
            players: players
        });

        Game.startGame(selectedRounds);
        showRoundScreen(0, null);
    });

    document.querySelectorAll('.btn-round').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.btn-round').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedRounds = parseInt(btn.dataset.rounds);
        });
    });

    // ========== INPUT ==========
    document.getElementById('input-sentence').addEventListener('input', function() {
        document.getElementById('char-count').textContent = this.value.length;
    });

    document.getElementById('btn-submit').addEventListener('click', () => {
        const sentence = document.getElementById('input-sentence').value.trim();
        if (!sentence) { UI.showError('Введите предложение!'); return; }

        Game.submitSentence(sentence);
        UI.showWaitingOthers();
    });

    // ========== HISTORY ==========
    document.getElementById('btn-back-menu').addEventListener('click', () => {
        Network.disconnect();
        Game.reset();
        UI.showScreen('menu');
    });

    // ========== NETWORK CALLBACKS ==========
    Network.setOnData((data, fromId) => {
        switch (data.type) {
            case 'player-joined':
                if (Network.getIsHost()) {
                    Game.addPlayer(data.id, data.name, false);
                    Network.sendTo(data.id, {
                        type: 'lobby-sync',
                        players: Game.getState().players
                    });
                    Network.broadcast({
                        type: 'player-list-update',
                        players: Game.getState().players
                    });
                    updateLobby();
                }
                break;

            case 'lobby-sync':
                if (!Network.getIsHost()) {
                    data.players.forEach(p => {
                        if (p.id !== Network.getMyId()) {
                            Game.addPlayer(p.id, p.name, false);
                        }
                    });
                    updateLobby();
                }
                break;

            case 'player-list-update':
                if (!Network.getIsHost()) {
                    Game.replacePlayers(data.players);
                    updateLobby();
                }
                break;

            case 'game-start':
                if (!Network.getIsHost()) {
                    Game.getState().totalRounds = data.totalRounds;
                    Game.replacePlayers(data.players);
                    Game.startGame(data.totalRounds);
                    showRoundScreen(0, null);
                }
                break;

            case 'new-round':
                if (!Network.getIsHost()) {
                    Game.getState().assignedSentence = data.assignedSentence;
                    showRoundScreen(data.round, data.assignedSentence);
                }
                break;

            case 'submit-sentence':
                if (Network.getIsHost()) {
                    Game.storeSentence(data.round, data.playerId, data.sentence);
                    Game.checkRoundComplete(data.round);
                }
                break;

            case 'game-finished':
                if (!Network.getIsHost()) {
                    Game.getState().sentences = data.sentences;
                    UI.showHistory(data.chains, Game.getState().players);
                    UI.showScreen('history');
                }
                break;
        }
    });

    Network.setOnPlayerDisconnect((peerId) => {
        Game.removePlayer(peerId);
        if (Network.getIsHost()) {
            Network.broadcast({
                type: 'player-list-update',
                players: Game.getState().players
            });
            updateLobby();
        }
    });

    // ========== HELPERS ==========
    function updateLobby() {
        const players = Game.getState().players;
        UI.updatePlayersList(players);
        if (Network.getIsHost()) {
            UI.showStartButton(players.length >= 2);
        }
    }

    function showRoundScreen(round, assignedSentence) {
        const state = Game.getState();
        UI.setupRoundScreen(round, state.totalRounds, assignedSentence);
        UI.updateTimer(60);
        UI.showScreen('input');
        Game.startRound(round);
    }

    // ========== GAME CALLBACKS ==========
    Game.setCallbacks({
        onTimerUpdate: (seconds) => {
            UI.updateTimer(seconds);
        },
        onTimerExpired: () => {
            Game.submitSentence('');
        },
        onRoundComplete: (round) => {},
        onNewRound: (round, sentence) => {
            showRoundScreen(round, sentence);
        },
        onGameFinished: (chains) => {
            UI.showHistory(chains, Game.getState().players);
            UI.showScreen('history');
        }
    });

    // ========== ERROR OVERLAY ==========
    document.getElementById('btn-error-ok').addEventListener('click', UI.hideError);

    // ========== INIT ==========
    const savedName = localStorage.getItem('gartic-name') || '';
    document.getElementById('input-name').value = savedName;

    document.getElementById('input-name').addEventListener('change', function() {
        localStorage.setItem('gartic-name', this.value.trim());
    });
})();
