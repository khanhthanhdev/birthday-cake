// Every texture is drawn on a canvas, so the gifts need no image files and
// take the cake's colours.

import { CanvasTexture, Color, RepeatWrapping, SRGBColorSpace } from "three";

type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

// The app's own fonts, which have Vietnamese letters. The gift loads them
// before it draws (SCENE_FONTS in ../index.tsx); keep the two in step.
const SERIF = 'Lora, Cambria, "Times New Roman", serif';
const SANS = '"Be Vietnam Pro", system-ui, sans-serif';
const SCRIPT = '"Dancing Script", cursive';
const INK = "#2e2420";
const PARTY_COLORS = ["#ff5d8f", "#ffd23f", "#3bceac", "#5e8bff", "#ff8c42", "#b085f5"];

function canvasTexture(width: number, height: number, draw: Draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // Pages are read at a slant, where plain filtering blurs the text.
  texture.anisotropy = 8;
  return texture;
}

/** `color` mixed with white (positive `amount`) or black (negative), by up to 1. */
export const shade = (color: string, amount: number) => {
  // Mixed in sRGB, as the eye sees it. Color works in linear light, where a
  // little white turns a dark colour pale.
  const from = new Color(color).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const to = amount > 0 ? 1 : 0;
  const mix = (channel: number) => channel + (to - channel) * Math.abs(amount);
  const mixed = new Color().setRGB(mix(from.r), mix(from.g), mix(from.b), SRGBColorSpace);
  return `#${mixed.getHexString()}`;
};

// Light is added to the scene, and the canvas is see-through, so what must
// not show has to be transparent: black would darken the backdrop behind it.

/** A soft round dot that fades to nothing, for sparkles and glows. */
export const dotTexture = () =>
  canvasTexture(64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.3, "rgba(255, 255, 255, 0.55)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  });

/** Light that is bright at the bottom and gone by the top, for the beam out of the box. */
export const beamTexture = () =>
  canvasTexture(4, 128, (ctx, w, h) => {
    const beam = ctx.createLinearGradient(0, h, 0, 0);
    beam.addColorStop(0, "rgba(255, 255, 255, 1)");
    beam.addColorStop(0.4, "rgba(255, 255, 255, 0.35)");
    beam.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, h);
  });

/** A soft dark patch for the ground under a gift. */
export const shadowTexture = () =>
  canvasTexture(128, 128, (ctx) => {
    const blob = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    blob.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    blob.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = blob;
    ctx.fillRect(0, 0, 128, 128);
  });

/** Wrapping paper in `color`, scattered with paler dots and stars. */
export function wrappingPaper(color: string) {
  const texture = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    for (const [x, y] of [[64, 64], [192, 192]]) star(ctx, x, y, 22);
    for (const [x, y] of [[192, 64], [64, 192]]) {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.45 : radius;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export interface CakeColors {
  sponge: string;
  icing: string;
  candle: string;
}

// A two-tier cake with lit candles, about 360 wide and 400 tall at scale 1,
// standing on (x, y).
function drawCake(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, colors: CakeColors) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = "#e6e6e6";
  ctx.beginPath();
  ctx.ellipse(0, -8, 190, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const tier = (width: number, top: number, height: number) => {
    ctx.fillStyle = colors.sponge;
    roundRect(ctx, -width / 2, top, width, height, 18);
    ctx.fillStyle = shade(colors.sponge, -0.18);
    roundRect(ctx, -width / 2, top + height * 0.55, width, height * 0.45, 18);
    // Icing over the top edge, running down in drips.
    ctx.fillStyle = colors.icing;
    roundRect(ctx, -width / 2, top, width, 34, 18);
    const drips = Math.round(width / 52);
    for (let i = 0; i < drips; i++) {
      const dx = -width / 2 + (width / drips) * (i + 0.5);
      roundRect(ctx, dx - 17, top + 8, 34, 34 + ((i * 37) % 30), 17);
    }
  };
  tier(320, -130, 118);
  tier(220, -238, 112);

  for (const dx of [-60, 0, 60]) {
    ctx.fillStyle = colors.candle;
    roundRect(ctx, dx - 9, -306, 18, 72, 6);
    const flame = ctx.createRadialGradient(dx, -322, 2, dx, -326, 26);
    flame.addColorStop(0, "#fff7c2");
    flame.addColorStop(0.5, "#ffb300");
    flame.addColorStop(1, "#ff6a00");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(dx, -330, 13, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paper(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sheet = ctx.createLinearGradient(0, 0, w, h);
  sheet.addColorStop(0, "#fffdf6");
  sheet.addColorStop(1, "#f5ecd9");
  ctx.fillStyle = sheet;
  ctx.fillRect(0, 0, w, h);
}

function confettiDots(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = PARTY_COLORS[i % PARTY_COLORS.length];
    ctx.beginPath();
    ctx.arc(((i * 197) % 1000) * (w / 1000), ((i * 331) % 1000) * (h / 1000), 6 + (i % 4) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Pages are 1024 x 1434, the shape of the card's 1.5 x 2.1 pages.
const PAGE = [1024, 1434] as const;

/** The front of the card: a cake, "Happy Birthday" and the name, inside a foil frame. */
export const cardCover = (cover: string, ink: string, name: string, cake: CakeColors) =>
  canvasTexture(...PAGE, (ctx, w, h) => {
    const background = ctx.createLinearGradient(0, 0, w, h);
    background.addColorStop(0, shade(cover, 0.22));
    background.addColorStop(0.55, cover);
    background.addColorStop(1, shade(cover, -0.3));
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    confettiDots(ctx, w, h, 26, 0.3);

    const foil = ctx.createLinearGradient(0, 0, w, h);
    foil.addColorStop(0, "#fff1b8");
    foil.addColorStop(0.5, "#d9a441");
    foil.addColorStop(1, "#fff1b8");
    ctx.strokeStyle = foil;
    ctx.lineWidth = 12;
    ctx.strokeRect(52, 52, w - 104, h - 104);
    ctx.lineWidth = 3;
    ctx.strokeRect(80, 80, w - 160, h - 160);

    // The cake is the colour of the cover, so it sits on a cream medallion.
    ctx.fillStyle = "#fff7e8";
    ctx.beginPath();
    ctx.arc(w / 2, 450, 290, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.stroke();
    drawCake(ctx, w / 2, 640, 1.05, cake);

    ctx.textAlign = "center";
    ctx.fillStyle = ink;
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.font = `700 170px ${SCRIPT}`;
    ctx.fillText("Happy", w / 2, 880);
    ctx.fillText("Birthday", w / 2, 1050);
    if (name) {
      ctx.font = `600 76px ${SANS}`;
      ctx.fillText(name, w / 2, 1210, w - 240);
    }
  });

/** The inside of the cover: plain paper with a few dots, as the pop-ups stand in front of it. */
export const cardInside = () =>
  canvasTexture(...PAGE, (ctx, w, h) => {
    paper(ctx, w, h);
    confettiDots(ctx, w, h, 40, 0.22);
  });

// Breaks `text` into lines no wider than `width`, splitting a word only when
// it is longer than a line.
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      let rest = word;
      while (ctx.measureText(rest).width > width) {
        let fit = rest.length - 1;
        while (fit > 1 && ctx.measureText(rest.slice(0, fit)).width > width) fit--;
        if (line) lines.push(line);
        line = "";
        lines.push(rest.slice(0, fit));
        rest = rest.slice(fit);
      }
      const joined = line ? `${line} ${rest}` : rest;
      if (ctx.measureText(joined).width > width) {
        lines.push(line);
        line = rest;
      } else {
        line = joined;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** The page with the sender's note, in type that shrinks until the note fits. */
export const cardNote = (name: string, letter: string, sender: string) =>
  canvasTexture(...PAGE, (ctx, w, h) => {
    paper(ctx, w, h);
    const margin = 104;
    const width = w - margin * 2;
    const top = 290;
    const room = h - top - (sender ? 330 : 180);
    ctx.fillStyle = INK;
    ctx.font = `bold 70px ${SERIF}`;
    ctx.fillText(`Dear ${name || "you"},`, margin, 200, width);

    let size = 64;
    let lines: string[];
    do {
      size -= 4;
      ctx.font = `${size}px ${SERIF}`;
      lines = wrap(ctx, letter, width);
    } while (lines.length * size * 1.5 > room && size > 28);
    lines.forEach((line, i) => ctx.fillText(line, margin, top + size + i * size * 1.5));

    if (sender) {
      ctx.textAlign = "right";
      ctx.font = `italic 62px ${SERIF}`;
      ctx.fillText(`\u2014 ${sender}`, w - margin, top + size + lines.length * size * 1.5 + 70, width);
    }
  });

// A cut-out is a drawing with a rim of cream paper around it, on a clear
// background, as if cut from card with scissors.
function cutout(size: number, draw: Draw) {
  return canvasTexture(size, size, (ctx, w, h) => {
    const art = document.createElement("canvas");
    art.width = w;
    art.height = h;
    draw(art.getContext("2d")!, w, h);
    // The drawing stamped in a ring makes its fattened outline; fill that with paper.
    for (let i = 0; i < 20; i++) {
      const angle = (i * Math.PI) / 10;
      ctx.drawImage(art, Math.cos(angle) * 12, Math.sin(angle) * 12);
    }
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(art, 0, 0);
  });
}

export const cakeCutout = (cake: CakeColors) =>
  cutout(512, (ctx, w, h) => drawCake(ctx, w / 2, h - 30, 1.2, cake));

export const balloonsCutout = () =>
  cutout(512, (ctx, w, h) => {
    const balloons = [
      { x: 140, y: 170, r: 86, color: PARTY_COLORS[0] },
      { x: 370, y: 150, r: 92, color: PARTY_COLORS[3] },
      { x: 256, y: 250, r: 80, color: PARTY_COLORS[1] },
    ];
    ctx.strokeStyle = "#8a7b6a";
    ctx.lineWidth = 5;
    for (const b of balloons) {
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.r * 1.15);
      ctx.quadraticCurveTo(b.x, h - 140, w / 2, h - 24);
      ctx.stroke();
    }
    for (const b of balloons) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r, b.r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(b.x - 12, b.y + b.r * 1.15 + 14);
      ctx.lineTo(b.x, b.y + b.r * 1.15 - 6);
      ctx.lineTo(b.x + 12, b.y + b.r * 1.15 + 14);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      ctx.beginPath();
      ctx.ellipse(b.x - b.r * 0.38, b.y - b.r * 0.45, b.r * 0.14, b.r * 0.28, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

export const presentsCutout = () =>
  cutout(512, (ctx, _w, h) => {
    const present = (x: number, width: number, height: number, box: string, bow: string) => {
      const top = h - 30 - height;
      ctx.fillStyle = box;
      roundRect(ctx, x, top, width, height, 10);
      ctx.fillStyle = shade(box, 0.2);
      roundRect(ctx, x - 12, top - 34, width + 24, 44, 10);
      ctx.fillStyle = bow;
      ctx.fillRect(x + width / 2 - 16, top - 34, 32, height + 34);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + width / 2 + side * 30, top - 56, 30, 20, side * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    present(40, 170, 130, PARTY_COLORS[3], PARTY_COLORS[1]);
    present(300, 150, 170, PARTY_COLORS[2], PARTY_COLORS[4]);
    present(190, 120, 90, PARTY_COLORS[0], "#ffffff");
  });

/** The paper tag that hangs from the balloon. */
export const tagTexture = (label: string) =>
  canvasTexture(512, 256, (ctx, w, h) => {
    paper(ctx, w, h);
    ctx.strokeStyle = "#d9a441";
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 96px ${SANS}`;
    ctx.fillText(label, w / 2, h / 2 + 6, w - 80);
  });

/** The face of the wax seal: a heart pressed into the wax. */
export const sealTexture = (wax: string) =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = wax;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = shade(wax, -0.25);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = shade(wax, 0.4);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `76px ${SANS}`;
    ctx.fillText("\u2665", 64, 70);
  });

/** A sheet of ruled writing paper, for the letter in the envelope. */
export const letterTexture = () =>
  canvasTexture(512, 512, (ctx, w, h) => {
    paper(ctx, w, h);
    ctx.fillStyle = "#d9cdb8";
    for (let y = 90; y < h - 60; y += 56) ctx.fillRect(56, y, y > h - 140 ? (w - 112) * 0.6 : w - 112, 8);
  });

/**
 * A white musical note, a quaver or two beamed quavers, to be tinted. Drawn
 * by hand: not every font has the note symbols.
 */
export const musicNote = (beamed: boolean) =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = ctx.strokeStyle = "#ffffff";
    const head = (x: number, y: number) => {
      ctx.beginPath();
      ctx.ellipse(x, y, 19, 13, -0.4, 0, Math.PI * 2);
      ctx.fill();
    };
    ctx.lineWidth = 8;
    if (beamed) {
      head(34, 102);
      head(92, 90);
      ctx.beginPath();
      ctx.moveTo(50, 98);
      ctx.lineTo(50, 28);
      ctx.moveTo(108, 86);
      ctx.lineTo(108, 16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(46, 22);
      ctx.lineTo(112, 10);
      ctx.lineTo(112, 28);
      ctx.lineTo(46, 40);
      ctx.fill();
    } else {
      head(52, 100);
      ctx.beginPath();
      ctx.moveTo(68, 96);
      ctx.lineTo(68, 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(64, 12);
      ctx.bezierCurveTo(78, 40, 108, 44, 96, 82);
      ctx.bezierCurveTo(98, 58, 84, 50, 64, 44);
      ctx.fill();
    }
  });

/** Candy stripes that wind round a rocket. */
export function rocketPaper(color: string, stripe: string) {
  const texture = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = stripe;
    // Slanted bands that meet themselves across the texture's edges.
    for (const offset of [-w, 0]) {
      ctx.beginPath();
      ctx.moveTo(offset, h);
      ctx.lineTo(offset + 44, h);
      ctx.lineTo(offset + w + 44, 0);
      ctx.lineTo(offset + w, 0);
      ctx.fill();
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}
