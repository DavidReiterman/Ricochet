const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

import {gridWidth, gridHeight, gridTotal, originPoint, pixelSize} from "./grid/grid_view.js";

canvas.width = gridWidth * pixelSize;
canvas.height = gridHeight * pixelSize;

let chips = 0;
let zoom = 1;
let speedBallCost = 5;

const pixels = new Float32Array(gridWidth * gridHeight);

const speedBallStats = {
        radius: 4,
        damage: 0.1,
        speed: 2.5,
        level: 1,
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
        color:"red"
    };
}

const balls = [createSpeedBall()];

for (let y = 0; y < gridHeight; y++){
    for (let x = 0; x < gridWidth; x++){
        let distance = Math.hypot(x - Math.floor(gridWidth / 2), y - Math.floor(gridHeight / 2));

        if (distance > 4){
            pixels[y * gridWidth + x] = 1;
        }
    }
}

function drawBalls(){
    for (let ball of balls) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx. fillStyle = ball.color;
        ctx.fill();
    }
}

function drawPixel(x, y){
    let index = y * gridWidth + x;

    ctx.clearRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);

    if (pixels[index] > 0){
        ctx.fillStyle = "#303030";
        ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
        ctx.strokeStyle = "white";
        ctx.lineWidth = 0.3;
        ctx.strokeRect(x * pixelSize + 0.5, y * pixelSize + 0.5, pixelSize -1, pixelSize -1);
    }
}

function drawMap(){
    for (let y = 0; y < gridHeight; y++){
        for (let x = 0; x < gridWidth; x++){
            drawPixel(x,y);
        }
    }
}

function eraseBall(ball){
    let left = Math.max(0, Math.floor((ball.x - ball.radius - 1) / pixelSize));
    let right = Math.min(gridWidth - 1, Math.floor((ball.x + ball.radius + 1) / pixelSize));
    let top = Math.max(0, Math.floor((ball.y - ball.radius - 1) / pixelSize));
    let bottom = Math.min(gridHeight - 1, Math.floor((ball.y + ball.radius + 1) / pixelSize));

    for (let y = top; y <= bottom; y++){
        for (let x = left; x <= right; x++){
            drawPixel(x, y);
        }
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
    if(pixels[index] === 0){
        drawPixel(index % gridWidth, Math.floor(index / gridWidth));
    }
    let earned = (oldDurability - pixels[index]) * ball.profit;
    chips = Math.round((chips + earned) * 100) / 100;
    updateShop();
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

function changeZoom(amount){
    zoom = Math.max(0.25, Math.min(3, zoom * amount));
    canvas.style.transform = `translate(-50%, -50%) scale(${zoom})`;
}

function updateShop(){
    document.getElementById("chips").textContent = chips.toFixed(2);
    document.getElementById("speedBallCount").textContent = balls.length;
    document.getElementById("buySpeedBall").textContent = "Purchase - " + speedBallCost + " chips";
    document.getElementById("buySpeedBall").disabled = chips < speedBallCost;

    // Displays purchase options for item selected with context for the users
    document.getElementById("upgradeSpeed").textContent = "Speed: " + speedBallStats.speed.toFixed(1) + " | " + speedBallUpgrades.speed.cost + " chips";
    document.getElementById("upgradeDamage").textContent = "Damage: " + speedBallStats.damage.toFixed(1) + " | " + speedBallUpgrades.damage.cost + " chips";
    document.getElementById("upgradeProfit").textContent = "Profit: " + speedBallStats.profit.toFixed(1) + " | " + speedBallUpgrades.profit.cost + " chips";
   
    // Prevents access to upgrades that users can't afford
    document.getElementById("upgradeSpeed").disabled = chips < speedBallUpgrades.speed.cost;
    document.getElementById("upgradeDamage").disabled = chips < speedBallUpgrades.damage.cost;
    document.getElementById("upgradeProfit").disabled = chips < speedBallUpgrades.profit.cost;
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
    updateShop();
}

document.getElementById("zoomIn").onclick = function(){
    changeZoom(1.1);
};

document.getElementById("zoomOut").onclick = function(){
    changeZoom(1 / 1.1);
};

document.getElementById("speedBallButton").onclick = function(){
    let selected = this.classList.toggle("selected");
    document.getElementById("speedPurchase").hidden = !selected;
    document.getElementById("speedUpgrades").hidden = !selected;
};

document.getElementById("buySpeedBall").onclick = function(){
    if (chips >= speedBallCost){
        chips = Math.round((chips - speedBallCost) * 100) / 100;
        balls.push(createSpeedBall());
        speedBallCost = Math.ceil(speedBallCost * 1.5);
        updateShop();
    }
};

document.getElementById("upgradeSpeed").onclick = function(){
    upgradeSpeedBall("speed");
};

document.getElementById("upgradeDamage").onclick = function(){
    upgradeSpeedBall("damage");
};

document.getElementById("upgradeProfit").onclick = function(){
    upgradeSpeedBall("profit");
};

function startGame(){
    for (let ball of balls){
        eraseBall(ball);
    }

    updateBalls();
    drawBalls();
    requestAnimationFrame(startGame);
}

drawMap();
updateShop();
startGame();