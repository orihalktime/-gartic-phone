// game.js — Логика игры (v2 — исправлено)
const Game = (() => {
    let state = {
        phase: 'lobby',
        players: [],
        myIndex: -1,
        currentRound: 0,
        totalRounds: 3,
        sentences: {},
        mySentences: {},
        assignedSentence: '',
        timer: 60,
        timerInterval: null
    };

    function getState() { return state; }

    function addPlayer(id, name, isMe) {
        if (state.players.find(p => p.id === id)) return;
        state.players.push({ id, name });
        if (isMe) recalcMyIndex();
    }

    function removePlayer(id) {
        state.players = state.players.filter(p => p.id !== id);
        recalcMyIndex();
    }

    function replacePlayers(playersArray) {
        state.players = playersArray;
        recalcMyIndex();
    }

    function recalcMyIndex() {
        const myId = Network.getMyId();
        state.myIndex = state.players.findIndex(p => p.id === myId);
    }

    function startGame(totalRounds) {
        state.phase = 'playing';
        state.totalRounds = totalRounds;
        state.currentRound = 0;
        state.sentences = {};
        state.mySentences = {};
        state.assignedSentence = '';
    }

    function startRound(roundIndex) {
        state.currentRound = roundIndex;
        state.timer = 60;
        stopTimer();
        startTimer();
    }

    function startTimer() {
        stopTimer();
        state.timerInterval = setInterval(() => {
            state.timer--;
            if (state.timer <= 0) {
                state.timer = 0;
                stopTimer();
                if (typeof onTimerExpired === 'function') onTimerExpired();
            }
            if (typeof onTimerUpdate === 'function') onTimerUpdate(state.timer);
        }, 1000);
    }

    function stopTimer() {
        if (state.timerInterval) {
            clearInterval(state.timerInterval);
            state.timerInterval = null;
        }
    }

    function submitSentence(sentence) {
        const round = state.currentRound;
        state.mySentences[round] = sentence;

        if (Network.getIsHost()) {
            storeSentence(round, Network.getMyId(), sentence);
            checkRoundComplete(round);
        } else {
            Network.sendToHost({
                type: 'submit-sentence',
                round: round,
                sentence: sentence,
                playerId: Network.getMyId()
            });
        }
    }

    function storeSentence(round, playerId, sentence) {
        if (!state.sentences[round]) state.sentences[round] = {};
        state.sentences[round][playerId] = sentence;
    }

    function checkRoundComplete(round) {
        if (!Network.getIsHost()) return;

        const playersReady = Object.keys(state.sentences[round] || {}).length;
        if (playersReady >= state.players.length) {
            stopTimer();
            if (typeof onRoundComplete === 'function') onRoundComplete(round);

            if (round < state.totalRounds) {
                setTimeout(() => {
                    distributeNextRound(round + 1);
                }, 1500);
            } else {
                setTimeout(() => {
                    finishGame();
                }, 1500);
            }
        }
    }

    function distributeNextRound(round) {
        if (!Network.getIsHost()) return;

        state.currentRound = round;
        const roundData = state.sentences[round - 1] || {};

        state.players.forEach((player, index) => {
            const prevIndex = (index - 1 + state.players.length) % state.players.length;
            const prevPlayer = state.players[prevIndex];
            const sentence = roundData[prevPlayer.id] || '';

            if (player.id === Network.getMyId()) {
                state.assignedSentence = sentence;
                if (typeof onNewRound === 'function') onNewRound(round, sentence);
            } else {
                Network.sendTo(player.id, {
                    type: 'new-round',
                    round: round,
                    assignedSentence: sentence
                });
            }
        });
    }

    function finishGame() {
        state.phase = 'finished';
        stopTimer();

        const chains = {};
        state.players.forEach((player, index) => {
            const chain = [];
            for (let r = 0; r <= state.totalRounds; r++) {
                if (r === 0) {
                    chain.push({
                        type: 'original',
                        playerId: player.id,
                        text: state.sentences[0]?.[player.id] || ''
                    });
                } else {
                    const writerIndex = (index + r) % state.players.length;
                    const writer = state.players[writerIndex];
                    chain.push({
                        type: 'round',
                        round: r,
                        playerId: writer.id,
                        text: state.sentences[r]?.[writer.id] || ''
                    });
                }
            }
            chains[player.id] = chain;
        });

        if (Network.getIsHost()) {
            Network.broadcast({
                type: 'game-finished',
                sentences: state.sentences,
                chains: chains
            });
        }

        if (typeof onGameFinished === 'function') onGameFinished(chains);
    }

    let onTimerUpdate = null;
    let onTimerExpired = null;
    let onRoundComplete = null;
    let onNewRound = null;
    let onGameFinished = null;

    function setCallbacks(callbacks) {
        onTimerUpdate = callbacks.onTimerUpdate || null;
        onTimerExpired = callbacks.onTimerExpired || null;
        onRoundComplete = callbacks.onRoundComplete || null;
        onNewRound = callbacks.onNewRound || null;
        onGameFinished = callbacks.onGameFinished || null;
    }

    function reset() {
        stopTimer();
        state = {
            phase: 'lobby',
            players: [],
            myIndex: -1,
            currentRound: 0,
            totalRounds: 3,
            sentences: {},
            mySentences: {},
            assignedSentence: '',
            timer: 60,
            timerInterval: null
        };
    }

    return {
        getState,
        addPlayer,
        removePlayer,
        replacePlayers,
        startGame,
        startRound,
        submitSentence,
        storeSentence,
        checkRoundComplete,
        distributeNextRound,
        finishGame,
        setCallbacks,
        reset
    };
})();
