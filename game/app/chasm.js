// A still, seeded landscape so the same shaft survives window resizes.
function paintChasm() {
    const canvas = document.getElementById("chasm");
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = w * scale;
    canvas.height = h * scale;
    const c = canvas.getContext("2d");
    c.scale(scale, scale);
    c.translate(w / 2, 0);

    let seed = 17;

    function random() {
        seed = seed * 16807 % 2147483647;
        return seed / 2147483647;
    }

    function light(x, y, radius, color) {
        const glow = c.createRadialGradient(x,y,0,x,y,radius);
        glow.addColorStop(0, color);
        glow.addColorStop(1, "transparent");
        c.fillStyle = glow;
        c.fillRect(x-radius,y-radius,2*radius,2*radius);
    }

    c.fillStyle = "#060b10";
    c.fillRect(-w/2,0,w,h);
    light(0,h*.7,Math.max(w*.56,h*.86),"#587880");
    const unit = Math.min(w, h);
    for (const side of [-1,1]) {
        c.save();
        c.scale(side,1);
        for (let layer=0; layer<4; layer++) {
            const step = unit * (.017 + layer*.012);
            const edge = w * (.065 + layer*.108);
            const ink = ["#304851","#192e38","#0c1b24","#050b10"][layer];
            // Stagger the broken masonry and cables on either side.
            for (let i=0; i<9; i++) {
                const x = edge + random()*w*.14;
                const top = h*(.86-layer*.16-random()*.24);
                c.fillStyle = ink;
                c.fillRect(x,top,w,h);
                c.fillRect(x,top-step*random()*4,2,h-top);
                c.strokeStyle = ink;
                c.lineWidth = 1+layer;
                c.beginPath();
                c.moveTo(x,top);
                c.quadraticCurveTo(x+w*.14,top+h*.11,x+w*.22,top-h*.28);
                c.stroke();
                for(let y=top;y<h;y+=step) {
                    c.fillStyle = random()<.5 ? ink : "#030b1126";
                    c.fillRect(x-step*random(),y,step*2,step-1);
                    c.fillStyle = "#94b1ad26";
                    c.fillRect(x,y,step,1);
                }
            }
            if(layer===3) {
                for(let i=0;i<12;i++) {
                    const x=w*(.28+random()*.22);
                    c.fillStyle=ink;
                    c.fillRect(x,0,w,h*random()*.34);
                    c.fillRect(x,0,1+random()*3,h*random()*.61);
                }
            }
        }
        c.restore();
    }
    light(0,h*.7,unit*.37,"#8bafad66");
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,"#030609bf");
    shade.addColorStop(.68,"#03060900");
    shade.addColorStop(1,"#020508");
    c.fillStyle=shade;
    c.fillRect(-w/2,0,w,h);
    for(let i=0;i<w*h/25;i++){
        c.fillStyle = random()<.5 ? "#ffffff0b" : "#0000001a";
        c.fillRect((random()-.5)*w,random()*h,1,1);
    }
    for(let i=0;i<90;i++){
        c.fillStyle = "rgba(255,217,151,"+random()*.65+")";
        c.fillRect((random()-.5)*w,random()*h,random()*2,1.5);
    }
    const y=h*.68;
    light(0,y,unit*.15,"#ffac4255");
    light(0,y,36,"#ffae31");
    c.fillStyle="#fff6cf";
    c.beginPath();
    c.arc(0,y,6,0,2*Math.PI);
    c.fill();
}

paintChasm();
window.addEventListener("resize",paintChasm);
