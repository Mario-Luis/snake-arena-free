
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

const $ = (id) => document.getElementById(id);
const canvas = $("game");
const ctx = canvas.getContext("2d");
const CELL = 24, CELLS = canvas.width / CELL;

let currentUser = null, unsubscribeBoard = null;
let snake, food, direction, nextDirection, score, timer = null, running = false, paused = false;
let sessionBest = 0;


function setMessage(message, isError = false) {
  $("message").textContent = message;
  $("message").style.color = isError ? "#ff9292" : "var(--green)";
}
function configIsReady() {
  return firebaseConfig && firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("SUA_") &&
    firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("SEU-");
}
function safeNickname(user) {
  const raw = (user.displayName || user.email?.split("@")[0] || "Jogador").trim();
  return raw.replace(/[<>]/g, "").slice(0, 18) || "Jogador";
}

async function ensurePlayerProfile(user) {
  const ref = doc(db, "users", user.uid);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    await setDoc(ref, {
      nickname: safeNickname(user),
      bestScore: 0,
      createdAt: Date.now()
    });
  }
}

function watchAuthentication() {
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (user) {
      try {
        await ensurePlayerProfile(user);
        $("user-label").textContent = user.displayName || user.email || "Jogador";
        $("avatar").src = user.photoURL || "";
        $("avatar").hidden = !user.photoURL;
        $("sign-in").hidden = true;
        $("sign-out").hidden = false;
        setMessage("Conectado! Sua pontuação poderá entrar no ranking.");
      } catch (error) {
        console.error(error);
        setMessage("Login concluído, mas não foi possível criar seu perfil. Confira as regras do Firestore.", true);
      }
    } else {
      $("user-label").textContent = "Você não está conectado";
      $("avatar").hidden = true;
      $("sign-in").hidden = false;
      $("sign-out").hidden = true;
    }
  });
}

async function loginWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    if (error.code === "auth/popup-blocked") {
      await signInWithRedirect(auth, provider);
      return;
    }
    setMessage(authErrorMessage(error), true);
  }
}
function authErrorMessage(error) {
  const code = error?.code || "";
  if (code.includes("unauthorized-domain")) return "Este domínio ainda não foi autorizado no Firebase Authentication.";
  if (code.includes("popup-closed")) return "A janela de login foi fechada antes de concluir.";
  if (code.includes("network")) return "Falha de conexão. Verifique sua internet e tente novamente.";
  return "Não foi possível entrar com Google. Confira a configuração do Firebase.";
}

function listenLeaderboard() {
  if (unsubscribeBoard) unsubscribeBoard();
  const q = query(collection(db, "leaderboard"), orderBy("bestScore", "desc"), limit(3));
  unsubscribeBoard = onSnapshot(q, (snapshot) => {
    const list = $("leaderboard");
    list.innerHTML = "";
    if (snapshot.empty) {
      list.innerHTML = '<li class="empty">Ainda não há pontuações. Seja o primeiro!</li>';
      return;
    }
    snapshot.forEach((entry, index) => {
      const data = entry.data();
      const li = document.createElement("li");
      const rank = document.createElement("span"); rank.className = "rank";
      rank.textContent = ["🥇", "🥈", "🥉"][index];
      const name = document.createElement("span"); name.className = "player";
      name.textContent = data.nickname || "Jogador";
      const points = document.createElement("span"); points.className = "points";
      points.textContent = `${Number(data.bestScore || 0)} pts`;
      li.append(rank, name, points); list.appendChild(li);
    });
  }, (error) => {
    console.error(error);
    $("leaderboard").innerHTML = '<li class="empty">Não foi possível carregar o ranking.</li>';
  });
}

$("sign-in").addEventListener("click", loginWithGoogle);
$("sign-out").addEventListener("click", () => signOut(auth).catch(e => setMessage(authErrorMessage(e), true)));

function randomFood() {
  let p;
  do { p = { x: Math.floor(Math.random() * CELLS), y: Math.floor(Math.random() * CELLS) }; }
  while (snake.some(s => s.x === p.x && s.y === p.y));
  return p;
}
function resetGame() {
  snake = [{x:12,y:12},{x:11,y:12},{x:10,y:12}];
  direction = {x:1,y:0}; nextDirection = {x:1,y:0};
  score = 0; food = randomFood(); running = false; paused = false;
  $("score").textContent = "0"; $("status").textContent = "Pronto";
  $("pause").disabled = true; $("pause").textContent = "Pausar";
  draw();
}
function draw() {
  ctx.fillStyle = "#091321"; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle = "rgba(120,160,200,.07)"; ctx.lineWidth = 1;
  for(let i=0;i<=CELLS;i++){ctx.beginPath();ctx.moveTo(i*CELL,0);ctx.lineTo(i*CELL,canvas.height);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*CELL);ctx.lineTo(canvas.width,i*CELL);ctx.stroke();}
  ctx.fillStyle = "#ff6b7d"; ctx.beginPath(); ctx.arc(food.x*CELL+CELL/2,food.y*CELL+CELL/2,CELL*.36,0,Math.PI*2);ctx.fill();
  snake.forEach((part,i)=>{ctx.fillStyle=i===0?"#8cffbd":"#38c985";ctx.beginPath();ctx.roundRect(part.x*CELL+2,part.y*CELL+2,CELL-4,CELL-4,6);ctx.fill();});
  if(!running){ctx.fillStyle="rgba(3,10,20,.52)";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#edf4ff";ctx.textAlign="center";ctx.font="800 25px system-ui";ctx.fillText(score>0?"Fim de jogo":"SNAKE ARENA",canvas.width/2,canvas.height/2-8);ctx.font="14px system-ui";ctx.fillStyle="#b5c7dc";ctx.fillText(score>0?"Clique em Começar para jogar novamente":"Clique em Começar para jogar",canvas.width/2,canvas.height/2+22);}
  if(paused){ctx.fillStyle="rgba(3,10,20,.55)";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#fff";ctx.textAlign="center";ctx.font="800 30px system-ui";ctx.fillText("PAUSADO",canvas.width/2,canvas.height/2);}
}
function gameOver() {
  running = false; paused = false; clearInterval(timer); timer = null;
  $("status").textContent = "Fim de jogo"; $("pause").disabled = true;
  sessionBest = Math.max(sessionBest, score); $("session-best").textContent = sessionBest;
  draw();
  if (currentUser && score > 0) submitScore();
  else if (score > 0) setMessage("Pontuação não enviada: entre com Google antes de jogar para aparecer no ranking.");
}
async function submitScore() {
  try {
    const ref = doc(db, "leaderboard", currentUser.uid);
    const existing = await getDoc(ref);
    const previousBest = existing.exists() ? Number(existing.data().bestScore || 0) : 0;
    if (score <= previousBest) {
      setMessage(`Sua melhor pontuação continua sendo ${previousBest} pontos.`);
      return;
    }
    await setLeaderboardDoc(ref, {
      uid: currentUser.uid,
      nickname: safeNickname(currentUser),
      bestScore: score,
      updatedAt: Date.now()
    }, { merge: true });
    setMessage(`Novo recorde de ${score} pontos enviado ao ranking!`);
  } catch (error) {
    console.error(error);
    setMessage("Não foi possível salvar a pontuação. Confira as regras do Firestore.", true);
  }
}

function tick() {
  direction = nextDirection;
  const head = {x:snake[0].x+direction.x,y:snake[0].y+direction.y};
  const ate = head.x===food.x && head.y===food.y;
  const body = ate ? snake : snake.slice(0,-1);
  if(head.x<0||head.y<0||head.x>=CELLS||head.y>=CELLS||body.some(p=>p.x===head.x&&p.y===head.y)){gameOver();return;}
  snake.unshift(head);
  if(ate){score+=10;$("score").textContent=score;food=randomFood();clearInterval(timer);timer=setInterval(tick,Math.max(65,145-score*0.65));}
  else snake.pop();
  draw();
}
function startGame() {
  if(running && paused){paused=false;$("status").textContent="Jogando";$("pause").textContent="Pausar";timer=setInterval(tick,Math.max(65,145-score*.65));draw();return;}
  clearInterval(timer); resetGame(); running=true; $("status").textContent="Jogando";$("pause").disabled=false;timer=setInterval(tick,145);draw();
}
function changeDirection(dir) {
  const map={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
  const d=map[dir]; if(!d)return;
  if(d.x!==-direction.x||d.y!==-direction.y) nextDirection=d;
}
document.addEventListener("keydown",(e)=>{
  const keys={ArrowUp:"up",w:"up",W:"up",ArrowDown:"down",s:"down",S:"down",ArrowLeft:"left",a:"left",A:"left",ArrowRight:"right",d:"right",D:"right"};
  if(keys[e.key]){e.preventDefault();changeDirection(keys[e.key]);}
  if(e.code==="Space"&&!running){e.preventDefault();startGame();}
});
document.querySelectorAll("[data-dir]").forEach(btn=>btn.addEventListener("click",()=>changeDirection(btn.dataset.dir)));
$("start").addEventListener("click",startGame);
$("pause").addEventListener("click",()=>{
  if(!running)return;
  if(paused){paused=false;$("status").textContent="Jogando";$("pause").textContent="Pausar";timer=setInterval(tick,Math.max(65,145-score*.65));}
  else{paused=true;clearInterval(timer);timer=null;$("status").textContent="Pausado";$("pause").textContent="Continuar";}
  draw();
});

async function initialize() {
  if (!configIsReady()) {
    setMessage("Configure o arquivo firebase-config.js para ativar login e ranking.", true);
    $("leaderboard").innerHTML = '<li class="empty">Configure o Firebase para ativar o ranking.</li>';
    resetGame();
    return;
  }
  const app=initializeApp(firebaseConfig);
  auth=getAuth(app); db=getFirestore(app);
  watchAuthentication();
  try {
    const result=await getRedirectResult(auth);
    if(result?.user) setMessage("Login com Google concluído!");
  } catch(error) { setMessage(authErrorMessage(error),true); }
  listenLeaderboard();
  resetGame();
}
initialize();
