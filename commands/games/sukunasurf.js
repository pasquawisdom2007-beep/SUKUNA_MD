'use strict';

const crypto = require('crypto');
const { generateWAMessageFromContent, proto } = require('@pasqua-dev/baileys');

function gameHtml() {
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*{box-sizing:border-box}html,body{margin:0;width:100%;overflow:hidden;background:transparent;font-family:Arial,sans-serif}body{padding:5px;background:radial-gradient(circle at 50% 8%,#5a1127,#100609 70%)}.card{position:relative;padding:10px;border:2px solid #ff3158;border-radius:22px;background:linear-gradient(145deg,#210812,#4a1020 48%,#100409);color:#ffe5eb;box-shadow:inset 0 0 0 3px #641426,0 8px 20px #000c}.glow{height:7px;margin:0 18px 6px;border-radius:8px;background:repeating-linear-gradient(90deg,#ffb1c1 0 8px,#681326 8px 16px);box-shadow:0 0 13px #ff3158;animation:pulse .6s steps(2) infinite}.title{text-align:center;color:#fff0f4;font:bold 23px Impact,Arial Black,sans-serif;letter-spacing:2px;text-shadow:0 0 10px #ff3158,0 2px #7e1026}.sub{text-align:center;margin:1px 0 7px;color:#f5a1b5;font:11px monospace}.stats{display:flex;gap:5px;margin-bottom:7px}.stat{flex:1;padding:5px 2px;text-align:center;border:1px solid #9c2b47;border-radius:8px;background:#17070d;color:#db748e;font:bold 9px monospace}.stat b{display:block;margin-top:2px;color:#fff3f6;font-size:15px}.arena{position:relative;height:286px;overflow:hidden;border:3px solid #a32947;border-radius:14px;background:linear-gradient(#100a22,#171126 53%,#321016);box-shadow:inset 0 0 30px #000,inset 0 -38px 34px #ff315844}.sky{position:absolute;inset:0;background:radial-gradient(circle at 50% 18%,#ff6a8e33,transparent 27%),linear-gradient(115deg,transparent 48%,#ff9cae18 49%,transparent 50%),linear-gradient(65deg,transparent 48%,#ff9cae12 49%,transparent 50%)}.lanes{position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);padding:0 9px}.lane{position:relative;border-right:2px solid #ff859d33;background:linear-gradient(90deg,transparent,#ff668614 50%,transparent)}.lane:last-child{border:0}.track{position:absolute;left:0;right:0;bottom:0;height:45%;background:linear-gradient(#391324,#190a11);clip-path:polygon(31% 0,69% 0,100% 100%,0 100%);opacity:.95}.rail{position:absolute;bottom:18px;height:4px;width:100%;background:#ffb4c466;box-shadow:0 12px #ffb4c422}.hud{position:absolute;z-index:4;top:8px;left:10px;right:10px;display:flex;justify-content:space-between;color:#ffe6ec;font:bold 10px monospace;text-shadow:0 0 6px #ff3158}.entity{position:absolute;z-index:3;display:grid;place-items:center;width:45px;height:45px;transform:translateX(-50%);font-size:29px;filter:drop-shadow(0 0 7px #ff3158)}#player{z-index:5;bottom:25px;left:50%;font-size:38px;transition:left .12s ease,transform .12s ease}.jump{animation:jump .62s ease}.roll{animation:roll .62s ease}.hit{animation:hit .38s ease}.obstacle{top:-54px;color:#ff4e73;animation:fall 1.2s linear}.coin{top:-54px;color:#ffe875;animation:fall 1.2s linear;filter:drop-shadow(0 0 10px #ffe45d)}.power{top:-54px;color:#72f6ff;animation:fall 1.2s linear;filter:drop-shadow(0 0 10px #55eaff)}.message{height:32px;margin:7px 2px 6px;display:grid;place-items:center;border:1px solid #9c2b47;border-radius:8px;background:#16070d;color:#ffc1ce;font:bold 12px monospace;text-shadow:0 0 7px #ff3158}.controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}.controls button{height:42px;border:2px solid #81203a;border-radius:12px;color:#fff1f4;background:linear-gradient(#8f2847,#43101f);font-weight:900;font-size:17px}.controls button:active{transform:scale(.94)}#start{grid-column:1/-1;height:39px;font-size:14px;background:linear-gradient(#c0355d,#671329);box-shadow:0 0 13px #ff315888}.hint{text-align:center;margin:6px 0 0;color:#d4869b;font:10px monospace}@keyframes pulse{50%{filter:brightness(1.8)}}@keyframes fall{to{transform:translate(-50%,350px)}}@keyframes jump{50%{transform:translate(-50%,-55px) scale(1.1)} }@keyframes roll{50%{transform:translate(-50%,5px) rotate(360deg) scale(.82)}}@keyframes hit{25%{transform:translateX(-50%) rotate(-14deg)}75%{transform:translateX(-50%) rotate(14deg)}}
</style></head><body><div class="card"><div class="glow"></div><div class="title">☠ SUKUNA SURF ☠</div><div class="sub">RUN THE DOMAIN · DODGE · COLLECT · SURVIVE</div><div class="stats"><div class="stat">SCORE<b id="score">0</b></div><div class="stat">BEST<b id="best">0</b></div><div class="stat">COINS<b id="coins">0</b></div></div><div class="arena" id="arena"><div class="sky"></div><div class="lanes"><div class="lane"><div class="track"></div><div class="rail"></div></div><div class="lane"><div class="track"></div><div class="rail"></div></div><div class="lane"><div class="track"></div><div class="rail"></div></div></div><div class="hud"><span id="distance">DIST 0m</span><span id="speed">SPEED 1.0x</span></div><div class="entity" id="player">🏄</div></div><div class="message" id="message">Tap START RUN to enter Sukuna Surf</div><div class="controls"><button id="left">◀</button><button id="jump">▲ JUMP</button><button id="right">▶</button><button id="roll">▼ ROLL</button><button id="start">START RUN</button></div><div class="hint">Switch lanes for 🚆 · jump barriers · roll under danger · collect 🪙</div></div><script>(function(){
var arena=document.getElementById('arena'),player=document.getElementById('player'),scoreEl=document.getElementById('score'),bestEl=document.getElementById('best'),coinsEl=document.getElementById('coins'),distanceEl=document.getElementById('distance'),speedEl=document.getElementById('speed'),msg=document.getElementById('message'),lane=1,score=0,coins=0,distance=0,best=Number(localStorage.sukunaSurfBest||0),running=false,action='',spawnTimer,loopTimer,actionTimer;bestEl.textContent=best;
function place(){player.style.left=(lane*50/1.5+16.666)+'%'}function say(t){msg.textContent=t}function move(n){if(!running)return;lane=Math.max(0,Math.min(2,lane+n));place();player.classList.remove('hit');void player.offsetWidth;player.classList.add('hit');setTimeout(function(){player.classList.remove('hit')},380)}function doAction(kind){if(!running)return;action=kind;player.classList.remove('jump','roll');void player.offsetWidth;player.classList.add(kind);say(kind==='jump'?'JUMP — clear the barrier':'ROLL — slip under it');clearTimeout(actionTimer);actionTimer=setTimeout(function(){action='';player.classList.remove('jump','roll')},620)}function spawn(){if(!running)return;var e=document.createElement('div'),r=Math.random(),kind=r<.62?'obstacle':r<.9?'coin':'power',eLane=Math.floor(Math.random()*3);e.className='entity '+kind;e.textContent=kind==='obstacle'?(Math.random()<.5?'🚆':'🚧'):(kind==='coin'?'🪙':'✦');e.style.left=(eLane*50/1.5+16.666)+'%';e.dataset.lane=eLane;var speed=Math.max(560,1200-Math.floor(distance/120)*42);e.style.animationDuration=speed+'ms';arena.appendChild(e);setTimeout(function(){if(!e.isConnected)return;var y=e.getBoundingClientRect().top-player.getBoundingClientRect().top,near=Math.abs(y)<48,same=Number(e.dataset.lane)===lane;if(near&&same){if(kind==='coin'){coins++;score+=50;say('COIN +50');e.remove()}else if(kind==='power'){score+=100;say('CURSED BOOST +100');e.remove()}else if(action){score+=25;say(action==='jump'?'CLEAN JUMP +25':'SMOOTH ROLL +25');e.remove()}else{gameOver();e.remove();return}}else if(kind==='coin'){score+=10}e.remove();update()},speed+35)}function update(){scoreEl.textContent=score;coinsEl.textContent=coins;distanceEl.textContent='DIST '+distance+'m';best=Math.max(best,score);bestEl.textContent=best;localStorage.sukunaSurfBest=best}function tick(){if(!running)return;distance+=5;score+=2+Math.floor(distance/250);var mult=(1+distance/900).toFixed(1);speedEl.textContent='SPEED '+mult+'x';update();if(distance%100===0)say('Keep surfing — '+distance+'m')}function start(){running=true;score=0;coins=0;distance=0;lane=1;action='';place();update();speedEl.textContent='SPEED 1.0x';say('Run started — Sukuna is watching');document.querySelectorAll('.entity').forEach(function(e){e.remove()});clearInterval(spawnTimer);clearInterval(loopTimer);spawnTimer=setInterval(spawn,760);loopTimer=setInterval(tick,500);document.getElementById('start').textContent='END RUN'}function gameOver(){running=false;clearInterval(spawnTimer);clearInterval(loopTimer);action='';player.classList.remove('jump','roll');document.querySelectorAll('.entity').forEach(function(e){e.remove()});say('RUN ENDED · score '+score+' · tap START RUN again');document.getElementById('start').textContent='RESTART RUN';update()}document.getElementById('left').onclick=function(){move(-1)};document.getElementById('right').onclick=function(){move(1)};document.getElementById('jump').onclick=function(){doAction('jump')};document.getElementById('roll').onclick=function(){doAction('roll')};document.getElementById('start').onclick=function(){if(running)gameOver();else start()};document.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);if(e.key==='ArrowUp'||e.key===' ')doAction('jump');if(e.key==='ArrowDown')doAction('roll')});place()})();</script></body></html>`;
}

async function sendRichGame({ sock, jid, quoted }) {
    const data = Buffer.from(JSON.stringify({
        __typename: 'GenAIUnifiedResponse',
        response_id: crypto.randomUUID(),
        sections: [{
            __typename: 'GenAIUnifiedResponseSection',
            view_model: {
                __typename: 'GenAISingleLayoutViewModel',
                primitive: {
                    __typename: 'FOAHtmlPrimitiveDemoDONOTUSE',
                    trusted_sources: [],
                    payload: gameHtml(),
                },
            },
        }],
    })).toString('base64');
    const quotedContext = quoted?.key ? {
        stanzaId: quoted.key.id,
        participant: quoted.key.participant || quoted.participant || quoted.key.remoteJid,
        quotedMessage: quoted.message,
    } : {};
    const content = proto.Message.fromObject({
        messageContextInfo: {
            threadId: [],
            deviceListMetadata: {
                senderKeyIndexes: [],
                recipientKeyIndexes: [],
                recipientKeyHash: '',
                recipientTimestamp: Math.floor(Date.now() / 1000),
            },
            deviceListMetadataVersion: 2,
            messageSecret: crypto.randomBytes(32),
        },
        botForwardedMessage: {
            message: {
                richResponseMessage: {
                    messageType: 1,
                    submessages: [],
                    unifiedResponse: { data },
                    contextInfo: {
                        forwardingScore: 1,
                        isForwarded: true,
                        forwardedAiBotMessageInfo: { botJid: '867051314767696@bot' },
                        forwardOrigin: 4,
                        ...quotedContext,
                    },
                },
            },
        },
    });
    const wrapped = generateWAMessageFromContent(jid, content, { userJid: sock.user?.id, quoted });
    await sock.relayMessage(jid, wrapped.message, { messageId: wrapped.key.id });
    return wrapped;
}

module.exports = {
    name: 'sukunasurf',
    aliases: ['surf', 'sukunasurfgame', 'subwaysurf'],
    description: 'Play Sukuna Surf, an interactive GenAI endless runner',
    category: 'games',
    async execute({ sock, msg, from, reply }) {
        try {
            await sendRichGame({ sock, jid: from, quoted: msg });
        } catch (error) {
            console.error('[SUKUNA SURF GenAI]', error?.message || error);
            await reply('Sukuna Surf could not open on this client. Please update WhatsApp and run `.sukunasurf` again.');
        }
    },
    gameHtml,
};
