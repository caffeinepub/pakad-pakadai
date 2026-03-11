import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetHighScores, useSubmitScore } from "@/hooks/useQueries";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

// ─── Types ───────────────────────────────────────────────────────────────────
interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
}

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
}

type GameScreen = "start" | "playing" | "transition" | "gameover" | "victory";

// ─── Constants ───────────────────────────────────────────────────────────────
const CANVAS_W = 800;
const CANVAS_H = 500;
const HUD_H = 50;
const PLAY_H = CANVAS_H - HUD_H;
const PLAYER_SIZE = 22;
const BASE_SPEED = 3.2;
const ICE_FRICTION = 0.88;
const NORMAL_FRICTION = 0;
const SURVIVE_TIME = 20; // seconds per world

// ─── World definitions ───────────────────────────────────────────────────────
const WORLDS = [
  {
    id: 1,
    name: "Jungle",
    emoji: "🌿",
    bgColor: "#0d2b1a",
    groundColor: "#1a4a2e",
    obstacleColor: "#5c3d1a",
    obstacleAccent: "#2d6b3a",
    chaserSpeedMult: 1.0,
    isIce: false,
    obstacles: [
      { x: 150, y: HUD_H + 30, w: 40, h: 80 },
      { x: 150, y: HUD_H + 30, w: 80, h: 30 }, // tree canopy
      { x: 300, y: HUD_H + 180, w: 40, h: 100 },
      { x: 270, y: HUD_H + 155, w: 100, h: 35 },
      { x: 480, y: HUD_H + 60, w: 50, h: 90 },
      { x: 455, y: HUD_H + 40, w: 100, h: 35 },
      { x: 620, y: HUD_H + 220, w: 40, h: 110 },
      { x: 595, y: HUD_H + 200, w: 90, h: 35 },
      { x: 100, y: HUD_H + 250, w: 40, h: 80 },
      { x: 75, y: HUD_H + 230, w: 90, h: 35 },
      { x: 400, y: HUD_H + 320, w: 40, h: 80 },
      { x: 375, y: HUD_H + 300, w: 90, h: 35 },
    ] as Obstacle[],
  },
  {
    id: 2,
    name: "Desert",
    emoji: "🏜️",
    bgColor: "#3d2a0d",
    groundColor: "#8b6914",
    obstacleColor: "#6e5a4a",
    obstacleAccent: "#9e8060",
    chaserSpeedMult: 1.15,
    isIce: false,
    obstacles: [
      { x: 180, y: HUD_H + 50, w: 70, h: 50 },
      { x: 350, y: HUD_H + 150, w: 90, h: 60 },
      { x: 550, y: HUD_H + 80, w: 60, h: 80 },
      { x: 130, y: HUD_H + 280, w: 80, h: 55 },
      { x: 450, y: HUD_H + 290, w: 70, h: 60 },
      { x: 650, y: HUD_H + 200, w: 75, h: 70 },
      { x: 280, y: HUD_H + 340, w: 90, h: 50 },
      { x: 580, y: HUD_H + 340, w: 70, h: 55 },
      { x: 200, y: HUD_H + 170, w: 50, h: 45 },
      { x: 700, y: HUD_H + 100, w: 60, h: 65 },
    ] as Obstacle[],
  },
  {
    id: 3,
    name: "Ice Kingdom",
    emoji: "❄️",
    bgColor: "#0a1a2e",
    groundColor: "#1a3a5a",
    obstacleColor: "#7ab8d4",
    obstacleAccent: "#b8e4f4",
    chaserSpeedMult: 1.25,
    isIce: true,
    obstacles: [
      { x: 200, y: HUD_H + 40, w: 80, h: 60 },
      { x: 400, y: HUD_H + 40, w: 80, h: 60 },
      { x: 600, y: HUD_H + 40, w: 80, h: 60 },
      { x: 100, y: HUD_H + 200, w: 70, h: 70 },
      { x: 300, y: HUD_H + 200, w: 70, h: 70 },
      { x: 500, y: HUD_H + 200, w: 70, h: 70 },
      { x: 700, y: HUD_H + 200, w: 70, h: 70 },
      { x: 200, y: HUD_H + 340, w: 80, h: 60 },
      { x: 420, y: HUD_H + 340, w: 80, h: 60 },
      { x: 600, y: HUD_H + 340, w: 80, h: 60 },
    ] as Obstacle[],
  },
];

// ─── Collision helpers ────────────────────────────────────────────────────────
function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function resolveObstacles(player: Player, obstacles: Obstacle[]) {
  for (const obs of obstacles) {
    if (
      !rectsOverlap(
        player.x,
        player.y,
        player.w,
        player.h,
        obs.x,
        obs.y,
        obs.w,
        obs.h,
      )
    )
      continue;

    const overlapLeft = player.x + player.w - obs.x;
    const overlapRight = obs.x + obs.w - player.x;
    const overlapTop = player.y + player.h - obs.y;
    const overlapBottom = obs.y + obs.h - player.y;
    const minOverlap = Math.min(
      overlapLeft,
      overlapRight,
      overlapTop,
      overlapBottom,
    );

    if (minOverlap === overlapLeft) {
      player.x = obs.x - player.w;
      player.vx = 0;
    } else if (minOverlap === overlapRight) {
      player.x = obs.x + obs.w;
      player.vx = 0;
    } else if (minOverlap === overlapTop) {
      player.y = obs.y - player.h;
      player.vy = 0;
    } else {
      player.y = obs.y + obs.h;
      player.vy = 0;
    }
  }
}

function clampToBounds(player: Player) {
  if (player.x < 0) {
    player.x = 0;
    player.vx = 0;
  }
  if (player.x + player.w > CANVAS_W) {
    player.x = CANVAS_W - player.w;
    player.vx = 0;
  }
  if (player.y < HUD_H) {
    player.y = HUD_H;
    player.vy = 0;
  }
  if (player.y + player.h > CANVAS_H) {
    player.y = CANVAS_H - player.h;
    player.vy = 0;
  }
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function PakadPakadai() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const mobileKeysRef = useRef<Set<string>>(new Set());
  const gameRef = useRef({
    screen: "start" as GameScreen,
    worldIdx: 0,
    runner: {
      x: 80,
      y: HUD_H + 200,
      vx: 0,
      vy: 0,
      w: PLAYER_SIZE,
      h: PLAYER_SIZE,
    } as Player,
    chaser: {
      x: 700,
      y: HUD_H + 200,
      vx: 0,
      vy: 0,
      w: PLAYER_SIZE,
      h: PLAYER_SIZE,
    } as Player,
    worldStartTime: 0,
    totalSurvived: 0,
    transitionTimer: 0,
    animFrame: 0,
    caught: false,
  });
  const [screen, setScreen] = useState<GameScreen>("start");
  const [worldIdx, setWorldIdx] = useState(0);
  const [timer, setTimer] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [playerName, setPlayerName] = useState("");
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [scale, setScale] = useState(1);

  const { data: highScores } = useGetHighScores();
  const submitScore = useSubmitScore();

  // ── Scale canvas to fit container
  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const maxW = containerRef.current.clientWidth;
      setScale(Math.min(1, maxW / CANVAS_W));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  // ── Keyboard events
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)
      ) {
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // ── Draw helpers
  const drawWorld = useCallback(
    (ctx: CanvasRenderingContext2D, world: (typeof WORLDS)[0]) => {
      // Background
      ctx.fillStyle = world.bgColor;
      ctx.fillRect(0, HUD_H, CANVAS_W, PLAY_H);

      // Ground grid / texture
      ctx.strokeStyle = world.groundColor;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.3;
      if (world.isIce) {
        // Ice shimmer lines
        for (let x = 0; x < CANVAS_W; x += 40) {
          ctx.beginPath();
          ctx.moveTo(x, HUD_H);
          ctx.lineTo(x, CANVAS_H);
          ctx.stroke();
        }
        for (let y = HUD_H; y < CANVAS_H; y += 40) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(CANVAS_W, y);
          ctx.stroke();
        }
      } else if (world.id === 1) {
        // Jungle grass patches
        for (let i = 0; i < 20; i++) {
          const gx = (i * 137) % CANVAS_W;
          const gy = HUD_H + ((i * 97) % PLAY_H);
          ctx.fillStyle = world.groundColor;
          ctx.fillRect(gx, gy, 15, 8);
        }
      } else {
        // Desert sand dunes
        for (let x = 0; x < CANVAS_W; x += 60) {
          ctx.beginPath();
          ctx.ellipse(x + 30, CANVAS_H - 10, 40, 12, 0, 0, Math.PI);
          ctx.fillStyle = world.groundColor;
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Obstacles
      for (const obs of world.obstacles) {
        if (world.id === 1) {
          // Trees: trunk (brown) and canopy (green)
          const isTrunk = obs.h > obs.w;
          ctx.fillStyle = isTrunk ? world.obstacleColor : world.obstacleAccent;
          // Rounded top for canopy
          if (!isTrunk) {
            ctx.beginPath();
            ctx.roundRect(obs.x, obs.y, obs.w, obs.h, [8, 8, 0, 0]);
            ctx.fill();
            ctx.strokeStyle = "#1a4a1a";
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
          }
        } else if (world.id === 2) {
          // Desert rocks - rounded irregular blobs
          ctx.fillStyle = world.obstacleColor;
          ctx.beginPath();
          ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 12);
          ctx.fill();
          ctx.fillStyle = world.obstacleAccent;
          ctx.beginPath();
          ctx.roundRect(
            obs.x + 4,
            obs.y + 3,
            obs.w - 12,
            Math.floor(obs.h * 0.4),
            6,
          );
          ctx.fill();
        } else {
          // Ice blocks - crystalline
          const gradient = ctx.createLinearGradient(
            obs.x,
            obs.y,
            obs.x + obs.w,
            obs.y + obs.h,
          );
          gradient.addColorStop(0, "rgba(122, 184, 212, 0.9)");
          gradient.addColorStop(0.5, "rgba(184, 228, 244, 0.95)");
          gradient.addColorStop(1, "rgba(100, 160, 200, 0.85)");
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 4);
          ctx.fill();
          // Shine
          ctx.fillStyle = "rgba(255,255,255,0.5)";
          ctx.beginPath();
          ctx.roundRect(obs.x + 4, obs.y + 3, obs.w * 0.4, 5, 2);
          ctx.fill();
        }
      }
    },
    [],
  );

  const drawPlayer = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      player: Player,
      color: string,
      glowColor: string,
      label: string,
    ) => {
      // Glow effect
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 18;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(player.x, player.y, player.w, player.h, 5);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Eyes
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.beginPath();
      ctx.arc(player.x + 7, player.y + 8, 2.5, 0, Math.PI * 2);
      ctx.arc(player.x + 15, player.y + 8, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Label
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, player.x + player.w / 2, player.y - 5);
    },
    [],
  );

  const drawHUD = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      world: (typeof WORLDS)[0],
      elapsed: number,
    ) => {
      // HUD background
      const hudGrad = ctx.createLinearGradient(0, 0, 0, HUD_H);
      hudGrad.addColorStop(0, "rgba(8, 12, 28, 0.97)");
      hudGrad.addColorStop(1, "rgba(15, 22, 50, 0.95)");
      ctx.fillStyle = hudGrad;
      ctx.fillRect(0, 0, CANVAS_W, HUD_H);

      // Divider
      ctx.strokeStyle = "rgba(80, 200, 120, 0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, HUD_H);
      ctx.lineTo(CANVAS_W, HUD_H);
      ctx.stroke();

      // World indicator
      ctx.font = "bold 16px sans-serif";
      ctx.fillStyle = "#a8e8b8";
      ctx.textAlign = "left";
      ctx.fillText(`${world.emoji} ${world.name}`, 16, 20);
      ctx.font = "11px sans-serif";
      ctx.fillStyle = "rgba(180,220,200,0.6)";
      ctx.fillText(`World ${world.id} / 3`, 16, 36);

      // Timer
      const remaining = Math.max(0, SURVIVE_TIME - elapsed);
      ctx.font = "bold 22px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = remaining < 5 ? "#ff6b6b" : "#eafff0";
      ctx.fillText(`${remaining.toFixed(1)}s`, CANVAS_W / 2, 28);
      ctx.font = "10px sans-serif";
      ctx.fillStyle = "rgba(200,220,210,0.5)";
      ctx.fillText("SURVIVE", CANVAS_W / 2, 42);

      // Progress bar
      const progress = Math.min(1, elapsed / SURVIVE_TIME);
      const barW = 200;
      const barX = (CANVAS_W - barW) / 2;
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.beginPath();
      ctx.roundRect(barX, 36, barW, 7, 3);
      ctx.fill();
      const barColor = remaining < 5 ? "#ff6b6b" : "#4dff80";
      ctx.fillStyle = barColor;
      ctx.shadowColor = barColor;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.roundRect(barX, 36, barW * progress, 7, 3);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Player labels
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#4dff90";
      ctx.fillText("🟢 Runner (WASD)", CANVAS_W / 2 - 20, 20);
      ctx.fillStyle = "#ff5555";
      ctx.fillText("🔴 Chaser (↑↓←→)", CANVAS_W / 2 - 20, 36);

      ctx.textAlign = "right";
      ctx.font = "bold 12px sans-serif";
      ctx.fillStyle = "#ffd700";
      ctx.fillText(`Score: ${Math.floor(elapsed)}`, CANVAS_W - 16, 28);
    },
    [],
  );

  // ── Main game loop
  const gameLoop = useCallback(() => {
    const g = gameRef.current;
    if (g.screen !== "playing") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const world = WORLDS[g.worldIdx];
    const allKeys = new Set([...keysRef.current, ...mobileKeysRef.current]);
    const elapsed = (Date.now() - g.worldStartTime) / 1000;
    const isIce = world.isIce;
    const friction = isIce ? ICE_FRICTION : NORMAL_FRICTION;
    const speed = BASE_SPEED;
    const chaserSpeed = speed * world.chaserSpeedMult;

    // ── Update runner (WASD)
    if (isIce) {
      if (allKeys.has("w") || allKeys.has("W")) g.runner.vy -= speed * 0.18;
      if (allKeys.has("s") || allKeys.has("S")) g.runner.vy += speed * 0.18;
      if (allKeys.has("a") || allKeys.has("A")) g.runner.vx -= speed * 0.18;
      if (allKeys.has("d") || allKeys.has("D")) g.runner.vx += speed * 0.18;
      g.runner.vx *= friction;
      g.runner.vy *= friction;
      const maxV = speed * 1.2;
      g.runner.vx = Math.max(-maxV, Math.min(maxV, g.runner.vx));
      g.runner.vy = Math.max(-maxV, Math.min(maxV, g.runner.vy));
    } else {
      g.runner.vx = 0;
      g.runner.vy = 0;
      if (allKeys.has("w") || allKeys.has("W")) g.runner.vy = -speed;
      if (allKeys.has("s") || allKeys.has("S")) g.runner.vy = speed;
      if (allKeys.has("a") || allKeys.has("A")) g.runner.vx = -speed;
      if (allKeys.has("d") || allKeys.has("D")) g.runner.vx = speed;
    }
    g.runner.x += g.runner.vx;
    g.runner.y += g.runner.vy;

    // ── Update chaser (arrows)
    if (isIce) {
      if (allKeys.has("ArrowUp")) g.chaser.vy -= chaserSpeed * 0.18;
      if (allKeys.has("ArrowDown")) g.chaser.vy += chaserSpeed * 0.18;
      if (allKeys.has("ArrowLeft")) g.chaser.vx -= chaserSpeed * 0.18;
      if (allKeys.has("ArrowRight")) g.chaser.vx += chaserSpeed * 0.18;
      g.chaser.vx *= friction;
      g.chaser.vy *= friction;
      const maxV = chaserSpeed * 1.2;
      g.chaser.vx = Math.max(-maxV, Math.min(maxV, g.chaser.vx));
      g.chaser.vy = Math.max(-maxV, Math.min(maxV, g.chaser.vy));
    } else {
      g.chaser.vx = 0;
      g.chaser.vy = 0;
      if (allKeys.has("ArrowUp")) g.chaser.vy = -chaserSpeed;
      if (allKeys.has("ArrowDown")) g.chaser.vy = chaserSpeed;
      if (allKeys.has("ArrowLeft")) g.chaser.vx = -chaserSpeed;
      if (allKeys.has("ArrowRight")) g.chaser.vx = chaserSpeed;
    }
    g.chaser.x += g.chaser.vx;
    g.chaser.y += g.chaser.vy;

    // ── Obstacle collision
    resolveObstacles(g.runner, world.obstacles);
    resolveObstacles(g.chaser, world.obstacles);
    clampToBounds(g.runner);
    clampToBounds(g.chaser);

    // ── Check caught
    if (
      rectsOverlap(
        g.runner.x,
        g.runner.y,
        g.runner.w,
        g.runner.h,
        g.chaser.x,
        g.chaser.y,
        g.chaser.w,
        g.chaser.h,
      )
    ) {
      g.totalSurvived += elapsed;
      g.screen = "gameover";
      setTotalScore(Math.floor(g.totalSurvived));
      setScreen("gameover");
      return;
    }

    // ── Check time up
    if (elapsed >= SURVIVE_TIME) {
      g.totalSurvived += SURVIVE_TIME;
      if (g.worldIdx >= WORLDS.length - 1) {
        g.screen = "victory";
        setTotalScore(Math.floor(g.totalSurvived));
        setScreen("victory");
        return;
      }
      g.worldIdx += 1;
      g.screen = "transition";
      g.transitionTimer = Date.now();
      setWorldIdx(g.worldIdx);
      setScreen("transition");

      // Reset positions for new world
      g.runner = {
        x: 80,
        y: HUD_H + 200,
        vx: 0,
        vy: 0,
        w: PLAYER_SIZE,
        h: PLAYER_SIZE,
      };
      g.chaser = {
        x: 700,
        y: HUD_H + 200,
        vx: 0,
        vy: 0,
        w: PLAYER_SIZE,
        h: PLAYER_SIZE,
      };

      // Show transition for 2 seconds then resume
      setTimeout(() => {
        if (gameRef.current.screen === "transition") {
          gameRef.current.screen = "playing";
          gameRef.current.worldStartTime = Date.now();
          setScreen("playing");
          gameRef.current.animFrame = requestAnimationFrame(loop);
        }
      }, 2000);
      return;
    }

    // ── Draw
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    drawWorld(ctx, world);
    drawPlayer(ctx, g.runner, "#22ff66", "#00ff44", "Runner");
    drawPlayer(ctx, g.chaser, "#ff3333", "#ff0000", "Chaser");
    drawHUD(ctx, world, elapsed);

    setTimer(Math.floor(elapsed * 10) / 10);
    g.animFrame = requestAnimationFrame(loop);
  }, [drawWorld, drawPlayer, drawHUD]);

  // We need a stable ref to the loop to use in setTimeout
  const loopRef = useRef<() => void>(() => {});
  const loop = useCallback(() => {
    loopRef.current();
  }, []);
  loopRef.current = gameLoop;

  const startGame = useCallback(() => {
    const g = gameRef.current;
    g.screen = "playing";
    g.worldIdx = 0;
    g.totalSurvived = 0;
    g.worldStartTime = Date.now();
    g.runner = {
      x: 80,
      y: HUD_H + 200,
      vx: 0,
      vy: 0,
      w: PLAYER_SIZE,
      h: PLAYER_SIZE,
    };
    g.chaser = {
      x: 700,
      y: HUD_H + 200,
      vx: 0,
      vy: 0,
      w: PLAYER_SIZE,
      h: PLAYER_SIZE,
    };
    setScreen("playing");
    setWorldIdx(0);
    setTimer(0);
    setTotalScore(0);
    setScoreSubmitted(false);
    setPlayerName("");
    cancelAnimationFrame(g.animFrame);
    g.animFrame = requestAnimationFrame(loop);
  }, [loop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => cancelAnimationFrame(gameRef.current.animFrame);
  }, []);

  // Draw start screen on canvas
  useEffect(() => {
    if (screen !== "start") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0a0d1e";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Stars
    for (let i = 0; i < 80; i++) {
      const sx = (i * 97 + 23) % CANVAS_W;
      const sy = (i * 137 + 71) % CANVAS_H;
      const r = i % 3 === 0 ? 1.5 : 0.8;
      ctx.fillStyle = `rgba(200,220,255,${0.2 + (i % 5) * 0.1})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // World preview cards
    const worlds = WORLDS;
    worlds.forEach((w, i) => {
      const cardX = 80 + i * 220;
      const cardY = 280;
      ctx.fillStyle = w.bgColor;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, 180, 100, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(100,200,150,0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(w.emoji, cardX + 90, cardY + 42);
      ctx.font = "bold 13px sans-serif";
      ctx.fillStyle = "rgba(220,240,230,0.9)";
      ctx.fillText(`World ${w.id}: ${w.name}`, cardX + 90, cardY + 68);
      ctx.font = "10px sans-serif";
      ctx.fillStyle = "rgba(160,200,180,0.7)";
      ctx.fillText(
        w.id === 1
          ? "Normal Speed"
          : w.id === 2
            ? "+15% Chaser"
            : "+25% Chaser + Ice!",
        cardX + 90,
        cardY + 86,
      );
    });
  }, [screen]);

  // Draw transition screen on canvas
  useEffect(() => {
    if (screen !== "transition") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const world = WORLDS[worldIdx];
    ctx.fillStyle = "rgba(0,0,0,0.85)";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.font = "bold 48px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#eafff0";
    ctx.shadowColor = "#4dff80";
    ctx.shadowBlur = 30;
    ctx.fillText(
      `${world.emoji} World ${world.id}`,
      CANVAS_W / 2,
      CANVAS_H / 2 - 20,
    );
    ctx.font = "bold 24px sans-serif";
    ctx.fillStyle = "#a8e8b8";
    ctx.fillText(world.name, CANVAS_W / 2, CANVAS_H / 2 + 20);
    ctx.shadowBlur = 0;
    ctx.font = "16px sans-serif";
    ctx.fillStyle = "rgba(200,230,220,0.7)";
    ctx.fillText("Get ready!", CANVAS_W / 2, CANVAS_H / 2 + 56);
  }, [screen, worldIdx]);

  const handleSubmitScore = async () => {
    if (!playerName.trim()) {
      toast.error("Please enter your name!");
      return;
    }
    try {
      await submitScore.mutateAsync({
        playerName: playerName.trim(),
        score: totalScore,
      });
      setScoreSubmitted(true);
      toast.success("Score submitted! 🎉");
    } catch {
      toast.error("Failed to submit score");
    }
  };

  // ── Mobile D-pad helpers
  const pressMobileKey = (key: string) => mobileKeysRef.current.add(key);
  const releaseMobileKey = (key: string) => mobileKeysRef.current.delete(key);

  const makeDpadBtn = (label: string, key: string, extra?: string) => {
    const handlers = {
      onPointerDown: (e: React.PointerEvent) => {
        e.preventDefault();
        pressMobileKey(key);
      },
      onPointerUp: (e: React.PointerEvent) => {
        e.preventDefault();
        releaseMobileKey(key);
      },
      onPointerLeave: (e: React.PointerEvent) => {
        e.preventDefault();
        releaseMobileKey(key);
      },
    };
    return (
      <button type="button" className={`dpad-btn ${extra ?? ""}`} {...handlers}>
        {label}
      </button>
    );
  };

  return (
    <div className="min-h-screen star-bg flex flex-col items-center justify-start py-4 px-2">
      {/* Title */}
      <div className="text-center mb-4">
        <h1
          className="game-title text-4xl md:text-5xl font-extrabold tracking-tight neon-green"
          style={{ color: "oklch(0.88 0.22 130)" }}
        >
          🏃 Pakad Pakadai
        </h1>
        <p className="text-sm mt-1" style={{ color: "oklch(0.6 0.08 130)" }}>
          2-Player Chase Game • 3 Worlds
        </p>
      </div>

      {/* Canvas wrapper */}
      <div ref={containerRef} className="w-full max-w-[800px] relative">
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            width: CANVAS_W,
            height: CANVAS_H,
          }}
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="block rounded-xl"
            style={{
              border: "2px solid oklch(0.3 0.08 130)",
              boxShadow: "0 0 40px oklch(0.4 0.15 130 / 0.3)",
            }}
          />
        </div>
        <div style={{ height: CANVAS_H * scale }} />

        {/* Start Screen Overlay */}
        {screen === "start" && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-start pt-8"
            style={{ paddingTop: "16px" }}
          >
            <div className="text-center mb-2">
              <p
                className="text-lg font-bold"
                style={{ color: "oklch(0.88 0.22 130)" }}
              >
                Survive 20 seconds in each world!
              </p>
              <p className="text-sm" style={{ color: "oklch(0.6 0.08 200)" }}>
                Runner: WASD &nbsp;|&nbsp; Chaser: Arrow Keys
              </p>
            </div>

            {/* Leaderboard */}
            <div
              className="mt-2 rounded-xl p-3"
              style={{
                background: "rgba(8,15,30,0.85)",
                border: "1px solid oklch(0.25 0.06 270)",
                minWidth: 200,
              }}
            >
              <h3
                className="text-center font-bold text-sm mb-2"
                style={{ color: "oklch(0.78 0.18 195)" }}
              >
                🏆 Top Scores
              </h3>
              {!highScores || highScores.length === 0 ? (
                <p
                  className="text-xs text-center"
                  style={{ color: "oklch(0.5 0.04 270)" }}
                >
                  No scores yet. Be the first!
                </p>
              ) : (
                <div className="space-y-1" data-ocid="leaderboard.list">
                  {highScores.slice(0, 5).map((s, i) => (
                    <div
                      key={s.playerName}
                      className="flex justify-between gap-6 text-xs"
                      data-ocid={`leaderboard.item.${i + 1}`}
                    >
                      <span
                        style={{
                          color:
                            i === 0
                              ? "#ffd700"
                              : i === 1
                                ? "#c0c0c0"
                                : i === 2
                                  ? "#cd7f32"
                                  : "oklch(0.6 0.04 270)",
                        }}
                      >
                        {i === 0
                          ? "🥇"
                          : i === 1
                            ? "🥈"
                            : i === 2
                              ? "🥉"
                              : `${i + 1}.`}{" "}
                        {s.playerName}
                      </span>
                      <span style={{ color: "oklch(0.88 0.22 130)" }}>
                        {s.score.toString()}s
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              data-ocid="game.primary_button"
              onClick={startGame}
              className="mt-4 px-8 py-3 rounded-xl font-bold text-lg transition-all hover:scale-105 active:scale-95"
              style={{
                background: "oklch(0.88 0.22 130)",
                color: "oklch(0.1 0.02 130)",
                boxShadow:
                  "0 0 25px oklch(0.88 0.22 130 / 0.5), 0 0 50px oklch(0.88 0.22 130 / 0.2)",
                fontFamily: "var(--font-display, sans-serif)",
              }}
            >
              🎮 Start Game
            </button>
          </div>
        )}

        {/* Game Over Overlay */}
        {screen === "gameover" && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center"
            style={{ background: "rgba(0,0,0,0.75)" }}
            data-ocid="gameover.panel"
          >
            <div
              className="text-center rounded-2xl p-8"
              style={{
                background: "rgba(30,10,10,0.95)",
                border: "2px solid oklch(0.62 0.26 15 / 0.6)",
                boxShadow: "0 0 40px oklch(0.62 0.26 15 / 0.3)",
              }}
            >
              <p className="text-5xl mb-2">😱</p>
              <h2
                className="game-title text-3xl font-extrabold neon-red mb-1"
                style={{ color: "oklch(0.72 0.26 15)" }}
              >
                PAKAD LIYA!
              </h2>
              <p
                className="text-sm mb-1"
                style={{ color: "oklch(0.6 0.04 270)" }}
              >
                You were caught in {WORLDS[gameRef.current.worldIdx]?.name}!
              </p>
              <p
                className="text-2xl font-bold mt-3"
                style={{ color: "oklch(0.88 0.22 130)" }}
              >
                Score: <span>{totalScore}</span>s
              </p>
              <button
                type="button"
                data-ocid="gameover.primary_button"
                onClick={startGame}
                className="mt-5 px-6 py-2 rounded-xl font-bold transition-all hover:scale-105 active:scale-95"
                style={{
                  background: "oklch(0.88 0.22 130)",
                  color: "oklch(0.1 0.02 130)",
                }}
              >
                🔄 Play Again
              </button>
              <button
                type="button"
                data-ocid="gameover.secondary_button"
                onClick={() => setScreen("start")}
                className="ml-3 mt-5 px-6 py-2 rounded-xl font-bold transition-all hover:scale-105"
                style={{
                  background: "rgba(255,255,255,0.1)",
                  color: "oklch(0.8 0.04 270)",
                }}
              >
                🏠 Menu
              </button>
            </div>
          </div>
        )}

        {/* Victory Overlay */}
        {screen === "victory" && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center"
            style={{ background: "rgba(0,0,0,0.8)" }}
            data-ocid="victory.panel"
          >
            <div
              className="text-center rounded-2xl p-8"
              style={{
                background: "rgba(5,20,10,0.97)",
                border: "2px solid oklch(0.88 0.22 130 / 0.6)",
                boxShadow: "0 0 60px oklch(0.88 0.22 130 / 0.3)",
              }}
            >
              <p className="text-5xl mb-2">🎉🏆🎉</p>
              <h2
                className="game-title text-3xl font-extrabold neon-green mb-1"
                style={{ color: "oklch(0.88 0.22 130)" }}
              >
                JEET GAYE!
              </h2>
              <p className="text-sm" style={{ color: "oklch(0.7 0.12 130)" }}>
                You survived all 3 worlds!
              </p>
              <p
                className="text-3xl font-bold mt-3"
                style={{ color: "#ffd700" }}
              >
                Total Score: <span>{totalScore}</span>s
              </p>

              {!scoreSubmitted ? (
                <div className="mt-4 flex gap-2 items-center justify-center">
                  <Input
                    data-ocid="victory.input"
                    placeholder="Your name"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSubmitScore()}
                    className="w-36 text-center"
                    style={{
                      background: "rgba(255,255,255,0.08)",
                      border: "1px solid oklch(0.4 0.1 130 / 0.5)",
                      color: "white",
                    }}
                  />
                  <Button
                    data-ocid="victory.submit_button"
                    onClick={handleSubmitScore}
                    disabled={submitScore.isPending}
                    style={{
                      background: "oklch(0.88 0.22 130)",
                      color: "oklch(0.1 0.02 130)",
                    }}
                  >
                    {submitScore.isPending ? "..." : "Submit 🏆"}
                  </Button>
                </div>
              ) : (
                <p
                  className="mt-3 text-sm"
                  style={{ color: "oklch(0.88 0.22 130)" }}
                  data-ocid="victory.success_state"
                >
                  ✅ Score saved!
                </p>
              )}

              <div className="mt-4 flex gap-3 justify-center">
                <button
                  type="button"
                  data-ocid="victory.primary_button"
                  onClick={startGame}
                  className="px-6 py-2 rounded-xl font-bold transition-all hover:scale-105"
                  style={{
                    background: "oklch(0.88 0.22 130)",
                    color: "oklch(0.1 0.02 130)",
                  }}
                >
                  🔄 Play Again
                </button>
                <button
                  type="button"
                  data-ocid="victory.secondary_button"
                  onClick={() => setScreen("start")}
                  className="px-6 py-2 rounded-xl font-bold transition-all hover:scale-105"
                  style={{
                    background: "rgba(255,255,255,0.08)",
                    color: "oklch(0.8 0.04 270)",
                  }}
                >
                  🏠 Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile D-pads (show always, especially on mobile) */}
      {(screen === "playing" || screen === "transition") && (
        <div className="flex w-full max-w-[800px] justify-between mt-3 px-2 md:hidden">
          {/* Runner D-pad (WASD) */}
          <div className="flex flex-col items-center gap-1">
            <p
              className="text-xs mb-1 font-bold"
              style={{ color: "oklch(0.7 0.15 130)" }}
            >
              🟢 Runner
            </p>
            <div className="grid grid-cols-3 gap-1">
              <div />
              {makeDpadBtn("▲", "w")}
              <div />
              {makeDpadBtn("◀", "a")}
              {makeDpadBtn("▼", "s")}
              {makeDpadBtn("▶", "d")}
            </div>
          </div>
          {/* Timer display */}
          <div className="flex flex-col items-center justify-center">
            <p
              className="text-3xl font-bold"
              style={{ color: "oklch(0.88 0.22 130)" }}
            >
              {Math.max(0, SURVIVE_TIME - timer).toFixed(0)}s
            </p>
            <p className="text-xs" style={{ color: "oklch(0.5 0.06 130)" }}>
              World {worldIdx + 1}/3
            </p>
          </div>
          {/* Chaser D-pad (arrows) */}
          <div className="flex flex-col items-center gap-1">
            <p
              className="text-xs mb-1 font-bold"
              style={{ color: "oklch(0.65 0.24 15)" }}
            >
              🔴 Chaser
            </p>
            <div className="grid grid-cols-3 gap-1">
              <div />
              {makeDpadBtn("▲", "ArrowUp")}
              <div />
              {makeDpadBtn("◀", "ArrowLeft")}
              {makeDpadBtn("▼", "ArrowDown")}
              {makeDpadBtn("▶", "ArrowRight")}
            </div>
          </div>
        </div>
      )}

      {/* Desktop controls hint */}
      {screen === "start" && (
        <div
          className="mt-3 flex gap-6 text-xs"
          style={{ color: "oklch(0.4 0.04 270)" }}
        >
          <span>
            🟢 Runner:{" "}
            <kbd
              className="px-1 py-0.5 rounded"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              W
            </kbd>
            <kbd
              className="px-1 py-0.5 rounded ml-1"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              A
            </kbd>
            <kbd
              className="px-1 py-0.5 rounded ml-1"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              S
            </kbd>
            <kbd
              className="px-1 py-0.5 rounded ml-1"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              D
            </kbd>
          </span>
          <span>
            🔴 Chaser:{" "}
            <kbd
              className="px-1 py-0.5 rounded"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              ↑
            </kbd>
            <kbd
              className="px-1 py-0.5 rounded ml-1"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              ↓
            </kbd>
            <kbd
              className="px-1 py-0.5 rounded ml-1"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              ←
            </kbd>
            <kbd
              className="px-1 py-0.5 rounded ml-1"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              →
            </kbd>
          </span>
        </div>
      )}

      {/* Footer */}
      <footer
        className="mt-6 text-center text-xs"
        style={{ color: "oklch(0.35 0.04 270)" }}
      >
        © {new Date().getFullYear()}. Built with ❤️ using{" "}
        <a
          href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
          style={{ color: "oklch(0.5 0.08 130)" }}
        >
          caffeine.ai
        </a>
      </footer>
    </div>
  );
}
