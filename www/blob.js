"use strict";

// Customizable blob avatar: drawing, the "blob:c=…;e=…" format and the appearance editor.
// The same format is drawn on the WPF side by BlobAvatarHelper.cs; keep both in sync.
const BlobArt = (() => {
  const COLORS = ["#FFFFFF", "#FF3B30", "#FF9500", "#FFD60A", "#34C759", "#00C7BE", "#0A84FF", "#AF52DE", "#FF2D92"];
  const LEGACY_COLORS = ["#FF3B30", "#FF9500", "#FFD60A", "#34C759", "#00C7BE", "#0A84FF", "#AF52DE", "#FF2D92"];
  const EYES = ["oval", "round", "shine", "happy", "sleepy", "wink", "heart", "star", "spiral", "xeyes", "sparkle", "sly", "teary", "lashes", "lashhappy"];
  const MIRROR_EYES = new Set(["lashes", "lashhappy"]);
  const BROWS = ["none", "neutral", "up", "angry", "worried"];
  const MOUTHS = ["none", "smile", "o", "calm", "sad", "toothy", "tongue", "cat", "laugh", "wavy"];
  const HEAD_ACC = ["bow", "crown", "sprout", "halo"];
  const FACE_ACC = ["mustache", "freckles", "glasses", "blush", "bowtie"];
  const EXCLUSIVE_ACC = [...HEAD_ACC, "horns"];
  const ACCESSORIES = ["mustache", "freckles", "glasses", "bow", "crown", "sprout", "halo", "blush", "bowtie", "horns"];
  const SKINS = ["smooth", "fluffy", "matte", "jelly"];
  const SKIN_LABEL = { smooth: "Гладкая", fluffy: "Пушистая", matte: "Матовая", jelly: "Желе" };
  const POSES = ["normal", "curious", "confident", "shy", "dreamy", "lively", "rest"];

  const SHAPE = "M184.1 80.4C186.1 85.3 188.4 90.8 188.9 96.1C189.4 101.4 189.2 107.4 187.1 112.1C185.0 116.8 180.8 121.4 176.2 124.4C171.6 127.4 164.7 128.8 159.3 130.2C153.9 131.5 148.4 131.8 143.7 132.5C139.1 133.3 135.3 134.1 131.4 134.8C127.5 135.5 124.0 136.2 120.5 136.7C116.9 137.1 113.5 137.4 110.1 137.7C106.7 137.9 103.4 138.1 100.0 138.2C96.6 138.3 93.3 138.3 89.8 138.2C86.3 138.2 82.9 138.1 79.1 137.9C75.4 137.7 71.5 137.5 67.3 137.1C63.1 136.6 58.8 136.1 53.9 135.4C49.1 134.6 43.5 134.0 38.1 132.3C32.8 130.7 26.4 128.8 22.0 125.5C17.7 122.1 13.9 117.3 12.1 112.4C10.4 107.5 10.6 101.4 11.4 96.1C12.2 90.7 14.6 85.2 16.8 80.4C19.0 75.6 22.1 71.2 24.7 67.1C27.3 63.0 30.0 59.4 32.4 55.8C34.9 52.2 37.1 48.8 39.4 45.4C41.8 42.1 44.0 38.7 46.6 35.6C49.2 32.5 52.0 29.5 55.1 26.9C58.1 24.2 61.5 21.8 65.0 19.7C68.4 17.6 72.2 15.9 76.0 14.4C79.8 13.0 83.8 11.9 87.8 11.1C91.8 10.4 95.9 10.0 100.0 10.0C104.1 9.9 108.2 10.1 112.3 10.7C116.4 11.3 120.5 12.2 124.4 13.5C128.3 14.8 132.2 16.5 135.8 18.4C139.5 20.4 143.0 22.7 146.2 25.3C149.5 27.9 152.6 30.8 155.4 33.9C158.3 37.0 160.8 40.4 163.3 43.9C165.7 47.4 167.7 51.1 170.0 55.0C172.2 58.8 174.4 62.7 176.7 66.9C179.1 71.1 182.0 75.6 184.1 80.4Z";
  const MUSTACHE = "M0 13C-3 9-9 8-14 11-17 13-20 13-22 11-21 16-15 19-8 18-4 17-2 15 0 14 2 15 4 17 8 18 15 19 21 16 22 11 20 13 17 13 14 11 9 8 3 9 0 13Z";
  const FRECKLES = '<circle cx="-26" cy="11" r="1.6"/><circle cx="-21" cy="14" r="1.5"/><circle cx="-28" cy="16" r="1.4"/><circle cx="26" cy="11" r="1.6"/><circle cx="21" cy="14" r="1.5"/><circle cx="28" cy="16" r="1.4"/>';

  const EYE = {
    oval: '<ellipse class="blinker e" rx="5.5" ry="7.5"/>',
    round: '<circle class="blinker e" r="5.5"/>',
    shine: '<g class="blinker e"><ellipse rx="6" ry="8"/><circle cx="1.8" cy="-3" r="2" fill="#fff"/></g>',
    happy: '<path d="M-5 2Q0-6 5 2" stroke="#000" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
    sleepy: '<path d="M-5 0Q0 4 5 0" stroke="#000" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
    heart: '<path class="blinker e" d="M0 5C-7 0-7-6-3.5-6-1.5-6 0-4.5 0-3.5 0-4.5 1.5-6 3.5-6 7-6 7 0 0 5Z"/>',
    star: '<path class="blinker e" d="M0 -7.4L1.9 -2.6L7 -2.3L3 1L4.3 6L0 3.2L-4.3 6L-3 1L-7 -2.3L-1.9 -2.6Z" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/>',
    spiral: '<path class="blinker e" d="M0.4 0L0.5 0.1L0.6 0.3L0.6 0.5L0.6 0.7L0.5 0.9L0.3 1.1L0 1.2L-0.3 1.3L-0.6 1.4L-0.9 1.3L-1.3 1.1L-1.6 0.9L-1.9 0.5L-2.1 0.1L-2.2 -0.3L-2.2 -0.9L-2 -1.4L-1.8 -1.9L-1.4 -2.3L-0.9 -2.7L-0.3 -2.9L0.4 -3L1.1 -3L1.8 -2.8L2.4 -2.4L3 -1.9L3.4 -1.2L3.7 -0.5L3.9 0.4L3.8 1.2L3.5 2.1L3.1 2.9L2.5 3.6L1.6 4.2L0.7 4.5L-0.3 4.7L-1.4 4.6L-2.4 4.3L-3.4 3.8L-4.2 3.1L-4.9 2.1L-5.3 1L-5.6 -0.2L-5.5 -1.4L-5.2 -2.6L-4.6 -3.8L-3.7 -4.8L-2.6 -5.6L-1.4 -6.1L0 -6.4L1.4 -6.4L2.8 -6L4.1 -5.3L5.3 -4.4L6.2 -3.2L6.9 -1.8L7.2 -0.2L7.2 1.4L6.9 3L6.1 4.5" stroke="#000" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    xeyes: '<path class="blinker e" d="M-5-5L5 5M5-5L-5 5" stroke="#000" stroke-width="2.9" fill="none" stroke-linecap="round"/>',
    sparkle: '<g class="blinker e"><ellipse rx="7.5" ry="9.5"/><circle cx="2.6" cy="-3.6" r="2.8" fill="#fff"/><circle cx="-2.4" cy="3.4" r="1.4" fill="#fff"/></g>',
    sly: '<path class="blinker e" d="M-6.5-1.5H6.5A6.5 5.5 0 0 1-6.5-1.5Z" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/>',
    teary: '<g class="blinker e"><ellipse rx="6" ry="8"/><circle cx="1.8" cy="-3" r="2" fill="#fff"/><circle cx="-1.8" cy="2.2" r="1" fill="#fff"/></g><path d="M3.8 9.5C1.4 12.6 1.4 15.2 3.8 16.2C6.2 15.2 6.2 12.6 3.8 9.5Z" fill="#6ec6ff"/>',
    lashes: '<g class="blinker e lash"><circle r="12" fill="#000" opacity="0"/><g stroke="#000" stroke-width="2" stroke-linecap="round" fill="none"><path d="M4.8-5.4Q7-6.6 9-7.6"/><path d="M3-6.8Q4.6-8.8 5.4-11"/><path d="M0-7.5Q.4-10 1.4-12"/></g><ellipse rx="6" ry="8"/><circle cx="1.8" cy="-3" r="2" fill="#fff"/></g>',
    lashhappy: '<g stroke="#000" stroke-linecap="round" fill="none"><path d="M-5.5 2Q0-6 5.5 2" stroke-width="2.8"/><path d="M4.6-.4Q6.6-1.2 8.4-1" stroke-width="1.9"/><path d="M3.2-2.4Q4.8-3.8 6-5.4" stroke-width="1.9"/><path d="M1-3.6Q1.6-5.6 1.8-7.4" stroke-width="1.9"/></g>'
  };
  const MOUTH_PATH = { none: "", smile: "M-7 13Q0 19 7 13", o: "M0 15m-3.5 0a3.5 4.5 0 1 0 7 0a3.5 4.5 0 1 0-7 0", calm: "M-5 15L5 15", sad: "M-6 17Q0 12 6 17" };
  const MOUTH_EXTRA = {
    toothy: '<path d="M-9 12Q0 24 9 12Z" fill="#fff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/><path d="M0 13.5V19" stroke="#000" stroke-width="1.3"/>',
    tongue: '<path d="M-7 13Q0 19 7 13" stroke="#000" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-1.5 16.4Q-2 24 3 23.6Q7.4 23 6 15.6Z" fill="#ff7a8a" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/>',
    cat: '<path d="M-9 13Q-4.5 20 0 13Q4.5 20 9 13" stroke="#000" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    laugh: '<path d="M-10 11H10Q10 24 0 24Q-10 24 -10 11Z" fill="#1d1d1f" stroke="#000" stroke-width="2" stroke-linejoin="round"/><path d="M-8.4 11.6H8.4V14.6H-8.4Z" fill="#fff"/><path d="M-5 22.4Q0 16.6 5 22.4Q0 24.6 -5 22.4Z" fill="#ff7a8a"/>',
    wavy: '<path d="M-9 15Q-6 11 -3 15T3 15T9 15" stroke="#000" stroke-width="2.8" fill="none" stroke-linecap="round"/>'
  };
  const GLASSES = '<g fill="#fff" fill-opacity=".14" stroke="#000" stroke-width="2.4"><circle cx="-15" cy="0" r="10.5"/><circle cx="15" cy="0" r="10.5"/></g><path d="M-4.6-1.5Q0-4.5 4.6-1.5M-25.5-2L-30-4M25.5-2L30-4" stroke="#000" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  const BLUSH = '<g fill="#ff7a95" opacity=".62"><ellipse cx="-27" cy="9" rx="6.2" ry="3.6"/><ellipse cx="27" cy="9" rx="6.2" ry="3.6"/></g>';
  const BOWTIE = '<g transform="translate(0 31)"><path d="M-1.5 0L-13-6.5Q-15.5 0-13 6.5Z" fill="#1d1d1f" stroke="#1d1d1f" stroke-width="1.6" stroke-linejoin="round"/><path d="M1.5 0L13-6.5Q15.5 0 13 6.5Z" fill="#1d1d1f" stroke="#1d1d1f" stroke-width="1.6" stroke-linejoin="round"/><rect x="-3.2" y="-3.4" width="6.4" height="6.8" rx="2" fill="#2c2c31" stroke="#1d1d1f" stroke-width="1.4"/><path d="M-11-3.2L-4.5-.6M11-3.2L4.5-.6" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".45"/></g>';
  const HEAD = {
    bow: '<g transform="translate(17 0) rotate(14)"><path d="M0-4L-17-14Q-21-4-17 6Z" fill="#ff5a7a" stroke="#000" stroke-width="2" stroke-linejoin="round"/><path d="M0-4L17-14Q21-4 17 6Z" fill="#ff5a7a" stroke="#000" stroke-width="2" stroke-linejoin="round"/><circle cx="0" cy="-4" r="4.6" fill="#e0405f" stroke="#000" stroke-width="2"/></g>',
    crown: '<path d="M-28 6L-33-24L-15-9L0-31L15-9L33-24L28 6Z" fill="#FFD60A" stroke="#1d1d1f" stroke-width="2.2" stroke-linejoin="round"/><circle cx="0" cy="-5" r="2.8" fill="#000"/>',
    sprout: '<path d="M0 4C0-6-1-14 2-24" stroke="#1d1d1f" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M2-24C-4-33-18-32-22-24C-14-20-4-20 2-24Z" fill="#34c759" stroke="#1d1d1f" stroke-width="2" stroke-linejoin="round"/>',
    halo: '<g transform="translate(0 -20)"><ellipse rx="24" ry="7" fill="none" stroke="#1d1d1f" stroke-width="6.4"/><ellipse rx="24" ry="7" fill="none" stroke="#FFD60A" stroke-width="3.6"/></g>'
  };
  const BROW = { none: "", neutral: "M-6 0L6 0", up: "M-6 1Q0-4 6 1", angry: "M-6-3L6 4", worried: "M-6 4L6-3" };
  const MOUTH = MOUTH_PATH;

  const pick = (list, value, fallback) => (list.includes(value) ? value : fallback);

  function normalize(config) {
    const color = /^#[0-9a-f]{6}$/i.test(config?.color || "") ? config.color.toUpperCase() : COLORS[0];
    return {
      color,
      eyes: pick(EYES, config?.eyes, "oval"),
      brow: pick(BROWS, config?.brow, "none"),
      mouth: pick(MOUTHS, config?.mouth, "none"),
      pose: pick(POSES, config?.pose, "normal"),
      skin: pick(SKINS, config?.skin, "smooth"),
      acc: ACCESSORIES.filter((name) => config?.acc?.includes(name))
    };
  }

  /** Custom blob from "blob:c=FFD60A;e=oval;b=none;m=smile;a=mustache.freckles", otherwise null. */
  function parse(avatar) {
    const text = String(avatar || "").trim();
    if (!/^blob:c=/i.test(text)) return null;
    const fields = {};
    for (const part of text.slice(5).split(";")) {
      const [key, value = ""] = part.split("=");
      fields[key.trim()] = value.trim();
    }
    return normalize({
      color: `#${fields.c || ""}`,
      eyes: fields.e,
      brow: fields.b,
      mouth: fields.m,
      pose: fields.p,
      skin: fields.s,
      acc: (fields.a || "").split(".").filter(Boolean)
    });
  }

  function encode(config) {
    const value = normalize(config);
    const pose = value.pose !== "normal" ? `;p=${value.pose}` : "";
    const skin = value.skin !== "smooth" ? `;s=${value.skin}` : "";
    return `blob:c=${value.color.slice(1)};e=${value.eyes};b=${value.brow};m=${value.mouth};a=${value.acc.join(".")}${pose}${skin}`;
  }

  /** Starting point for the editor: custom blobs as is, the old blob:1..8 pictures by their color. */
  function fromAvatar(avatar) {
    const custom = parse(avatar);
    if (custom) return custom;
    const legacy = /^blob:(\d)$/.exec(String(avatar || "").trim());
    const color = legacy ? LEGACY_COLORS[Number(legacy[1]) - 1] : null;
    return normalize({ color: color || COLORS[0] });
  }

  /** Eye markup in the given ink. A tag may carry its own fill (e.g. fill="none"); a second fill attribute makes the SVG invalid. */
  function paintEye(raw, ink) {
    return String(raw || "")
      .replace(/<(\w+)([^>]*?) class="blinker e"([^>]*?)(\/?)>/g, (tag, name, before, after, end) =>
        /\sfill=/.test(before + after) ? tag : `<${name}${before} class="blinker e" fill="${ink}"${after}${end}>`)
      .replace(/stroke="#000"/g, `stroke="${ink}"`);
  }

  function eyesMarkup(eyes, ink = "#000") {
    const paint = (raw) => paintEye(raw, ink);
    const left = eyes === "wink" ? EYE.oval : EYE[eyes];
    const right = eyes === "wink" ? EYE.happy : EYE[eyes];
    const leftTransform = MIRROR_EYES.has(eyes) ? "translate(-15 0) scale(-1 1)" : "translate(-15 0)";
    return `<g class="eye" transform="${leftTransform}">${paint(left)}</g><g class="eye" transform="translate(15 0)">${paint(right)}</g>`;
  }

  function browsMarkup(brow, ink = "#000") {
    const d = BROW[brow];
    if (!d) return "";
    return `<g stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round"><path transform="translate(-15 -13)" d="${d}"/><path transform="translate(15 -13) scale(-1 1)" d="${d}"/></g>`;
  }

  function mouthMarkup(mouth, ink) {
    const extra = MOUTH_EXTRA[mouth];
    if (extra) return extra.replace(/#000/g, ink).replace(/stroke="#000"/g, `stroke="${ink}"`);
    const d = MOUTH[mouth];
    return d ? `<path d="${d}" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : "";
  }

  function faceMarkup(value) {
    const ink = isThemeYin(value.color) && uiIsLight() ? "#FFFFFF" : "#000000";
    const blush = value.acc.includes("blush") ? BLUSH : "";
    const freckles = value.acc.includes("freckles") ? `<g fill="#e8907a" opacity=".6">${FRECKLES}</g>` : "";
    const glasses = value.acc.includes("glasses") ? GLASSES.replace(/#000/g, ink) : "";
    const mouth = mouthMarkup(value.mouth, ink);
    const mustache = value.acc.includes("mustache")
      ? `<path fill="${ink === "#FFFFFF" ? "#F4F4F4" : "#1d1d1f"}" d="${MUSTACHE}"/>`
      : "";
    const bowtie = value.acc.includes("bowtie") ? BOWTIE : "";
    const head = HEAD_ACC.find((id) => value.acc.includes(id));
    // Head-worn items sit on the top of the body like in the live engine: apex y=10, +1.5 contact, +9 item origin, face at y=73.
    const headPart = head ? `<g transform="translate(0 -52.5)">${HEAD[head]}</g>` : "";
    return blush + browsMarkup(value.brow, ink) + eyesMarkup(value.eyes, ink) + glasses + freckles + mouth + mustache + bowtie + headPart;
  }

  /**
   * Full blob picture. `id` keeps gradient ids unique when several blobs are inline in one page.
   * `square` frames the blob like the old 256×256 pictures, for avatars.
   */
  function svg(config, { id = "blob", square = false, baked = false } = {}) {
    const value = normalize(config);
    const viewBox = square ? "0 -25 200 200" : "0 0 200 170";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">`
      + `<defs><linearGradient id="${id}-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity="0"/><stop offset=".55" stop-opacity="0"/><stop offset=".78" stop-opacity=".06"/><stop offset=".9" stop-opacity=".14"/><stop offset="1" stop-opacity=".27"/></linearGradient>`
      + `<clipPath id="${id}-cp"><path d="${SHAPE}"/></clipPath></defs>`
      + figure(value, id, { baked })
      + `</svg>`;
  }

  function defsOf(id) {
    return `<linearGradient id="${id}-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity="0"/><stop offset=".55" stop-opacity="0"/><stop offset=".78" stop-opacity=".06"/><stop offset=".9" stop-opacity=".14"/><stop offset="1" stop-opacity=".27"/></linearGradient>`
      + `<clipPath id="${id}-cp"><path d="${SHAPE}"/></clipPath>`;
  }

  function isThemeYin(color) {
    const hex = String(color || "").toUpperCase();
    return hex === "#FFFFFF" || hex === "#F2F2F2" || hex === "#F4F4F2" || hex === "#FAFAFA";
  }

  /** Resolved fill for yin blobs. CSS vars do not work inside data: URL `<img>` SVGs. */
  function uiIsLight() {
    return document.documentElement?.dataset?.theme === "light";
  }

  function yinHex() {
    // Light UI: gray body so the blob reads on white. Dark UI: real white.
    return uiIsLight() ? "#3A3A3E" : "#FFFFFF";
  }

  function bodyFill(color, { baked = false } = {}) {
    if (!isThemeYin(color)) return color;
    if (!uiIsLight()) return "#FFFFFF";
    return baked ? yinHex() : "var(--blob-yin)";
  }

  function figure(config, id, { baked = false } = {}) {
    const value = normalize(config);
    const yin = isThemeYin(value.color);
    return `<g class="body b bd"><path class="blob-shape${yin ? " yin" : ""}" d="${SHAPE}" fill="${bodyFill(value.color, { baked })}"/>`
      + `<rect x="0" y="10" width="200" height="129" fill="url(#${id}-sh)" clip-path="url(#${id}-cp)"/>`
      + `<g transform="translate(100 73)"><g class="look">${faceMarkup(value)}</g></g></g>`;
  }

  let liveSeq = 0;
  let liveFrame = 0;

  // Overlapping pile: last blob in front, left ones flipped. Past four, three stay and the back-right is "+N".
  const GROUP_CLUSTER = {
    backLeft: { x: 27, y: 34, s: 0.27, flip: true },
    backRight: { x: 73, y: 32, s: 0.28, flip: false },
    frontLeft: { x: 33, y: 70, s: 0.32, flip: true },
    frontRight: { x: 68, y: 72, s: 0.35, flip: false }
  };
  const GROUP_LAYOUT = {
    2: [{ x: 34, y: 46, s: 0.34, flip: true }, { x: 66, y: 56, s: 0.4, flip: false }],
    3: [{ x: 28, y: 40, s: 0.3, flip: true }, { x: 72, y: 40, s: 0.3, flip: false }, { x: 50, y: 66, s: 0.4, flip: false }],
    4: [GROUP_CLUSTER.backLeft, GROUP_CLUSTER.backRight, GROUP_CLUSTER.frontLeft, GROUP_CLUSTER.frontRight]
  };

  function placed(inner, place) {
    const scaleX = place.flip ? -place.s : place.s;
    return `<g transform="translate(${place.x} ${place.y}) scale(${scaleX} ${place.s}) translate(-100 -74)">${inner}</g>`;
  }

  function groupSvg(configs) {
    const all = (configs || []).filter(Boolean);
    const more = all.length > 4;
    const list = more ? all.slice(0, 3) : all.slice(0, 4);
    const layout = more
      ? [GROUP_CLUSTER.backLeft, GROUP_CLUSTER.frontLeft, GROUP_CLUSTER.frontRight]
      : (GROUP_LAYOUT[Math.max(2, list.length)] || GROUP_LAYOUT[3]);
    let defs = "";
    let bodies = "";
    if (more) {
      liveSeq += 1;
      const maskId = `blob-more-${liveSeq}`;
      const cuts = [GROUP_CLUSTER.backLeft, GROUP_CLUSTER.frontLeft, GROUP_CLUSTER.frontRight]
        .map((place) => placed(`<path d="${SHAPE}" fill="#000" stroke="#000" stroke-width="16" stroke-linejoin="round"/>`, place))
        .join("");
      const delay = (Math.random() * -6).toFixed(2);
      const extra = all.length - 3;
      const place = GROUP_CLUSTER.backRight;
      bodies += `<mask id="${maskId}" maskUnits="userSpaceOnUse"><rect x="-8" y="-8" width="116" height="116" fill="#fff"/>${cuts}</mask>`
        + `<g mask="url(#${maskId})">${placed(`<g class="body b bd" style="animation-delay:${delay}s"><path d="${SHAPE}" fill="none" stroke="var(--muted)" stroke-width="1.35" stroke-dasharray="3.2 2.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g>`, place)}</g>`
        + `<g class="body b bd" style="animation-delay:${delay}s"><text x="${place.x}" y="${place.y + 1.2}" text-anchor="middle" dominant-baseline="central" fill="var(--muted)" font-family="Segoe UI, system-ui, sans-serif" font-size="${extra >= 10 ? 14 : 17}" font-weight="600" letter-spacing="-0.04em">+${extra}</text></g>`;
    }
    list.forEach((config, index) => {
      liveSeq += 1;
      const id = `blob-g-${liveSeq}`;
      const delay = (Math.random() * -6).toFixed(2);
      defs += defsOf(id);
      const figureHtml = figure(config, id).replace('class="body b bd"', `class="body b bd" style="animation-delay:${delay}s"`);
      bodies += placed(figureHtml, layout[index]);
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" overflow="visible"><defs>${defs}</defs>${bodies}</svg>`;
  }

  const urlCache = new Map();
  const iconCache = new Map();
  const ICON_PX = 256;

  /** Cached portrait that uses the live blob's rest pose, shading and face. List and chat icons share one image per look. */
  function iconUrl(config) {
    const value = normalize(config);
    const key = `${encode(value)}|${uiIsLight() ? "L" : "D"}`;
    if (iconCache.has(key)) return iconCache.get(key);
    if (!engineReady() || typeof BlobEngine.restLayout !== "function" || typeof BlobEngine.bodyUrl !== "function") {
      return dataUrl(value);
    }
    const lay = BlobEngine.restLayout(ICON_PX);
    const body = BlobEngine.bodyUrl(engineColor(value), ICON_PX, value.skin);
    const head = HEAD_ACC.find((id) => value.acc.includes(id));
    const headSvg = head
      ? `<g transform="translate(${lay.headX.toFixed(2)} ${lay.headY.toFixed(2)}) scale(${lay.S.toFixed(4)})">${HEAD[head]}</g>`
      : "";
    const face = `<g transform="translate(${lay.faceX.toFixed(2)} ${lay.faceY.toFixed(2)}) scale(${lay.K.toFixed(4)})">${faceMarkup(value)}</g>`;
    const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ICON_PX} ${ICON_PX}">`
      + `<image href="${body}" width="${ICON_PX}" height="${ICON_PX}"/>${face}${headSvg}</svg>`;
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture)}`;
    iconCache.set(key, url);
    return url;
  }

  function iconGroupUrl(configs) {
    const all = (configs || []).filter(Boolean).map((config) => normalize(config));
    const key = `${all.map((config) => encode(config)).join("~")}|${uiIsLight() ? "L" : "D"}|${all.length}`;
    if (iconCache.has(key)) return iconCache.get(key);
    if (!engineReady() || typeof BlobEngine.restLayout !== "function") {
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(groupSvg(all))}`;
    }
    const more = all.length > 4;
    const list = more ? all.slice(0, 3) : all.slice(0, 4);
    const layout = more
      ? [GROUP_CLUSTER.backLeft, GROUP_CLUSTER.frontLeft, GROUP_CLUSTER.frontRight]
      : (GROUP_LAYOUT[Math.max(2, list.length)] || GROUP_LAYOUT[3]);
    const lay = BlobEngine.restLayout(ICON_PX);
    const scale = 240 / ICON_PX;
    const parts = list.map((config, index) => {
      const place = layout[index];
      const sx = (place.flip ? -1 : 1) * place.s * scale;
      const sy = place.s * scale;
      const body = BlobEngine.bodyUrl(engineColor(config), ICON_PX, config.skin);
      const head = HEAD_ACC.find((id) => config.acc.includes(id));
      const headSvg = head
        ? `<g transform="translate(${lay.headX.toFixed(2)} ${lay.headY.toFixed(2)}) scale(${lay.S.toFixed(4)})">${HEAD[head]}</g>`
        : "";
      return `<g transform="translate(${place.x} ${place.y}) scale(${sx} ${sy})"><g transform="translate(${(-lay.shapeX).toFixed(2)} ${(-lay.shapeY).toFixed(2)})">`
        + `<image href="${body}" width="${ICON_PX}" height="${ICON_PX}"/>`
        + `<g transform="translate(${lay.faceX.toFixed(2)} ${lay.faceY.toFixed(2)}) scale(${lay.K.toFixed(4)})">${faceMarkup(config)}</g>`
        + `${headSvg}</g></g>`;
    }).join("");
    let extra = "";
    if (more) {
      const count = all.length - 3;
      const place = GROUP_CLUSTER.backRight;
      const ink = uiIsLight() ? "#6e6e73" : "#9a9aa0";
      extra = `<text x="${place.x}" y="${place.y}" text-anchor="middle" dominant-baseline="central" fill="${ink}" font-family="Segoe UI, system-ui, sans-serif" font-size="${count >= 10 ? 14 : 17}" font-weight="600">+${count}</text>`;
    }
    const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${parts}${extra}</svg>`;
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture)}`;
    iconCache.set(key, url);
    return url;
  }

  function dataUrl(config) {
    const key = `${encode(config)}|${uiIsLight() ? "L" : "D"}`;
    if (!urlCache.has(key)) {
      urlCache.set(key, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg(config, { square: true, baked: true }))}`);
    }
    return urlCache.get(key);
  }

  function onThemeChange() {
    urlCache.clear();
    iconCache.clear();
    document.querySelectorAll(".blob-engine").forEach((node) => {
      const bag = liveBag.get(node);
      if (!bag) return;
      if (bag.config) {
        bag.instance?.setColor(engineColor(bag.config));
        const face = node.querySelector(".face");
        const head = node.querySelector(".head");
        if (face) paintLiveFace(bag.config, face, head);
      }
    });
  }

  // ----- Live blobs (BlobEngine v3) -----

  const MOODS = ["think", "search", "read", "files", "write", "code", "dl", "send", "listen", "speak", "done", "err", "ask", "idle"];
  const liveBag = new WeakMap();
  const engineReady = () => typeof BlobEngine !== "undefined" && BlobEngine.Blob;

  function hornsDark(hex) {
    const c = String(hex || "").replace("#", "");
    if (c.length !== 6) return false;
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    return r > 150 && r - g > 70 && r - b > 50;
  }

  function engineColor(config) {
    const value = normalize(config);
    if (isThemeYin(value.color)) return uiIsLight() ? yinHex() : "#FFFFFF";
    return value.color;
  }

  function paintLiveFace(config, faceRoot, headRoot) {
    const value = normalize(config);
    const ink = isThemeYin(value.color) && uiIsLight() ? "#FFFFFF" : "#000000";
    const paint = (raw) => paintEye(raw, ink);
    const left = value.eyes === "wink" ? EYE.oval : EYE[value.eyes];
    const right = value.eyes === "wink" ? EYE.happy : EYE[value.eyes];
    const brows = faceRoot.querySelector("#brows");
    const eyeL = faceRoot.querySelector("#eyeL");
    const eyeR = faceRoot.querySelector("#eyeR");
    const mouth = faceRoot.querySelector("#mouth");
    const mouthX = faceRoot.querySelector("#mouthX");
    if (brows) {
      const d = BROW[value.brow];
      brows.innerHTML = d
        ? `<path transform="translate(-15 -13)" d="${d}"/><path transform="translate(15 -13) scale(-1 1)" d="${d}"/>`
        : "";
      brows.setAttribute("stroke", ink);
    }
    if (eyeL) {
      eyeL.setAttribute("transform", MIRROR_EYES.has(value.eyes) ? "translate(-15 0) scale(-1 1)" : "translate(-15 0)");
      eyeL.innerHTML = paint(left);
    }
    if (eyeR) {
      eyeR.setAttribute("transform", "translate(15 0)");
      eyeR.innerHTML = paint(right);
    }
    if (mouth && mouthX) {
      const extra = MOUTH_EXTRA[value.mouth];
      mouthX.innerHTML = extra ? extra.replace(/#000/g, ink) : "";
      mouth.setAttribute("d", extra ? "" : (MOUTH[value.mouth] || ""));
      mouth.setAttribute("stroke", ink);
    }
    for (const id of FACE_ACC) {
      const node = faceRoot.querySelector(`#${id}`);
      if (node) node.classList.toggle("on", value.acc.includes(id));
    }
    if (headRoot) {
      let headOn = false;
      for (const id of HEAD_ACC) {
        const node = headRoot.querySelector(`#${id}`);
        const on = value.acc.includes(id);
        if (node) node.classList.toggle("on", on);
        if (on) headOn = id;
      }
      return headOn;
    }
    return false;
  }

  function liveFaceNodes() {
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, cls, vb) => {
      const el = document.createElementNS(NS, tag);
      if (cls) el.setAttribute("class", cls);
      if (vb) el.setAttribute("viewBox", vb);
      return el;
    };
    const head = mk("svg", "head", "-70 -50 140 105");
    head.innerHTML = HEAD_ACC.map((k) => `<g id="${k}" class="acc">${HEAD[k]}</g>`).join("");
    const face = mk("svg", "face", "-50 -40 100 80");
    face.innerHTML = `<g id="face"><g id="look">
      <g id="blush" class="acc">${BLUSH}</g>
      <g id="brows" stroke="#000" stroke-width="2.6" fill="none" stroke-linecap="round"></g>
      <g class="eye" id="eyeL" transform="translate(-15 0)"></g>
      <g class="eye" id="eyeR" transform="translate(15 0)"></g>
      <g id="glasses" class="acc">${GLASSES}</g>
      <g id="freckles" class="acc" fill="#e8907a" opacity=".6">${FRECKLES}</g>
      <path id="mouth" d="" stroke="#000" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <g id="mouthX"></g>
      <path id="mustache" class="acc" fill="#1d1d1f" d="${MUSTACHE}"/>
      <g id="bowtie" class="acc">${BOWTIE}</g>
    </g></g>`;
    return { face, head };
  }

  function destroyLive(el) {
    const bag = liveBag.get(el);
    if (!bag) return;
    (bag.instances || (bag.instance ? [bag.instance] : [])).forEach((b) => b.destroy?.());
    liveBag.delete(el);
  }

  function unmount(el) {
    if (!el) return;
    destroyLive(el);
    el.replaceChildren();
    el.classList.remove("blob-live", "blob-engine", "blob-group", "blob-follow");
    delete el.dataset.gaze;
  }

  function spawnEngine(stage, config, { mode = "pc", lowPower = false, follow = true, interactive = true } = {}) {
    const { face, head } = liveFaceNodes();
    face.style.visibility = "hidden";
    head.style.visibility = "hidden";
    const wrap = document.createElement("div");
    wrap.className = "bl-wrap";
    const canvas = document.createElement("canvas");
    wrap.append(canvas, head, face);
    stage.append(wrap);
    const value = normalize(config);
    const headPick = paintLiveFace(value, face, head);
    const blob = new BlobEngine.Blob({
      stage, wrap, canvas, face, head,
      color: engineColor(value),
      mode,
      lowPower,
      interactive,
      bubbleSide: mode === "phone" ? "top" : undefined
    });
    blob.setPose(value.pose || "normal");
    blob.setSkin?.(value.skin);
    if (value.acc.includes("horns") && BlobEngine.hornSprite) blob.setHorns(BlobEngine.hornSprite(hornsDark(engineColor(value))));
    if (headPick) blob.setHead(true);
    if (!follow) blob.state = null;
    blob.settle?.();
    return blob;
  }

  function mount(el, config, { key = "", follow = false, mode = "pc", lowPower } = {}) {
    if (!el || !config) return;
    destroyLive(el);
    el.replaceChildren();
    el.classList.add("blob-live", "blob-engine");
    el.classList.toggle("blob-follow", follow);
    el.dataset.gaze = key || `blob-${++liveSeq}`;
    if (!engineReady()) {
      el.innerHTML = svg(config, { id: `blob-live-${liveSeq}`, square: true });
      animate(el);
      return;
    }
    const stage = document.createElement("div");
    stage.className = "bl-stage";
    el.append(stage);
    const tiny = el.closest("#chat-list, .item, .act-island, .blob-status");
    const instance = spawnEngine(stage, config, {
      mode,
      follow,
      lowPower: lowPower ?? !!tiny,
      interactive: el.tagName !== "BUTTON" && !el.closest("button")
    });
    const norm = normalize(config);
    liveBag.set(el, { instance, config: norm });
    instance.setColor(engineColor(norm));
  }

  function mountGroup(el, configs, { key = "", follow = false } = {}) {
    if (!el) return;
    destroyLive(el);
    el.replaceChildren();
    el.classList.add("blob-live", "blob-group", "blob-engine");
    el.dataset.gaze = key || `blob-${++liveSeq}`;
    if (!engineReady()) {
      el.innerHTML = groupSvg(configs);
      animate(el);
      return;
    }
    const all = (configs || []).filter(Boolean);
    const more = all.length > 4;
    const list = more ? all.slice(0, 3) : all.slice(0, 4);
    const layout = more
      ? [GROUP_CLUSTER.backLeft, GROUP_CLUSTER.frontLeft, GROUP_CLUSTER.frontRight]
      : (GROUP_LAYOUT[Math.max(2, list.length)] || GROUP_LAYOUT[3]);
    const host = document.createElement("div");
    host.className = "bl-group-host";
    el.append(host);
    const instances = [];
    list.forEach((config, index) => {
      const place = layout[index];
      const stage = document.createElement("div");
      stage.className = "bl-stage bl-group-item";
      stage.style.left = `${place.x}%`;
      stage.style.top = `${place.y}%`;
      stage.style.width = `${place.s * 240}%`;
      stage.style.height = `${place.s * 240}%`;
      if (place.flip) stage.classList.add("flip");
      host.append(stage);
      instances.push(spawnEngine(stage, config, { mode: "pc", lowPower: true, follow: false }));
    });
    if (more) {
      const extra = document.createElement("div");
      extra.className = "bl-more";
      extra.innerHTML = moreSvg(all.length - 3);
      host.append(extra);
    }
    liveBag.set(el, { instances, primary: instances[instances.length - 1] });
  }

  function moodState(mood) {
    if (!mood || mood === "idle") return null;
    return MOODS.includes(mood) ? mood : null;
  }

  function setMood(el, mood) {
    if (!el) return;
    const next = MOODS.includes(mood) ? mood : "";
    for (const name of MOODS) el.classList.toggle(name, name === next);
    const bag = liveBag.get(el);
    const state = moodState(next);
    if (bag?.instances) {
      const target = bag.primary || bag.instances[bag.instances.length - 1];
      target?.setState(state);
      return;
    }
    if (bag?.instance) {
      bag.instance.setState(state);
      return;
    }
  }

  function animate(el) {
    if (!el) return;
    el.classList.add("blob-live");
  }

  function refreshLiveTheme(el) {
    const bag = liveBag.get(el);
    if (!bag?.config) return;
    const color = engineColor(bag.config);
    bag.instance?.setColor(color);
    const face = el.querySelector(".face");
    const head = el.querySelector(".head");
    if (face) paintLiveFace(bag.config, face, head || null);
  }

  // ----- Editor -----

  const PAIR = (left, right) => `<g transform="translate(-10 0)">${left}</g><g transform="translate(10 0)">${right}</g>`;
  const GHOST = `<g opacity=".35">${PAIR(EYE.oval, EYE.oval)}</g>`;
  const PREVIEW = {
    eyes: (v) => {
      if (v === "wink") return PAIR(EYE.oval, EYE.happy);
      const mark = EYE[v];
      if (MIRROR_EYES.has(v)) return `<g transform="translate(-10 0) scale(-1 1)">${mark}</g><g transform="translate(10 0)">${mark}</g>`;
      return PAIR(mark, mark);
    },
    brow: (v) => {
      const d = BROW[v];
      const brows = d
        ? `<g stroke="#000" stroke-width="2.6" fill="none" stroke-linecap="round"><path transform="translate(-10 -12)" d="${d}"/><path transform="translate(10 -12) scale(-1 1)" d="${d}"/></g>`
        : "";
      return `<g transform="translate(0 4)">${GHOST}${brows}</g>`;
    },
    mouth: (v) => `<g transform="translate(0 -6)">${GHOST}${MOUTH_EXTRA[v] || `<path d="${MOUTH[v]}" stroke="#000" stroke-width="3" fill="none" stroke-linecap="round"/>`}</g>`,
    mustache: () => `<g transform="translate(0 -6)">${GHOST}<path transform="translate(0 4) scale(.6)" fill="#1d1d1f" d="${MUSTACHE}"/></g>`,
    freckles: () => `<g transform="translate(0 -4)">${GHOST}<g transform="scale(.72)" fill="#e8907a" opacity=".9">${FRECKLES}</g></g>`,
    glasses: () => `<g transform="translate(0 -6)">${GHOST}<g transform="scale(.667)">${GLASSES}</g></g>`,
    bow: () => `<g transform="translate(0 6)"><path d="M-20 12Q-20-2 0-2Q20-2 20 12Z" fill="#000" opacity=".13"/><g transform="scale(.4)">${HEAD.bow}</g></g>`,
    crown: () => `<g transform="translate(0 6)"><path d="M-20 12Q-20-2 0-2Q20-2 20 12Z" fill="#000" opacity=".13"/><g transform="scale(.4)">${HEAD.crown}</g></g>`,
    sprout: () => `<g transform="translate(0 6)"><path d="M-20 12Q-20-2 0-2Q20-2 20 12Z" fill="#000" opacity=".13"/><g transform="scale(.4)">${HEAD.sprout}</g></g>`,
    halo: () => `<g transform="translate(0 6)"><path d="M-20 12Q-20-2 0-2Q20-2 20 12Z" fill="#000" opacity=".13"/><g transform="translate(0 -2) scale(.4)">${HEAD.halo}</g></g>`,
    blush: () => `<g transform="translate(0 -5)">${GHOST}<g transform="scale(.66)">${BLUSH}</g></g>`,
    bowtie: () => `<g transform="translate(0 -9)">${GHOST}<g transform="scale(.62)">${BOWTIE}</g></g>`,
    horns: () => `<g transform="translate(0 8)"><path d="M-20 12Q-20-2 0-2Q20-2 20 12Z" fill="#000" opacity=".13"/><g transform="translate(0 -1) scale(.31)"><path d="M-8 10C-10-2-6-12 0-14C6-12 10-2 8 10" fill="#ED231D"/><path d="M8 10C10-2 6-12 0-14C-6-12-10-2-8 10" fill="#ED231D"/></g></g>`
  };
  const chipSvg = (inner) => `<svg viewBox="-23 -17 46 34"><rect class="be-chip-face" x="-23" y="-17" width="46" height="34" rx="10" fill="var(--be-chip-face, #f3f3f3)"/>${inner.replace(/ class="blinker"/g, "")}</svg>`;
  const GROUPS = { eyes: EYES, brow: BROWS, mouth: MOUTHS };

  let editor = null;

  function buildEditor() {
    const dialog = document.getElementById("blob-dialog");
    const stage = document.getElementById("blob-stage");
    const swatches = document.getElementById("blob-swatches");
    const saveBtn = document.getElementById("blob-save");
    const state = { value: normalize({}), initial: "", onChange: null, tx: 0, ty: 0, cx: 0, cy: 0, frame: 0 };

    for (const color of COLORS) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.color = color;
      if (isThemeYin(color)) {
        button.classList.add("yin");
        button.title = "Белый";
        button.style.background = "";
      } else {
        button.style.background = color;
        button.title = color;
      }
      button.addEventListener("click", () => update({ color }));
      swatches.append(button);
    }

    for (const [group, options] of Object.entries(GROUPS)) {
      const box = dialog.querySelector(`.be-chips[data-g="${group}"]`);
      for (const option of options) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.v = option;
        button.innerHTML = chipSvg(PREVIEW[group](option));
        button.addEventListener("click", () => update({ [group]: option }));
        box.append(button);
      }
    }

    const skinBox = dialog.querySelector("#blob-skins");
    if (skinBox) {
      for (const name of SKINS) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.v = name;
        button.className = "be-skin";
        button.textContent = SKIN_LABEL[name];
        button.addEventListener("click", () => update({ skin: name }));
        skinBox.append(button);
      }
    }

    const accBox = dialog.querySelector(".be-chips[data-g='acc']");
    for (const name of ACCESSORIES) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.v = name;
      button.innerHTML = chipSvg(PREVIEW[name]());
      button.addEventListener("click", () => {
        let acc = [...state.value.acc];
        const on = acc.includes(name);
        if (on) acc = acc.filter((item) => item !== name);
        else {
          if (EXCLUSIVE_ACC.includes(name)) acc = acc.filter((item) => !EXCLUSIVE_ACC.includes(item));
          acc.push(name);
        }
        update({ acc });
      });
      accBox.append(button);
    }

    function dirty() {
      return encode(state.value) !== state.initial;
    }

    function paint() {
      let bag = liveBag.get(stage);
      if (!bag?.instance || !stage.querySelector(".face")) {
        mount(stage, state.value, { key: "blob-editor", follow: true, mode: "pc", lowPower: false });
        bag = liveBag.get(stage);
      }
      if (bag?.instance) {
        bag.config = state.value;
        bag.instance.setColor(engineColor(state.value));
        bag.instance.setSkin?.(state.value.skin);
        bag.instance.setHorns?.(state.value.acc.includes("horns") && BlobEngine.hornSprite ? BlobEngine.hornSprite(hornsDark(engineColor(state.value))) : null);
        const face = stage.querySelector(".face");
        const head = stage.querySelector(".head");
        const headPick = face ? paintLiveFace(state.value, face, head) : false;
        bag.instance.setPose(state.value.pose || "normal");
        bag.instance.setHead(!!headPick);
      }
      for (const button of swatches.querySelectorAll("button")) {
        button.classList.toggle("on", button.dataset.color === state.value.color);
      }
      for (const group of Object.keys(GROUPS)) {
        for (const button of dialog.querySelectorAll(`.be-chips[data-g="${group}"] button`)) {
          button.classList.toggle("on", button.dataset.v === state.value[group]);
        }
      }
      for (const button of accBox.querySelectorAll("button")) {
        button.classList.toggle("on", state.value.acc.includes(button.dataset.v));
      }
      if (skinBox) {
        for (const button of skinBox.querySelectorAll("button")) {
          button.classList.toggle("on", button.dataset.v === state.value.skin);
        }
      }
      if (saveBtn) saveBtn.disabled = !dirty();
    }

    function update(patch) {
      state.value = normalize({ ...state.value, ...patch });
      paint();
    }

    function commit() {
      if (!dirty()) {
        dialog.close();
        return;
      }
      const next = encode(state.value);
      const cb = state.onChange;
      state.onChange = null;
      cb?.(next);
      dialog.close();
    }

    document.getElementById("blob-close").addEventListener("click", () => dialog.close());
    document.getElementById("blob-cancel")?.addEventListener("click", () => dialog.close());
    saveBtn?.addEventListener("click", () => commit());
    // Window drag/resize through the backdrop cancels its mousedown; only a plain backdrop click closes.
    const onBackdrop = (event) => {
      if (event.target !== dialog) return false;
      const box = dialog.getBoundingClientRect();
      return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    };
    let backdropPress = false;
    dialog.addEventListener("mousedown", (event) => {
      backdropPress = onBackdrop(event) && !event.defaultPrevented;
    });
    dialog.addEventListener("click", (event) => {
      if (backdropPress && onBackdrop(event)) dialog.close();
      backdropPress = false;
    });
    dialog.addEventListener("close", () => {
      destroyLive(stage);
      const onClose = state.onClose;
      state.onChange = null;
      state.onClose = null;
      onClose?.();
    });

    return {
      open(avatar, onChange, onClose) {
        state.value = fromAvatar(avatar);
        state.initial = encode(state.value);
        state.onChange = onChange;
        state.onClose = onClose;
        if (!dialog.open) dialog.showModal();
        paint();
      }
    };
  }

  /** Opens the appearance editor; onChange runs only after Сохранить. */
  function openEditor(avatar, onChange, onClose) {
    editor ??= buildEditor();
    editor.open(avatar, onChange, onClose);
  }

  function chipPreview(kind, value) {
    if (kind === "eyes") return chipSvg(PREVIEW.eyes(value));
    if (kind === "brow") return chipSvg(PREVIEW.brow(value));
    if (kind === "mouth") return chipSvg(PREVIEW.mouth(value));
    if (PREVIEW[kind]) return chipSvg(PREVIEW[kind](value));
    if (kind === "mustache" || kind === "freckles" || kind === "glasses" || HEAD_ACC.includes(kind)) return chipSvg(PREVIEW[kind]?.() || "");
    return "";
  }

  let ghostSeq = 0;
  const ghostStroke = `fill="none" stroke="#8a8a90" stroke-width="1.3" stroke-dasharray="3 2.4" stroke-linecap="round" vector-effect="non-scaling-stroke"`;
  const ghostEyes = `<g transform="translate(100 73)" fill="#8a8a90" opacity=".45"><ellipse cx="-15" rx="5.5" ry="9"/><ellipse cx="15" rx="5.5" ry="9"/></g>`;

  function newBlobSvg() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 212 182" class="ghost-blob" aria-hidden="true"><path d="${SHAPE}" ${ghostStroke}/>${ghostEyes}</svg>`;
  }

  /** One dashed blob with "+N" for the people who do not fit as faces. */
  function moreSvg(count) {
    const extra = Math.max(1, Number(count) || 1);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 170" aria-hidden="true"><g class="body b bd"><path d="${SHAPE}" fill="none" stroke="var(--muted)" stroke-width="4" stroke-dasharray="9 7" stroke-linecap="round"/><text x="100" y="78" text-anchor="middle" dominant-baseline="central" fill="var(--muted)" font-family="Segoe UI, system-ui, sans-serif" font-size="${extra >= 10 ? 34 : 42}" font-weight="600" letter-spacing="-0.04em">+${extra}</text></g></svg>`;
  }

  function newGroupSvg() {
    const id = `ngm${++ghostSeq}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 2 176 133" class="ghost-blob" aria-hidden="true"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="200" height="150"><rect x="-10" y="-10" width="200" height="150" fill="#fff"/><path d="${SHAPE}" transform="translate(14.5 26.5) scale(.75)" fill="#000" stroke="#000" stroke-width="30" stroke-linejoin="round"/></mask></defs><g mask="url(#${id})"><path d="${SHAPE}" transform="translate(2 0) scale(.5)" ${ghostStroke}/><path d="${SHAPE}" transform="translate(76 0) scale(.5)" ${ghostStroke}/></g><path d="${SHAPE}" transform="translate(14.5 26.5) scale(.75)" ${ghostStroke}/><g transform="translate(14.5 26.5) scale(.75)">${ghostEyes}</g></svg>`;
  }

  return {
    parse, encode, fromAvatar, normalize, svg, groupSvg, dataUrl, iconUrl, iconGroupUrl, mount, mountGroup, unmount, animate, setMood, openEditor,
    newBlobSvg, newGroupSvg, moreSvg, onThemeChange, yinHex, uiIsLight,
    COLORS, EYES, BROWS, MOUTHS, ACCESSORIES, POSES, HEAD_ACC, chipPreview, isThemeYin,
    phoneStateKey: (key) => ({ think: "think", search: "web", eye: "screen", write: "write", click: "act", download: "dl", done: "done", error: "err", listen: "listen", speak: "speak" })[key] || "think"
  };
})();
