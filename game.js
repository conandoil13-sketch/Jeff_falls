const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const stageEl = document.querySelector("#stage");
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const banner = document.querySelector("#banner");
const startButton = document.querySelector("#start");

const performanceFrames = [
  "Jeff_1.png",
  "Jeff_2L.png",
  "Jeff_3L.png",
  "Jeff_4L.png",
  "Jeff_2R.png",
  "Jeff_3R.png",
  "Jeff_3R2.png",
  "Jeff_4R.png",
];
const fallFrames = [
  "Jeff_fallL.png",
  "Jeff_fallL2.png",
  "Jeff_fallL3.png",
  "Jeff_fallR.png",
  "Jeff_fallR2.png",
  "Jeff_fallR3.png",
];
const speechLines = [
  "전설이 됐어 마마",
  "Jeff Gonna Dash",
  "Jeff got a bass",
  "왤케 다 작업을 할라 들어",
  "짜식들 작업을 할라 들어",
  "제발 좀 그만 좀 달라 붙어",
  "Shawty still wanna play more huh",
  "Never grow up I'm still kinda different",
];
const audienceLines = [
  "와!",
  "예~",
  "제프리!!",
  "가자!",
  "한 번 더!",
  "마마!",
  "Dash!",
  "Bass!",
  "Play more huh!",
  "Still different!",
];
const images = new Map();

const game = {
  running: false,
  phase: "ready",
  score: 0,
  best: Number(localStorage.getItem("jeffFallsBest") || 0),
  stage: 1,
  startTime: 0,
  lastTime: 0,
  nextFallAt: 0,
  frameIndex: 0,
  frameTimer: 0,
  stageAnchorX: 450,
  stageDrift: 0,
  shake: 0,
  catchMessage: "",
  catchMessageUntil: 0,
  speechLine: "",
  nextAudienceBubbleAt: 0,
};

const audienceBubbles = [];

const spotlightHazard = {
  active: false,
  startedAt: 0,
  duration: 0,
  x: 0,
  y: 0,
  radius: 0,
  flickerRate: 90,
  nextSweepAt: 0,
};

const world = {
  width: 900,
  height: 620,
  stageY: 240,
  floorY: 540,
  dpr: 1,
};

const jeff = {
  x: 450,
  y: 145,
  w: 120,
  h: 180,
  vx: 0,
  vy: 0,
  ax: 0,
  rotate: 0,
  rotateSpeed: 0,
  curveJoltAt: 0,
  curveJolted: false,
  image: null,
  mode: "perform",
};

const catcher = {
  x: 450,
  y: 548,
  targetX: 450,
  width: 170,
  emoji: "🙌🏻",
};

const keys = new Set();

function loadImages() {
  return Promise.all(
    [...performanceFrames, ...fallFrames].map(
      (name) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            images.set(name, img);
            resolve();
          };
          img.onerror = reject;
          img.src = `./assets/images/${name}`;
        }),
    ),
  );
}

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  world.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * world.dpr);
  canvas.height = Math.round(rect.height * world.dpr);
  ctx.setTransform(world.dpr, 0, 0, world.dpr, 0, 0);
  world.width = rect.width;
  world.height = rect.height;
  world.stageY = Math.round(world.height * 0.38);
  world.floorY = Math.round(world.height * 0.87);
  catcher.y = world.floorY + 10;
  catcher.width = Math.max(94, Math.min(142, world.width * 0.145));
  catcher.x = clamp(catcher.x, catcher.width / 2, world.width - catcher.width / 2);
  catcher.targetX = clamp(catcher.targetX, catcher.width / 2, world.width - catcher.width / 2);
  resetJeffToStage();
}

function resetJeffToStage() {
  jeff.w = Math.max(82, Math.min(138, world.width * 0.14));
  jeff.h = jeff.w * 1.5;
  jeff.x = clamp(jeff.x || world.width / 2, jeff.w / 2, world.width - jeff.w / 2);
  jeff.y = world.stageY - jeff.h * 0.54;
  jeff.vx = 0;
  jeff.vy = 0;
  jeff.ax = 0;
  jeff.rotate = 0;
  jeff.rotateSpeed = 0;
  jeff.mode = "perform";
}

function startGame() {
  game.running = true;
  game.phase = "perform";
  game.score = 0;
  game.stage = 1;
  game.startTime = performance.now();
  game.lastTime = game.startTime;
  game.catchMessage = "";
  game.stageAnchorX = world.width / 2;
  game.stageDrift = 0;
  game.nextAudienceBubbleAt = 0;
  audienceBubbles.length = 0;
  spotlightHazard.active = false;
  catcher.x = world.width / 2;
  catcher.targetX = catcher.x;
  jeff.x = randomBetween(world.width * 0.24, world.width * 0.76);
  resetJeffToStage();
  scheduleFall();
  updateHud();
  banner.classList.add("is-hidden");
  requestAnimationFrame(tick);
}

function scheduleFall() {
  const suspense = Math.max(420, 1550 - game.stage * 48);
  game.nextFallAt = performance.now() + randomBetween(260, suspense);
  game.phase = "perform";
  jeff.mode = "perform";
  game.stageAnchorX = randomBetween(world.width * 0.18, world.width * 0.82);
  game.stageDrift = randomBetween(-world.width * 0.18, world.width * 0.18);
  game.speechLine = randomFrom(speechLines);
  maybePrimeSpotlightHazard();
}

function triggerFall() {
  const direction = Math.random() > 0.5 ? 1 : -1;
  const fallType = Math.random() < 0.64 ? "arc" : "drop";
  const stageBoost = Math.min(2.55, 1.08 + game.stage * 0.055);
  jeff.mode = "fall";
  jeff.image = images.get(randomFrom(fallFrames));
  jeff.vy = randomBetween(2.05, 3.15) * stageBoost;
  jeff.vx = fallType === "arc" ? direction * randomBetween(2.1, 4.8) * stageBoost : direction * randomBetween(0.45, 1.35);
  jeff.ax = fallType === "arc" ? -direction * randomBetween(0.014, 0.033) : direction * randomBetween(-0.005, 0.005);
  jeff.rotateSpeed = direction * randomBetween(0.03, 0.072);
  jeff.curveJoltAt = performance.now() + randomBetween(180, 430);
  jeff.curveJolted = false;
  game.phase = "fall";
  game.shake = 14;
  if (spotlightHazard.active) {
    spotlightHazard.startedAt = performance.now();
    spotlightHazard.nextSweepAt = spotlightHazard.startedAt;
    spotlightHazard.x = jeff.x;
    spotlightHazard.y = jeff.y;
  }
}

function maybePrimeSpotlightHazard() {
  if (game.stage <= 5) {
    spotlightHazard.active = false;
    return;
  }

  const chance = Math.min(0.78, 0.18 + (game.stage - 6) * 0.045);
  spotlightHazard.active = Math.random() < chance;
  spotlightHazard.startedAt = 0;
  spotlightHazard.duration = randomBetween(760, 1280) + Math.min(520, game.stage * 22);
  spotlightHazard.radius = randomBetween(world.width * 0.18, world.width * 0.32);
  spotlightHazard.flickerRate = randomBetween(42, Math.max(46, 118 - game.stage * 3));
  spotlightHazard.x = randomBetween(world.width * 0.2, world.width * 0.8);
  spotlightHazard.y = randomBetween(world.stageY * 0.28, world.stageY + 42);
}

function tick(now) {
  const dt = Math.min(32, now - game.lastTime);
  game.lastTime = now;
  update(dt, now);
  draw(now);
  if (game.running) {
    requestAnimationFrame(tick);
  }
}

function update(dt, now) {
  const seconds = dt / 16.67;
  const keyboardSpeed = Math.max(8, world.width * 0.014);
  if (keys.has("ArrowLeft") || keys.has("KeyA")) catcher.targetX -= keyboardSpeed * seconds;
  if (keys.has("ArrowRight") || keys.has("KeyD")) catcher.targetX += keyboardSpeed * seconds;
  catcher.targetX = clamp(catcher.targetX, catcher.width / 2, world.width - catcher.width / 2);
  catcher.x += (catcher.targetX - catcher.x) * Math.min(1, 0.3 * seconds);

  if (game.phase === "perform") {
    game.frameTimer += dt;
    if (game.frameTimer > 145) {
      game.frameTimer = 0;
      game.frameIndex = (game.frameIndex + 1) % performanceFrames.length;
    }
    const sway =
      Math.sin((now - game.startTime) / 250) * (42 + game.stage * 1.8) +
      Math.sin(now / 113) * 18 +
      game.stageDrift * Math.sin(now / 690);
    const targetX = clamp(game.stageAnchorX + sway, jeff.w / 2, world.width - jeff.w / 2);
    jeff.x += (targetX - jeff.x) * 0.052;
    jeff.y = world.stageY - jeff.h * 0.54 + Math.sin(now / 86) * 8;
    jeff.image = images.get(performanceFrames[game.frameIndex]);
    if (now >= game.nextFallAt) triggerFall();
  }

  if (game.phase === "fall") {
    if (!jeff.curveJolted && now >= jeff.curveJoltAt && game.stage >= 3) {
      jeff.curveJolted = true;
      jeff.vx += randomBetween(-2.6, 2.6) * Math.min(1.8, 0.7 + game.stage * 0.06);
      jeff.ax *= randomBetween(-1.35, 1.35);
      game.shake = Math.max(game.shake, 6);
    }
    jeff.vx += jeff.ax * seconds;
    jeff.vy += (0.155 + game.stage * 0.0045) * seconds;
    jeff.x += jeff.vx * seconds;
    jeff.y += jeff.vy * seconds;
    jeff.rotate += jeff.rotateSpeed * seconds;
    updateSpotlightHazard(now);

    if (jeff.x < jeff.w / 2 || jeff.x > world.width - jeff.w / 2) {
      jeff.vx *= -0.72;
      jeff.x = clamp(jeff.x, jeff.w / 2, world.width - jeff.w / 2);
    }

    const jeffCatchY = jeff.y + jeff.h * 0.43;
    const catchZoneY = catcher.y - 66;
    if (jeffCatchY >= catchZoneY) {
      resolveCatch();
    }
  }

  updateAudienceBubbles(now);
  game.shake = Math.max(0, game.shake - dt * 0.04);
}

function updateAudienceBubbles(now) {
  for (let i = audienceBubbles.length - 1; i >= 0; i -= 1) {
    if (now - audienceBubbles[i].bornAt > audienceBubbles[i].duration) {
      audienceBubbles.splice(i, 1);
    }
  }

  if (!game.running || now < game.nextAudienceBubbleAt || audienceBubbles.length >= 5) return;

  spawnAudienceBubble(now);
  const crowdEnergy = Math.max(0, game.stage - 1) * 18;
  game.nextAudienceBubbleAt = now + randomBetween(420, Math.max(520, 1250 - crowdEnergy));
}

function spawnAudienceBubble(now) {
  const followsJeff = game.speechLine && Math.random() < 0.28;
  const text = followsJeff ? makeAudienceEcho(game.speechLine) : randomFrom(audienceLines);
  audienceBubbles.push({
    text,
    x: randomBetween(world.width * 0.08, world.width * 0.92),
    y: randomBetween(world.stageY + 92, world.floorY - 105),
    bornAt: now,
    duration: randomBetween(820, 1380),
    wobble: randomBetween(0, Math.PI * 2),
  });
}

function makeAudienceEcho(line) {
  if (line.length <= 14) return `${line}!`;
  const words = line.split(" ");
  if (words.length > 2) return `${words.slice(-3).join(" ")}!`;
  return `${line.slice(0, 10)}...!`;
}

function updateSpotlightHazard(now) {
  if (!spotlightHazard.active || !spotlightHazard.startedAt) return;
  if (now - spotlightHazard.startedAt > spotlightHazard.duration) {
    spotlightHazard.active = false;
    return;
  }

  if (now >= spotlightHazard.nextSweepAt) {
    spotlightHazard.nextSweepAt = now + randomBetween(70, 170);
    const drift = randomBetween(-world.width * 0.14, world.width * 0.14);
    spotlightHazard.x = clamp(jeff.x + drift, 0, world.width);
    spotlightHazard.y = randomBetween(world.stageY * 0.18, world.stageY + 72);
  }
}

function resolveCatch() {
  const distance = Math.abs(jeff.x - catcher.x);
  const stageTightness = Math.max(0.58, 1 - game.stage * 0.018);
  const perfect = catcher.width * 0.1045 * stageTightness;
  const good = catcher.width * 0.242 * stageTightness;
  const okay = catcher.width * 0.407 * stageTightness;

  if (distance > okay) {
    endGame();
    return;
  }

  const accuracy = Math.max(0, 1 - distance / okay);
  const bonus = distance <= perfect ? 120 : distance <= good ? 70 : 35;
  const points = Math.round((game.stage * 42 + bonus) * (0.72 + accuracy * 0.58));
  game.score += points;
  game.stage += 1;
  game.catchMessage = distance <= perfect ? `PERFECT +${points}` : distance <= good ? `NICE +${points}` : `SAVED +${points}`;
  game.catchMessageUntil = performance.now() + 900;
  game.shake = distance <= perfect ? 4 : 7;
  jeff.x = randomBetween(world.width * 0.22, world.width * 0.78);
  resetJeffToStage();
  scheduleFall();
  updateHud();
}

function endGame() {
  game.running = false;
  game.phase = "over";
  game.best = Math.max(game.best, game.score);
  localStorage.setItem("jeffFallsBest", String(game.best));
  updateHud();
  banner.querySelector("h1").textContent = "MISSED";
  banner.querySelector("p").textContent = `Stage ${game.stage} · Score ${game.score}`;
  startButton.textContent = "Retry";
  banner.classList.remove("is-hidden");
  draw(performance.now());
}

function draw(now) {
  const shakeX = game.shake ? randomBetween(-game.shake, game.shake) : 0;
  const shakeY = game.shake ? randomBetween(-game.shake, game.shake) : 0;
  ctx.clearRect(0, 0, world.width, world.height);
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawVenue(now);
  drawAudienceBubbles(now);
  drawJeff();
  drawSpeechBubble(now);
  drawSpotlightHazard(now);
  drawCatcher(now);
  drawCatchMessage(now);
  ctx.restore();
}

function drawVenue(now) {
  const stageGradient = ctx.createLinearGradient(0, 0, 0, world.stageY + 60);
  stageGradient.addColorStop(0, "#222023");
  stageGradient.addColorStop(0.55, "#2c2322");
  stageGradient.addColorStop(1, "#171617");
  ctx.fillStyle = stageGradient;
  ctx.fillRect(0, 0, world.width, world.stageY + 34);

  for (let i = 0; i < 8; i += 1) {
    const x = ((i + 0.6) / 8) * world.width;
    const pulse = 0.6 + Math.sin(now / 420 + i) * 0.18;
    ctx.fillStyle = `rgba(255, 220, 110, ${0.14 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 76, world.stageY + 42);
    ctx.lineTo(x + 76, world.stageY + 42);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#0e0e10";
  ctx.fillRect(0, world.stageY + 26, world.width, 24);
  ctx.fillStyle = "#3a2420";
  ctx.fillRect(0, world.stageY + 6, world.width, 26);
  ctx.fillStyle = "#ffe06f";
  for (let x = 14; x < world.width; x += 42) {
    ctx.beginPath();
    ctx.arc(x, world.stageY + 20, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const crowdGradient = ctx.createLinearGradient(0, world.stageY + 50, 0, world.height);
  crowdGradient.addColorStop(0, "#1f2d2b");
  crowdGradient.addColorStop(0.58, "#1a1c20");
  crowdGradient.addColorStop(1, "#0f1113");
  ctx.fillStyle = crowdGradient;
  ctx.fillRect(0, world.stageY + 50, world.width, world.height - world.stageY - 50);

  for (let row = 0; row < 5; row += 1) {
    const y = world.stageY + 92 + row * 46;
    for (let x = (row % 2) * 18; x < world.width; x += 38) {
      const hue = (x + row * 57) % 360;
      ctx.fillStyle = `hsla(${hue}, 48%, ${38 + row * 3}%, 0.48)`;
      ctx.beginPath();
      ctx.arc(x, y + Math.sin(now / 260 + x) * 2, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = "rgba(255, 244, 214, 0.22)";
  ctx.fillRect(0, world.stageY + 50, world.width, 2);
}

function drawJeff() {
  if (!jeff.image) return;
  ctx.save();
  ctx.translate(jeff.x, jeff.y);
  ctx.rotate(jeff.rotate);
  ctx.drawImage(jeff.image, -jeff.w / 2, -jeff.h / 2, jeff.w, jeff.h);
  ctx.restore();
}

function drawSpeechBubble(now) {
  if (game.phase !== "perform" || !game.speechLine) return;

  const maxWidth = Math.min(260, Math.max(150, world.width * 0.3));
  const paddingX = 13;
  const paddingY = 10;
  const fontSize = Math.max(13, Math.min(18, world.width * 0.018));
  ctx.save();
  ctx.font = `800 ${fontSize}px Inter, system-ui, Apple SD Gothic Neo, sans-serif`;

  const lines = wrapText(game.speechLine, maxWidth - paddingX * 2);
  const lineHeight = fontSize * 1.28;
  const bubbleW = Math.min(
    maxWidth,
    Math.max(104, Math.max(...lines.map((line) => ctx.measureText(line).width)) + paddingX * 2),
  );
  const bubbleH = lines.length * lineHeight + paddingY * 2;
  const preferRight = jeff.x < world.width * 0.58;
  const tailX = jeff.x + (preferRight ? jeff.w * 0.28 : -jeff.w * 0.28);
  let bubbleX = preferRight ? jeff.x + jeff.w * 0.38 : jeff.x - jeff.w * 0.38 - bubbleW;
  let bubbleY = jeff.y - jeff.h * 0.45 - bubbleH * 0.24 + Math.sin(now / 180) * 3;
  bubbleX = clamp(bubbleX, 12, world.width - bubbleW - 12);
  bubbleY = clamp(bubbleY, 78, world.stageY - bubbleH - 8);

  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "rgba(255, 250, 226, 0.94)";
  roundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 8);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 250, 226, 0.94)";
  ctx.beginPath();
  ctx.moveTo(clamp(tailX, bubbleX + 18, bubbleX + bubbleW - 18), bubbleY + bubbleH - 2);
  ctx.lineTo(tailX, jeff.y - jeff.h * 0.08);
  ctx.lineTo(clamp(tailX + (preferRight ? 18 : -18), bubbleX + 20, bubbleX + bubbleW - 20), bubbleY + bubbleH - 8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#151719";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  lines.forEach((line, index) => {
    ctx.fillText(line, bubbleX + paddingX, bubbleY + paddingY + index * lineHeight);
  });
  ctx.restore();
}

function drawAudienceBubbles(now) {
  if (!audienceBubbles.length) return;

  ctx.save();
  audienceBubbles.forEach((bubble) => {
    const age = now - bubble.bornAt;
    const fadeIn = Math.min(1, age / 160);
    const fadeOut = Math.min(1, (bubble.duration - age) / 260);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    const fontSize = Math.max(11, Math.min(15, world.width * 0.014));
    const paddingX = 9;
    const paddingY = 6;
    const maxWidth = Math.min(150, world.width * 0.24);
    const floatY = bubble.y - age * 0.018 + Math.sin(now / 150 + bubble.wobble) * 3;
    const floatX = bubble.x + Math.cos(now / 210 + bubble.wobble) * 4;

    ctx.globalAlpha = alpha;
    ctx.font = `900 ${fontSize}px Inter, system-ui, Apple SD Gothic Neo, sans-serif`;
    const lines = wrapText(bubble.text, maxWidth - paddingX * 2);
    const lineHeight = fontSize * 1.22;
    const bubbleW = Math.min(
      maxWidth,
      Math.max(48, Math.max(...lines.map((line) => ctx.measureText(line).width)) + paddingX * 2),
    );
    const bubbleH = lines.length * lineHeight + paddingY * 2;
    const x = clamp(floatX - bubbleW / 2, 8, world.width - bubbleW - 8);
    const y = clamp(floatY - bubbleH / 2, world.stageY + 58, world.floorY - bubbleH - 86);

    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "rgba(255, 246, 202, 0.9)";
    roundRect(ctx, x, y, bubbleW, bubbleH, 7);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#17191b";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    lines.forEach((line, index) => {
      ctx.fillText(line, x + bubbleW / 2, y + paddingY + index * lineHeight);
    });
  });
  ctx.restore();
}

function drawSpotlightHazard(now) {
  if (!spotlightHazard.active || !spotlightHazard.startedAt) return;
  const elapsed = now - spotlightHazard.startedAt;
  if (elapsed < 0 || elapsed > spotlightHazard.duration) return;

  const pulse =
    Math.sin(elapsed / spotlightHazard.flickerRate) > 0.1 ||
    Math.sin(elapsed / 29) > 0.78;
  const intensity = pulse ? randomBetween(0.78, 0.96) : randomBetween(0.28, 0.48);
  const radius = spotlightHazard.radius * randomBetween(0.82, 1.18);
  const x = spotlightHazard.x + Math.sin(now / 52) * 18;
  const y = spotlightHazard.y + Math.cos(now / 61) * 10;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = `rgba(255, 248, 212, ${0.2 * intensity})`;
  ctx.beginPath();
  ctx.ellipse(x, y, radius * 0.74, radius * 0.42, Math.sin(now / 240) * 0.5, 0, Math.PI * 2);
  ctx.fill();

  const gradient = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
  gradient.addColorStop(0, `rgba(255, 251, 218, ${0.76 * intensity})`);
  gradient.addColorStop(0.26, `rgba(255, 241, 143, ${0.34 * intensity})`);
  gradient.addColorStop(0.62, `rgba(255, 255, 255, ${0.1 * intensity})`);
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = `rgba(7, 8, 10, ${0.3 + 0.22 * intensity})`;
  ctx.fillRect(0, 0, world.width, world.height);

  ctx.globalCompositeOperation = "destination-out";
  const cutout = ctx.createRadialGradient(x, y, radius * 0.18, x, y, radius * 0.88);
  cutout.addColorStop(0, "rgba(0, 0, 0, 0.88)");
  cutout.addColorStop(0.55, "rgba(0, 0, 0, 0.44)");
  cutout.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = cutout;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

  ctx.globalCompositeOperation = "source-over";
  if (pulse) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.08 * intensity})`;
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(0, randomBetween(0, world.height), world.width, randomBetween(2, 8));
    }
  }
  ctx.restore();
}

function drawCatcher(now) {
  const lift = Math.sin(now / 140) * 3;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.round(catcher.width * 0.58)}px Apple Color Emoji, Segoe UI Emoji, sans-serif`;
  ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
  ctx.shadowBlur = 16;
  ctx.fillText(catcher.emoji, catcher.x, catcher.y + lift);
  ctx.restore();

  ctx.fillStyle = "rgba(255, 230, 111, 0.18)";
  ctx.fillRect(catcher.x - catcher.width / 2, catcher.y - 80, catcher.width, 4);
}

function drawCatchMessage(now) {
  if (!game.catchMessage || now > game.catchMessageUntil) return;
  const alpha = Math.min(1, (game.catchMessageUntil - now) / 320);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.font = "800 28px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#fff3a7";
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 14;
  ctx.fillText(game.catchMessage, world.width / 2, world.stageY + 82);
  ctx.restore();
}

function updateHud() {
  stageEl.textContent = game.stage;
  scoreEl.textContent = game.score;
  bestEl.textContent = game.best;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function randomFrom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function wrapText(text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";

  words.forEach((word) => {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth || !line) {
      line = testLine;
      return;
    }
    lines.push(line);
    line = word;
  });

  if (line) lines.push(line);
  return lines;
}

function roundRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

window.addEventListener("resize", fitCanvas);
window.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if ((event.code === "Space" || event.code === "Enter") && !game.running) startGame();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));

canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  catcher.targetX = clamp(event.clientX - rect.left, catcher.width / 2, world.width - catcher.width / 2);
});

canvas.addEventListener("pointerdown", (event) => {
  canvas.setPointerCapture(event.pointerId);
  if (!game.running) startGame();
});

startButton.addEventListener("click", startGame);

loadImages().then(() => {
  bestEl.textContent = game.best;
  fitCanvas();
  jeff.image = images.get(performanceFrames[0]);
  draw(performance.now());
});
