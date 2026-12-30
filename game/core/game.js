const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const get = id => document.getElementById(id);
const map = get("mapContainer");
let paused = false;
let broken = 0;
let total = 0;
let earnedTotal = 0;
let playingTime = 0;
let lastFrame;
let shopDirty = true;
const samples = [{time: 0, earned: 0}];

canvas.width = gridWidth * pixelSize;
canvas.height = gridHeight * pixelSize;

let chips = 0;
const initialZoom = 1.5;

let speedBallCost = 5;

const pixels = new Float32Array(gridTotal);

const speedBallStats = {
        radius: 4,
        damage: 0.1,
        speed: 2.5,
        profit: 1
};

const speedBallUpgrades = {
    speed: {
        cost: 5,
        amount: 0.5
    },
    damage: {
        cost: 5,
        amount: 0.1
    },
    profit: {
        cost: 10,
        amount: 0.1
    }
};

function createSpeedBall(){
    let angle = Math.random() * Math.PI * 2;

    return {
        type: "speed",
        x: canvas.width / 2,
        y: canvas.height / 2,
        radius: speedBallStats.radius,
        vx: Math.cos(angle) * speedBallStats.speed,
        vy: Math.sin(angle) * speedBallStats.speed,
        damage: speedBallStats.damage,
        profit: speedBallStats.profit,
        trail: []
    };
}

const balls = [createSpeedBall()];

for (let y = 0; y < gridHeight; y++){
    for (let x = 0; x < gridWidth; x++){
        let distance = Math.hypot(x - Math.floor(gridWidth / 2), y - Math.floor(gridHeight / 2));

        if (distance > 4){
            pixels[y * gridWidth + x] = 1;
            total++;
        }
    }
}

const motionEnabled = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function drawBalls(){
    for (const ball of balls) {
        for (let i = 0; i < ball.trail.length; i++){
            const point = ball.trail[i];
            ctx.fillStyle = "rgba(255,166,40," + (i + 1) / 22 + ")";
            ctx.beginPath();
            ctx.arc(point.x, point.y, 1 + i * 0.35, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.beginPath();
        ctx.shadowColor = "#ffac3e";
        ctx.shadowBlur = 9;
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#ffdc80";
        ctx.fill();
        ctx.strokeStyle = "#fffbd5";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

// Draw sediment bands across the grid. Chips and cracks indicate actual damage.
const stone = ["#15212c","#1d2e3b","#263b49","#304a58","#3c5965","#496771"];
function drawPixel(x, y){
    const index = y * gridWidth + x;
    const left = x * pixelSize, top = y * pixelSize;
    const health = pixels[index];
    ctx.clearRect(left, top, pixelSize, pixelSize);
    if (!health) return;

    const layer = y + 2 * Math.sin(x / 6) + 3 * Math.sin((x + y) / 9);
    const depth = 2.5 + 1.55 * Math.sin(layer / 4) + .65 * Math.sin(layer / 1.7);
    const seed = (index * 17389 + 701) % 983;
    const shade = Math.max(0, Math.min(5, Math.round(depth + seed / 983 - .5)));
    ctx.globalAlpha = .35 + health * .65;
    ctx.fillStyle = stone[shade];
    ctx.fillRect(left, top, pixelSize - 1, pixelSize - 1);
    ctx.fillStyle = "#bfdad624";
    ctx.fillRect(left, top, pixelSize - 1, 2);
    if (seed % 4 === 0) ctx.fillRect(left + 3, top + 4, 4, 2);
    ctx.fillStyle = "#02091255";
    ctx.fillRect(left, top + pixelSize - 4, pixelSize - 1, 3);
    if (seed % 5 === 0) ctx.fillRect(left + 12, top + 11, 3, 3);
    ctx.globalAlpha = 1;
    if (health < 1) {
        ctx.fillStyle = "#050a0f";
        for (let i = 0; i < Math.round((1 - health) * 10); i++) {
            const step = [9,7,6,8,10,8,6,5,7][i];
            ctx.fillRect(left + step, top + i * 2, 3, 2);
        }
    }
}

function drawMap(){
    for (let y = 0; y < gridHeight; y++){
        for (let x = 0; x < gridWidth; x++) drawPixel(x,y);
    }
}

// Restore only tiles touched by the previous frame, including the trail.
function eraseBall(ball){
    for (const point of [ball, ...ball.trail]){
        // Only the leading point casts a glow beyond the trail.
        const r = ball.radius + (point === ball ? 20 : 2);
        for (let y = Math.floor((point.y-r)/pixelSize); y <= Math.floor((point.y+r)/pixelSize); y++){
            for (let x = Math.floor((point.x-r)/pixelSize); x <= Math.floor((point.x+r)/pixelSize); x++){
                if (x >= 0 && y >= 0 && x < gridWidth && y < gridHeight) drawPixel(x,y);
            }
        }
    }
    if (motionEnabled) {
        ball.trail.push({x: ball.x, y: ball.y});
        if (ball.trail.length > 8) ball.trail.shift();
    }
}

function checkPixel(x, y){
    let gridX = Math.floor(x / pixelSize);
    let gridY = Math.floor(y / pixelSize);

    if (gridX < 0 || gridX >= gridWidth || gridY < 0 || gridY >= gridHeight){
        return -1;
    }

    let index = gridY * gridWidth + gridX;

    if (pixels[index] > 0){
        return index;
    }
    return -1;
}

function damagePixel(index, ball){
    let oldDurability = pixels[index];
    pixels[index] = Math.max(0, Math.round((pixels[index] - ball.damage) * 10) / 10);
    if (pixels[index] === 0) {
        broken++;
    }
    drawPixel(index % gridWidth, Math.floor(index / gridWidth));
    const earned = Math.round((oldDurability - pixels[index]) * ball.profit * 100) / 100;
    chips = Math.round((chips + earned) * 100) / 100;
    earnedTotal += earned;
    shopDirty = true;
}

function updateBalls(){
    for (let ball of balls){
        let nextX = ball.x + ball.vx;
        let nextY = ball.y + ball.vy;
        let hitX = checkPixel(nextX + Math.sign(ball.vx) * ball.radius, ball.y);

        if(nextX - ball.radius <= 0 || nextX + ball.radius >= canvas.width){
            ball.vx *= -1;
        } else if (hitX !== -1){
            damagePixel(hitX, ball);
            ball.vx *= -1;
        } else {
            ball.x = nextX;
        }

        let hitY = checkPixel(ball.x, nextY + Math.sign(ball.vy) * ball.radius);

        if (nextY - ball.radius <= 0 || nextY + ball.radius >= canvas.height){
            ball.vy *= -1;
        } else if (hitY !== -1){
            damagePixel(hitY, ball);
            ball.vy *= -1;
        } else {
            ball.y = nextY;
        }
    }
}

// Keep a target camera so successive wheel events accumulate before the next frame.
const view = { x: 0, y: 0, zoom: initialZoom };
const target = { ...view };
const pointers = new Map();
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function constrain(camera){
    const w = map.clientWidth, h = map.clientHeight;
    const fit = Math.min(w / canvas.width, h / canvas.height, initialZoom);
    camera.zoom = clamp(camera.zoom, fit, 5);
    const dx = Math.max(0, (canvas.width * camera.zoom - w) / 2);
    const dy = Math.max(0, (canvas.height * camera.zoom - h) / 2);
    camera.x = clamp(camera.x, -dx, dx);
    camera.y = clamp(camera.y, -dy, dy);
}

function renderView(){
    canvas.style.transform = `translate(-50%, -50%) translate(${view.x}px,${view.y}px) scale(${view.zoom})`;
    get("resetView").hidden = !view.x && !view.y && view.zoom === initialZoom;
}

let previousTime;
function animateView(time){
    if (view.x === target.x && view.y === target.y && view.zoom === target.zoom){
        previousTime = undefined;
        return;
    }
    const elapsed = previousTime === undefined ? 16 : time - previousTime;
    previousTime = time;
    const settled = Math.abs(target.x - view.x) < .1 && Math.abs(target.y - view.y) < .1
        && Math.abs(target.zoom - view.zoom) < .0001;
    const ease = motionEnabled && !settled ? 1 - Math.exp(-elapsed / 65) : 1;
    for (const key of ["x", "y", "zoom"]){
        const delta = target[key] - view[key];
        view[key] = ease === 1 ? target[key] : view[key] + delta * ease;
    }
    renderView();
}

// Preserve the world point under the cursor or moving pinch midpoint.
function zoomAt(camera, factor, from, to = from){
    const before = camera.zoom;
    camera.zoom *= factor;
    const x = camera.x, y = camera.y;
    constrain(camera);
    const ratio = camera.zoom / before;
    camera.x = to.x + (x - from.x) * ratio;
    camera.y = to.y + (y - from.y) * ratio;
    constrain(camera);
}
function point(event){
    return { x: event.clientX - map.clientWidth / 2, y: event.clientY - map.clientHeight / 2 };
}
map.addEventListener("wheel", event => {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? map.clientHeight : 1;
    const delta = event.deltaY * unit * (event.ctrlKey ? .01 : .002);
    zoomAt(target, Math.exp(-clamp(delta, -.5, .5)), point(event));
}, { passive: false });

// Safari sends trackpad pinches as gesture events instead of Ctrl+wheel.
let lastScale = 1;
map.addEventListener("gesturestart", event => {
    event.preventDefault();
    lastScale = 1;
});
map.addEventListener("gesturechange", event => {
    event.preventDefault();
    if (pointers.size < 2 && event.scale > 0) zoomAt(target, event.scale / lastScale, point(event));
    lastScale = event.scale || 1;
});

function gesture(){
    const [a,b] = pointers.values();
    if (!b) return { ...a, distance: 1 };
    return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, distance: Math.max(1, Math.hypot(a.x-b.x,a.y-b.y)) };
}
map.onpointerdown = event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    Object.assign(target, view);
    map.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, point(event));
};
map.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return;
    const from = gesture();
    pointers.set(event.pointerId, point(event));
    const to = gesture();
    zoomAt(view, to.distance / from.distance, from, to);
    Object.assign(target, view);
    renderView();
};
map.onlostpointercapture = event => pointers.delete(event.pointerId);
window.addEventListener("resize", () => {
    constrain(view);
    constrain(target);
    renderView();
});
function resetView(){
    Object.assign(target, { x: 0, y: 0, zoom: initialZoom });
}
get("resetView").onclick = resetView;

const labels = {speed: "Speed", damage: "Damage", profit: "Profit"};
for (const [stat, label] of Object.entries(labels)){
    const button = document.createElement("button");
    button.className = "upgrade";
    button.id = "upgrade" + label;
    button.innerHTML = `
        <span class="label">${label}</span>
        <span class="stats"><b id="${stat}Now"></b> → <b id="${stat}Next"></b></span>
        <span class="price"><span class="action">Buy</span><b id="${stat}Price"></b> chips</span>`;
    button.onclick = () => upgradeSpeedBall(stat);
    get("rows").append(button);
}

const compact = new Intl.NumberFormat("en-US", {notation: "compact", maximumFractionDigits: 1});
function price(value){
    return value < 10000 ? value.toLocaleString("en-US") : compact.format(value);
}
function updateShop(){
    shopDirty = false;
    get("chips").textContent = chips < 10000 ? chips.toFixed(2) : price(chips);
    get("chips").title = chips.toFixed(2);
    get("speedBallCount").textContent = balls.length;
    get("ballNext").textContent = balls.length + 1;
    get("ballPrice").textContent = price(speedBallCost);
    get("buySpeedBall").disabled = chips < speedBallCost;
    get("buySpeedBall").setAttribute("aria-label", `Add ball for ${speedBallCost} chips`);
    get("broken").textContent = broken.toLocaleString("en-US");

    for (const [stat, {cost, amount}] of Object.entries(speedBallUpgrades)){
        const label = labels[stat];
        const button = get("upgrade" + label);
        const suffix = stat === "profit" ? "×" : "";
        const now = speedBallStats[stat].toFixed(1) + suffix;
        const next = (speedBallStats[stat] + amount).toFixed(1) + suffix;
        get(stat + "Now").textContent = now;
        get(stat + "Next").textContent = next;
        get(stat + "Price").textContent = price(cost);
        button.disabled = chips < cost;
        button.setAttribute("aria-label", `${label} from ${now} to ${next} for ${cost} chips`);
    }
    get("toggleShop").classList.toggle("ready", !!document.querySelector(".upgrade:enabled"));
}

let messageTimer;
function confirmPurchase(text){
    clearTimeout(messageTimer);
    get("status").textContent = text;
    messageTimer = setTimeout(() => get("status").textContent = "", 1800);
    updateShop();
}

function upgradeSpeedBall(stat){
    let cost = speedBallUpgrades[stat].cost;

    if (chips < cost) {
        return;
    }

    chips = Math.round((chips - cost) * 100) / 100;

    let oldSpeed = speedBallStats.speed;
    speedBallStats[stat] = Math.round((speedBallStats[stat] + speedBallUpgrades[stat].amount) * 10) / 10;

    for (let ball of balls) {
        if (ball.type === "speed") {
            if (stat === "speed") {
                ball.vx *= speedBallStats.speed / oldSpeed;
                ball.vy *=speedBallStats.speed / oldSpeed;
            } else {
                ball[stat] = speedBallStats[stat];
            }
        }
    }

    speedBallUpgrades[stat].cost = Math.ceil(cost * 1.5);
    confirmPurchase(labels[stat] + " upgraded");
}

get("buySpeedBall").onclick = () => {
    if (chips < speedBallCost) return;
    chips = Math.round((chips - speedBallCost) * 100) / 100;
    balls.push(createSpeedBall());
    speedBallCost = Math.ceil(speedBallCost * 1.5);
    confirmPurchase("Speed Ball added");
};

const shop = get("shop");
const toggleShop = get("toggleShop");
function setShop(open){
    shop.inert = !open;
    toggleShop.setAttribute("aria-expanded", String(open));
    (open ? get("closeShop") : toggleShop).focus({preventScroll:true});
}
toggleShop.onclick = () => setShop(shop.inert);
get("closeShop").onclick = () => setShop(false);

const pauseMenu = get("pauseMenu");
const helpMenu = get("instructionsMenu");
function pauseGame(){
    paused = true;
    lastFrame = undefined;
    pauseMenu.showModal();
}
get("pause").onclick = pauseGame;
get("resume").onclick = () => pauseMenu.close();
pauseMenu.onclose = () => { paused = false; };
get("help").onclick = () => helpMenu.showModal();
const fullscreen = get("fullscreen");
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.onclick = async () => {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    } catch {
        fullscreen.textContent = "Fullscreen unavailable";
    }
};
document.onfullscreenchange = () => {
    fullscreen.textContent = document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen";
};
document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || pauseMenu.open || helpMenu.open) return;
    switch (event.key){
        case "Escape":
            event.preventDefault();
            if (!shop.inert) setShop(false);
            else pauseGame();
            break;
        case "0": resetView(); break;
        case "+": case "=": zoomAt(target, 1.25, {x:0,y:0}); break;
        case "-": zoomAt(target, .8, {x:0,y:0}); break;
    }
});

// Measure gross income, excluding purchases, pauses and time in hidden tabs.
document.addEventListener("visibilitychange", () => { lastFrame = undefined; });
function updateRate(time){
    if (lastFrame !== undefined) playingTime += time - lastFrame;
    lastFrame = time;
    if (playingTime - samples.at(-1).time < 500) return;
    samples.push({time: playingTime, earned: earnedTotal});
    while (samples[1].time <= playingTime - 10000) samples.shift();
    const rate = (earnedTotal - samples[0].earned) * 1000 / (playingTime - samples[0].time);
    get("rate").textContent = "+" + rate.toFixed(2) + "/s";
}

function frame(time){
    animateView(time);
    if (!paused){
        for (const ball of balls) eraseBall(ball);
        updateBalls();
        drawBalls();
        if (shopDirty) updateShop();
        updateRate(time);
    }
    requestAnimationFrame(frame);
}

get("total").textContent = total.toLocaleString("en-US");

drawMap();
renderView();
updateShop();
requestAnimationFrame(frame);
