const route = [
  [-35,164], [136,164], [136,430], [350,430], [350,214], [590,214], [590,481],
  [850,481], [850,319], [762,319], [762,110], [1085,110]
];

function roundedRoute(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length - 1; i += 1) {
    const [x, y] = points[i];
    ctx.arcTo(x, y, ...points[i + 1], 36);
  }
  ctx.lineTo(...points.at(-1));
}

export function paintTerrain(canvas, map) {
  const ctx = canvas.getContext('2d');
  const {width, height} = canvas;
  const light = ctx.createRadialGradient(360,190,38,550,290,737);
  light.addColorStop(0,'#325746');
  light.addColorStop(1,'#172e2c');
  ctx.fillStyle = light;
  ctx.fillRect(0,0,width,height);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#b7f3d31a';
  ctx.beginPath();
  for (let x = 0; x <= width; x += 35) { ctx.moveTo(x,0); ctx.lineTo(x,height); }
  for (let y = 0; y <= height; y += 35) { ctx.moveTo(0,y); ctx.lineTo(width,y); }
  ctx.stroke();

  for (const [cx,cy,rx,ry] of [[103,560,158,64],[449,43,215,87],[972,252,131,58],[500,597,151,49]]) {
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(cx,cy,rx+i*13,ry+i*9,-0.15,0,Math.PI*2);
      ctx.strokeStyle = '#b0edc322';
      ctx.stroke();
    }
  }

  if (map.water) {
    for (const [cx,cy,rx,ry] of [[467,347,73,58], [962,515,115,74]]) {
      ctx.beginPath();
      ctx.ellipse(cx,cy,rx,ry,-.2,0,Math.PI*2);
      ctx.fillStyle = '#2b5d69';
      ctx.fill();
      ctx.strokeStyle = '#8ce4e07b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      for (let i = -1; i <= 1; i += 1) {
        ctx.moveTo(cx - 30,cy + 13*i);
        ctx.lineTo(cx + 28,cy + 13*i);
      }
      ctx.strokeStyle = '#a0fcf03c';
      ctx.stroke();
    }
  }
  roundedRoute(ctx, route);
  ctx.lineCap = 'round';
  for (const [size, color] of [[50,'#142925'],[43,'#bb9a67'],[38,'#8b7654'],[32,'#9e865c']]) {
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.setLineDash([8,15]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e5c18a9b';
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = 'bold 16px system-ui';
  ctx.fillStyle = '#bbd5c4';
  ctx.fillText('WEJŚCIE',18,129);
  ctx.textAlign = 'right';
  ctx.fillText('WYJŚCIE',width-17,75);
  ctx.textAlign = 'left';
}
