const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

import {gridWidth, gridHeight, gridTotal, originPoint, pixelSize} from "./grid/grid_view.js";

canvas.width = gridWidth * pixelSize;
canvas.height = gridHeight * pixelSize;

let chips = 0;
let zoom =1;

const pixels = new Float32Array(gridWidth * gridHeight);

const balls = [
    {
        x: canvas.width / 2,
        y: canvas.height / 2,
        radius: 4,
        vx: 2,
        vy: 1.5,
        damage: 0.1,
        color: "red",
        level: 1
    }
];

for (let y = 0; y < gridHeight; y++){
    for (let x = 0; x < gridWidth; x++){
        let distance = Math.hypot(x - Math.floor(gridWidth / 2), y - Math.floor(gridHeight / 2));

        if (distance > 4){
            pixels[y * gridWidth + x] = 1;
        }
    }
}

function drawGame(){
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < gridHeight; y++){
        for (let x =0; x < gridWidth; x++){
            if (pixels[y * gridWidth + x] > 0) {
                ctx.fillStyle = "#303030";
                ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
                ctx.strokeStyle = "white";
                ctx.lineWidth = 0.3;
                ctx.strokeRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
            }
        }
    }

    for (let ball of balls) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = ball.color;
        ctx.fill();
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

function damagePixel(index, damage){
    let oldDurability = pixels[index];
    pixels[index] = Math.max(0, Math.round((pixels[index] - damage) * 10) / 10);
    let earned = oldDurability - pixels[index];
    chips = Math.round((chips + earned) * 10) / 10;
    document.getElementById("chips").textContent = chips.toFixed(1);
}

function updateBalls(){
    for (let ball of balls){
        let nextX = ball.x + ball.vx;
        let nextY = ball.y + ball.vy;
        let hitX = checkPixel(nextX + Math.sign(ball.vx) * ball.radius, ball.y);

        if(nextX - ball.radius <= 0 || nextX + ball.radius >= canvas.width){
            ball.vx *= -1;
        } else if (hitX !== -1){
            damagePixel(hitX, ball.damage);
            ball.vx *= -1;
        } else {
            ball.x = nextX;
        }

        let hitY = checkPixel(ball.x, nextY + Math.sign(ball.vy) * ball.radius);

        if (nextY - ball.radius <= 0 || nextY + ball.radius >= canvas.height){
            ball.vy *= -1;
        } else if (hitY !== -1){
            damagePixel(hitY, ball.damage);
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

document.getElementById("zoomIn").onclick = function(){
    changeZoom(1.1);
};

document.getElementById("zoomOut").onclick = function(){
    changeZoom(1 / 1.1);
};

function startGame(){
    updateBalls();
    drawGame();
    requestAnimationFrame(startGame);
}

startGame();