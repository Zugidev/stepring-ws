const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

let waitingPlayer = null;
const games = {};

console.log("Stepring WebSocket Server running on port " + PORT);

wss.on('connection', (ws) => {
    ws.id = uuidv4();
    ws.isAlive = true;

    ws.on('message', (msg) => {
        try {
            const data = JSON.parse(msg);
            if(data.type === 'FIND_MATCH') handleMatchmaking(ws, data);
            if(data.type === 'PROGRESS_UPDATE') handleProgress(ws, data);
            if(data.type === 'GAME_OVER') handleGameOver(ws, data);
        } catch(e){}
    });

    ws.on('close', () => handleDisconnect(ws));
});

function handleMatchmaking(ws){
    if(waitingPlayer && waitingPlayer !== ws && waitingPlayer.readyState === WebSocket.OPEN){
        const gameId = uuidv4();
        const opponent = waitingPlayer;
        games[gameId] = { p1: ws, p2: opponent };
        ws.gameId = gameId;
        opponent.gameId = gameId;

        const msg = JSON.stringify({ type:'MATCH_FOUND', gameId });
        ws.send(msg);
        opponent.send(msg);

        waitingPlayer = null;
    } else {
        waitingPlayer = ws;
        ws.send(JSON.stringify({ type:'WAITING_FOR_OPPONENT' }));
    }
}

function handleProgress(ws, data){
    const game = games[ws.gameId];
    if(!game) return;
    const opponent = (game.p1 === ws) ? game.p2 : game.p1;
    if(opponent && opponent.readyState === WebSocket.OPEN){
        opponent.send(JSON.stringify({
            type:'OPPONENT_PROGRESS',
            progress: data.progress,
            steps: data.steps
        }));
    }
}

function handleGameOver(ws){
    const game = games[ws.gameId];
    if(!game) return;
    const opponent = (game.p1 === ws) ? game.p2 : game.p1;
    if(opponent && opponent.readyState === WebSocket.OPEN){
        opponent.send(JSON.stringify({ type:'OPPONENT_DISCONNECTED' }));
    }
    delete games[ws.gameId];
}

function handleDisconnect(ws){
    if(waitingPlayer === ws) waitingPlayer = null;
    const game = games[ws.gameId];
    if(!game) return;
    const opponent = (game.p1 === ws) ? game.p2 : game.p1;
    if(opponent && opponent.readyState === WebSocket.OPEN){
        opponent.send(JSON.stringify({ type:'OPPONENT_DISCONNECTED' }));
    }
    delete games[ws.gameId];
}
