// network.js — P2P сеть через PeerJS
const Network = (() => {
    let peer = null;
    let connections = {};
    let myId = null;
    let isHost = false;
    let hostId = null;
    let playerName = '';

    const SIGNAL_SERVER = { host: '0.peerjs.com', port: 443, secure: true };

    function generateRoomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
        return code;
    }

    function createRoom(name, callback) {
        playerName = name;
        isHost = true;
        const roomCode = generateRoomCode();
        myId = 'gartic-' + roomCode;

        peer = new Peer(myId, SIGNAL_SERVER);

        peer.on('open', (id) => {
            console.log('Host created room:', id);
            callback(null, roomCode);
        });

        peer.on('connection', (conn) => {
            setupConnection(conn, false);
        });

        peer.on('error', (err) => {
            console.error('PeerJS error:', err);
            callback(err.message, null);
        });
    }

    function joinRoom(code, name, callback) {
        playerName = name;
        isHost = false;
        hostId = 'gartic-' + code;
        myId = 'gartic-' + code + '-' + Math.random().toString(36).substr(2, 6);

        peer = new Peer(myId, SIGNAL_SERVER);

        peer.on('open', () => {
            const conn = peer.connect(hostId, { metadata: { name: playerName } });
            setupConnection(conn, true);

            conn.on('open', () => {
                console.log('Connected to host');
                callback(null);
            });

            conn.on('error', (err) => {
                callback(err.message);
            });
        });

        peer.on('error', (err) => {
            console.error('PeerJS error:', err);
            callback(err.message);
        });
    }

    function setupConnection(conn, isOutgoing) {
        conn.on('open', () => {
            connections[conn.peer] = conn;
            if (!isOutgoing) {
                const clientName = (conn.metadata && conn.metadata.name) || 'Игрок';
                sendTo(conn.peer, { type: 'player-joined', name: clientName, id: conn.peer });
            }
        });

        conn.on('data', (data) => {
            if (typeof onData === 'function') onData(data, conn.peer);
        });

        conn.on('close', () => {
            delete connections[conn.peer];
            if (typeof onPlayerDisconnect === 'function') onPlayerDisconnect(conn.peer);
        });
    }

    function sendTo(peerId, data) {
        const conn = connections[peerId];
        if (conn && conn.open) {
            conn.send(data);
        }
    }

    function broadcast(data, excludeId) {
        for (const [id, conn] of Object.entries(connections)) {
            if (id !== excludeId && conn.open) {
                conn.send(data);
            }
        }
    }

    function sendToHost(data) {
        if (isHost) {
            // Если мы хост, обрабатываем сами
            if (typeof onData === 'function') onData(data, myId);
        } else {
            sendTo(hostId, data);
        }
    }

    let onData = null;
    let onPlayerDisconnect = null;

    function setOnData(callback) { onData = callback; }
    function setOnPlayerDisconnect(callback) { onPlayerDisconnect = callback; }

    function disconnect() {
        if (peer) peer.destroy();
        connections = {};
    }

    function getConnections() { return connections; }
    function getMyId() { return myId; }
    function getIsHost() { return isHost; }
    function getPlayerName() { return playerName; }

    return {
        createRoom,
        joinRoom,
        sendTo,
        broadcast,
        sendToHost,
        disconnect,
        getConnections,
        getMyId,
        getIsHost,
        getPlayerName,
        setOnData,
        setOnPlayerDisconnect,
        generateRoomCode
    };
})();
