
"use strict";

/* ==================================================
   WICHU WISH WATCH — WISHGAME VERSION 10
   CATCH THE WISH + WISH BEAT

   CTW: 20 STARS / 3 HEARTS / REWARD 50
   WB: EASY 40 / NORMAL 50 / HARD 60
   CLEAR: 70%
================================================== */

/* ==================================================
   COMMON PAUSE MENU
================================================== */

function createMiniPause(root, onContinue, onExit) {
  const overlay = document.createElement("div");
  overlay.className = "wichu-mini-pause";

  Object.assign(overlay.style, {
    position: "absolute",
    inset: "0",
    zIndex: "999",
    background: "rgba(255,255,255,0.88)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "16px",
    fontFamily: '"WichuPixel","WichuKorean",monospace'
  });

  const title = document.createElement("div");
  title.textContent = "PAUSE";

  Object.assign(title.style, {
    fontSize: "clamp(26px,9cqw,40px)",
    fontWeight: "bold",
    color: "#211815",
    marginBottom: "12px"
  });

  overlay.appendChild(title);

  const actions = [
    { label: "CONTINUE", action: onContinue },
    { label: "EXIT", action: onExit }
  ];

  const buttons = actions.map(item => {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = item.label;

    Object.assign(button.style, {
      width: "68%",
      minHeight: "46px",
      padding: "10px 16px",
      border: "3px solid #211815",
      borderRadius: "999px",
      background: "#FFFFFF",
      color: "#211815",
      fontFamily: "inherit",
      fontSize: "clamp(13px,5cqw,20px)",
      fontWeight: "bold",
      cursor: "pointer"
    });

    button.addEventListener("click", item.action);
    overlay.appendChild(button);

    return button;
  });

  root.appendChild(overlay);

  let selected = 0;

  function update() {
    buttons.forEach((button, index) => {
      button.style.background =
        index === selected ? "#F9D8E7" : "#FFFFFF";
    });
  }

  update();

  return {
    close() {
      overlay.remove();
    },

    move(delta) {
      selected =
        (selected + delta + buttons.length) %
        buttons.length;

      update();
    },

    confirm() {
      buttons[selected].click();
    }
  };
}

/* ==================================================
   PART 1 — CATCH THE WISH
================================================== */

(() => {
  const ROOT = "assets/images/minigame/catch-the-wish/";

  const FILES = {
    start: "ctw-start.png",
    bg: "ctw-play-bg.png",
    player: "ctw-wichu.png",
    star: "ctw-star.png",
    poop: "ctw-poop.png",
    win: "ctw-success.png",
    lose: "ctw-fail.png",
    score: "ctw-score-star.png",
    heart: "ctw-heart.png"
  };

  const GOAL = 20;
  const LIFE = 3;
  const LANES = 5;

  const SPAWN_EVERY = 670;
  const FALL_TIME = 2500;
  const POOP_CHANCE = 0.15;

  const screen = document.getElementById("screenArea");
  const hud = document.getElementById("gameHud");
  const menu = document.getElementById("menuPanel");

  const A = document.getElementById("buttonA");
  const B = document.getElementById("buttonB");
  const C = document.getElementById("buttonC");

  if (![screen, hud, menu, A, B, C].every(Boolean)) {
    console.error("CTW: HTML ELEMENT MISSING");
    return;
  }

  let current = null;
  let removeEvents = () => {};

  const path = key => ROOT + FILES[key];

  function el(tag, className, parent) {
    const node = document.createElement(tag);
    node.className = className || "";

    if (parent) parent.appendChild(node);

    return node;
  }

  function clearObserver(s) {
    if (s.observer) {
      s.observer.disconnect();
      s.observer = null;
    }
  }

  function cleanup() {
    removeEvents();
    removeEvents = () => {};

    if (!current) return;

    const s = current;

    cancelAnimationFrame(s.raf);
    clearObserver(s);

    if (s.poopFlashAnimation) {
      s.poopFlashAnimation.cancel();
      s.poopFlashAnimation = null;
    }

    if (s.pauseMenu) {
      s.pauseMenu.close();
      s.pauseMenu = null;
    }

    s.root.remove();
    current = null;
  }

  /* --------------------------------------
     START / RESULT IMAGE SCREEN
  -------------------------------------- */

  function artPage(s, key, zones) {
    clearObserver(s);
    s.root.replaceChildren();

    const stage = el("div", "ctw-art-stage", s.root);
    const frame = el("div", "ctw-art-frame", stage);
    const picture = el("img", "ctw-art-image", frame);

    picture.src = path(key);
    picture.draggable = false;

    function fit() {
      if (
        !picture.naturalWidth ||
        !picture.naturalHeight ||
        !stage.isConnected
      ) return;

      const scale = Math.min(
        stage.clientWidth / picture.naturalWidth,
        stage.clientHeight / picture.naturalHeight
      );

      frame.style.width =
        picture.naturalWidth * scale + "px";

      frame.style.height =
        picture.naturalHeight * scale + "px";
    }

    picture.addEventListener("load", fit);

    if (picture.complete) fit();

    if (typeof ResizeObserver !== "undefined") {
      s.observer = new ResizeObserver(fit);
      s.observer.observe(stage);
    }

    zones.forEach(zone => {
      const button = el("button", "ctw-hotspot", frame);

      button.type = "button";
      button.setAttribute("aria-label", zone.label);

      Object.assign(button.style, {
        left: zone.x + "%",
        top: zone.y + "%",
        width: zone.w + "%",
        height: zone.h + "%"
      });

      button.addEventListener("click", zone.action);
    });
  }

  function showStart(s) {
    if (current !== s) return;

    s.phase = "start";

    artPage(s, "start", [{
      label: "START",
      x: 21,
      y: 77,
      w: 58,
      h: 22,
      action: () => countdown(s)
    }]);
  }

  /* --------------------------------------
     MOVEMENT
  -------------------------------------- */

  function move(s, delta) {
    if (s.phase !== "play") return;

    s.lane = Math.max(
      0,
      Math.min(LANES - 1, s.lane + delta)
    );

    s.player.style.left =
      (s.lane + 0.5) / LANES * 100 + "%";
  }

  /* --------------------------------------
     PAUSE
  -------------------------------------- */

  function pause(s) {
    if (current !== s || s.phase !== "play") return;

    s.phase = "paused";
    s.pausedAt = performance.now();

    cancelAnimationFrame(s.raf);

    s.pauseMenu = createMiniPause(
      s.root,
      () => resume(s),
      exit
    );
  }

  function resume(s) {
    if (current !== s || s.phase !== "paused") return;

    const passed = performance.now() - s.pausedAt;

    s.items.forEach(item => {
      item.start += passed;
    });

    s.lastSpawn += passed;

    s.pauseMenu.close();
    s.pauseMenu = null;

    s.phase = "play";

    s.raf = requestAnimationFrame(
      time => gameFrame(s, time)
    );
  }

  /* --------------------------------------
     PHYSICAL BUTTON CONTROLS
  -------------------------------------- */

  function confirmResult(s) {
    const buttons = s.root.querySelectorAll(
      ".ctw-hotspot"
    );

    buttons[s.resultIndex]?.click();
  }

  function bind(s) {
    function consume(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    const onA = event => {
      if (current !== s) return;

      consume(event);

      if (s.phase === "play") {
        move(s, -1);
      } else if (s.phase === "paused") {
        resume(s);
      } else if (s.phase === "countdown") {
        cancelAnimationFrame(s.raf);
        showStart(s);
      } else {
        exit();
      }
    };

    const onB = event => {
      if (current !== s) return;

      consume(event);

      if (s.phase === "start") {
        countdown(s);
      } else if (s.phase === "play") {
        pause(s);
      } else if (s.phase === "paused") {
        s.pauseMenu.confirm();
      } else if (s.phase === "result") {
        confirmResult(s);
      }
    };

    const onC = event => {
      if (current !== s) return;

      consume(event);

      if (s.phase === "play") {
        move(s, 1);
      } else if (s.phase === "paused") {
        s.pauseMenu.move(1);
      } else if (s.phase === "result") {
        s.resultIndex =
          (s.resultIndex + 1) % 2;
      }
    };

    const onKey = event => {
      if (current !== s || event.repeat) return;

      const key = event.code;

      const accepted = [
        "ArrowLeft",
        "ArrowRight",
        "ArrowDown",
        "KeyA",
        "KeyD",
        "KeyS",
        "Enter",
        "Space",
        "Escape"
      ];

      if (!accepted.includes(key)) return;

      consume(event);

      if (s.phase === "paused") {
        if (key === "Escape") {
          resume(s);
        } else if ([
          "ArrowRight",
          "ArrowDown",
          "KeyD",
          "KeyS"
        ].includes(key)) {
          s.pauseMenu.move(1);
        } else if (["Enter", "Space"].includes(key)) {
          s.pauseMenu.confirm();
        }

        return;
      }

      if (s.phase === "start") {
        if (["Enter", "Space"].includes(key)) {
          countdown(s);
        } else if (key === "Escape") {
          exit();
        }

        return;
      }

      if (s.phase === "play") {
        if (["ArrowLeft", "KeyA"].includes(key)) {
          move(s, -1);
        } else if (["ArrowRight", "KeyD"].includes(key)) {
          move(s, 1);
        } else if (key === "Escape") {
          pause(s);
        }

        return;
      }

      if (s.phase === "result") {
        if (["Enter", "Space"].includes(key)) {
          confirmResult(s);
        } else if (key === "ArrowRight") {
          s.resultIndex =
            (s.resultIndex + 1) % 2;
        } else if (key === "Escape") {
          exit();
        }
      }
    };

    const onTouch = event => {
      if (
        current !== s ||
        s.phase !== "play" ||
        event.pointerType === "mouse"
      ) return;

      const rect = s.field.getBoundingClientRect();

      move(
        s,
        event.clientX - rect.left < rect.width / 2
          ? -1
          : 1
      );
    };

    A.addEventListener("click", onA, true);
    B.addEventListener("click", onB, true);
    C.addEventListener("click", onC, true);

    document.addEventListener(
      "keydown", onKey, true
    );

    s.root.addEventListener(
      "pointerdown", onTouch
    );

    removeEvents = () => {
      A.removeEventListener("click", onA, true);
      B.removeEventListener("click", onB, true);
      C.removeEventListener("click", onC, true);

      document.removeEventListener(
        "keydown", onKey, true
      );

      s.root.removeEventListener(
        "pointerdown", onTouch
      );
    };
  }

  /* --------------------------------------
     HUD
  -------------------------------------- */

  function stats(s) {
    s.scoreText.textContent = s.score + "/" + GOAL;

    s.heartsRow.querySelectorAll("img").forEach(
      (heart, index) => {
        heart.style.opacity =
          index >= s.hearts ? "0.17" : "1";

        heart.classList.toggle(
          "ctw-heart-empty",
          index >= s.hearts
        );
      }
    );
  }

  function build(s) {
    s.root.replaceChildren();

    s.field = el("div", "ctw-play", s.root);

    s.field.style.backgroundImage =
      `url("${path("bg")}")`;

    const top = el(
      "div", "ctw-play-hud", s.field
    );

    const score = el(
      "div", "ctw-score", top
    );

    el(
      "img", "ctw-score-icon", score
    ).src = path("score");

    s.scoreText = el(
      "span", "ctw-score-text", score
    );

    s.heartsRow = el(
      "div", "ctw-heart-row", top
    );

    for (let i = 0; i < LIFE; i++) {
      el(
        "img", "ctw-heart-icon", s.heartsRow
      ).src = path("heart");
    }

    s.falling = el(
      "div", "ctw-falling", s.field
    );

    s.player = el(
      "img", "ctw-player", s.field
    );

    s.player.src = path("player");
    s.player.style.left = "50%";

    stats(s);
  }

  /* --------------------------------------
     COUNTDOWN
  -------------------------------------- */

  function countdown(s) {
    if (current !== s || s.phase !== "start") return;

    s.phase = "countdown";

    clearObserver(s);
    build(s);

    const overlay = el(
      "div", "ctw-countdown", s.field
    );

    const number = el(
      "span", "ctw-countdown-number", overlay
    );

    const begin = performance.now();

    function tick() {
      if (current !== s || s.phase !== "countdown") {
        return;
      }

      const passed = performance.now() - begin;

      if (passed >= 3000) {
        overlay.remove();

        s.phase = "play";
        s.lastSpawn = performance.now();

        s.raf = requestAnimationFrame(
          time => gameFrame(s, time)
        );

        return;
      }

      number.textContent =
        String(3 - Math.floor(passed / 1000));

      s.raf = requestAnimationFrame(tick);
    }

    tick();
  }

  /* --------------------------------------
     STAR SPARKLE EFFECT
  -------------------------------------- */

  function showCatchStarSparkle(s) {
    if (
      !s.field ||
      !s.player ||
      !s.player.isConnected
    ) return;

    const fieldRect =
      s.field.getBoundingClientRect();

    const playerRect =
      s.player.getBoundingClientRect();

    const centerX =
      playerRect.left +
      playerRect.width / 2 -
      fieldRect.left;

    const centerY =
      playerRect.top +
      playerRect.height / 2 -
      fieldRect.top;

    const colors = [
      "#FFE58E",
      "#FFFFFF",
      "#F9BCD6",
      "#FFF4C2"
    ];

    const positions = [
      [-33, -30],
      [0, -44],
      [33, -30],
      [-43, 0],
      [43, 0],
      [-28, 28],
      [0, 36],
      [28, 28]
    ];

    const layer = document.createElement("div");

    Object.assign(layer.style, {
      position: "absolute",
      inset: "0",
      zIndex: "100",
      pointerEvents: "none",
      overflow: "hidden"
    });

    s.field.appendChild(layer);

    positions.forEach(([dx, dy], index) => {
      const sparkle = document.createElement("span");

      sparkle.textContent = "✦";

      Object.assign(sparkle.style, {
        position: "absolute",
        left: centerX + "px",
        top: centerY + "px",
        color: colors[index % colors.length],
        fontFamily: "monospace",
        fontSize: index % 2 === 0 ? "22px" : "15px",
        fontWeight: "bold",
        lineHeight: "1",
        transform: "translate(-50%, -50%)",
        pointerEvents: "none"
      });

      layer.appendChild(sparkle);

      sparkle.animate(
        [
          {
            opacity: 0,
            transform:
              "translate(-50%, -50%) scale(0.4)"
          },
          {
            opacity: 1,
            transform:
              `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.55}px)) scale(1.2)`,
            offset: 0.45
          },
          {
            opacity: 0,
            transform:
              `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.5)`
          }
        ],
        {
          duration: 650,
          easing: "ease-out",
          fill: "forwards"
        }
      );
    });

    setTimeout(() => layer.remove(), 700);
  }

  /* --------------------------------------
     POOP — PLAYER ONLY PINK FLASH
  -------------------------------------- */

  function showCatchPoopFlash(s) {
    if (
      !s.player ||
      !s.player.isConnected
    ) return;

    if (s.poopFlashAnimation) {
      s.poopFlashAnimation.cancel();
      s.poopFlashAnimation = null;
    }

    const pinkFilter =
      "brightness(0) saturate(100%) invert(47%) sepia(80%) saturate(1400%) hue-rotate(295deg)";

    const animation = s.player.animate(
      [
        { filter: "none", offset: 0 },
        { filter: pinkFilter, offset: 0.15 },
        { filter: "none", offset: 0.34 },
        { filter: pinkFilter, offset: 0.53 },
        { filter: "none", offset: 0.75 },
        { filter: "none", offset: 1 }
      ],
      {
        duration: 650,
        easing: "linear",
        fill: "none"
      }
    );

    s.poopFlashAnimation = animation;

    animation.onfinish = () => {
      if (s.poopFlashAnimation === animation) {
        s.poopFlashAnimation = null;
      }
    };
  }

  /* --------------------------------------
     FALLING ITEMS
  -------------------------------------- */

  function spawn(s, now) {
    const type =
      Math.random() < POOP_CHANCE
        ? "poop"
        : "star";

    const lane = Math.floor(
      Math.random() * LANES
    );

    const image = el(
      "img",
      `ctw-item ctw-item-${type}`,
      s.falling
    );

    image.src = path(type);

    image.style.left =
      (lane + 0.5) / LANES * 100 + "%";

    s.items.push({
      type,
      lane,
      start: now,
      image
    });
  }

  function gameFrame(s, now) {
    if (
      current !== s ||
      s.phase !== "play"
    ) return;

    if (now - s.lastSpawn >= SPAWN_EVERY) {
      s.lastSpawn = now;
      spawn(s, now);
    }

    for (let i = s.items.length - 1; i >= 0; i--) {
      const item = s.items[i];

      const progress = Math.max(
        0,
        (now - item.start) / FALL_TIME
      );

      item.image.style.top =
        (-8 + progress * 94) + "%";

      if (progress < 1) continue;

      item.image.remove();
      s.items.splice(i, 1);

      if (item.lane !== s.lane) continue;

      if (item.type === "star") {
        s.score++;

        stats(s);
        showCatchStarSparkle(s);

        if (s.score >= GOAL) {
          result(s, true);
          return;
        }
      } else {
        s.hearts--;

        stats(s);
        showCatchPoopFlash(s);

        if (s.field) {
          s.field.classList.remove("ctw-hit");
          void s.field.offsetWidth;
          s.field.classList.add("ctw-hit");
        }

        if (s.hearts <= 0) {
          result(s, false);
          return;
        }
      }
    }

    s.raf = requestAnimationFrame(
      time => gameFrame(s, time)
    );
  }

  /* --------------------------------------
     SUCCESS / FAIL
  -------------------------------------- */

  function result(s, won) {
    if (current !== s || s.phase !== "play") {
      return;
    }

    s.phase = "result";
    s.resultIndex = 0;

    cancelAnimationFrame(s.raf);

    if (!s.committed) {
      s.committed = true;

      if (typeof finishMinigame === "function") {
        finishMinigame(won, won ? 50 : 0);
      }
    }

    hud.hidden = true;
    menu.hidden = true;

    artPage(s, won ? "win" : "lose", [
      {
        label: "RETRY",
        x: 20,
        y: 76,
        w: 31,
        h: 22,
        action: () => {
          cleanup();
          startCatchTheWish();
        }
      },
      {
        label: "EXIT",
        x: 51,
        y: 76,
        w: 31,
        h: 22,
        action: exit
      }
    ]);
  }

  function exit() {
    if (!current) return;

    cleanup();

    if (typeof closeMenu === "function") {
      closeMenu();
    }

    hud.hidden = false;
    menu.hidden = true;

    if (typeof updateHud === "function") {
      updateHud();
    }
  }

  /* --------------------------------------
     START CTW
  -------------------------------------- */

  function startCatchTheWish() {
    if (current) return;

    const s = {
      root: el("div", "ctw-root", screen),
      phase: "start",
      score: 0,
      hearts: LIFE,
      lane: 2,
      items: [],
      raf: 0,
      lastSpawn: 0,
      observer: null,
      pauseMenu: null,
      poopFlashAnimation: null,
      committed: false,
      resultIndex: 0
    };

    current = s;

    if (typeof activeGame !== "undefined") {
      activeGame = "CATCH THE WISH";
    }

    hud.hidden = true;
    menu.hidden = true;

    bind(s);
    showStart(s);
  }

  window.startCatchTheWish = startCatchTheWish;

  console.log("CATCH THE WISH: READY");
})();

/* ==================================================
   PART 2 — WISH BEAT
================================================== */

(() => {
  const IMAGE_ROOT =
    "assets/images/minigame/wish-beat/";

  const AUDIO_ROOT =
    "assets/audio/wish-beat/";

  const TRACKS = [
    {
      title: "I SPY",
      difficulty: "hard",
      bpm: 142,
      startAt: 1,
      endAt: 75,
      fadeDuration: 2,
      beatAnchor: 0.99,
      beatOffset: -0.03,
      pickupBeats: 0,
      fallDuration: 1.75,
      audio: "track-01.mp3",
      reward: 60
    },
    {
      title: "Ode to Love",
      difficulty: "easy",
      bpm: 133,
      startAt: 0,
      endAt: 81,
      fadeDuration: 2,
      beatAnchor: 0.335,
      beatOffset: -0.04,
      pickupBeats: 0.5,
      fallDuration: 1.85,
      audio: "track-02.mp3",
      reward: 40
    },
    {
      title: "Cheat Code",
      difficulty: "normal",
      bpm: 110,
      startAt: 2,
      endAt: 67,
      fadeDuration: 2,
      beatAnchor: 2.07,
      beatOffset: 0,
      pickupBeats: 0,
      fallDuration: 2.4,
      audio: "track-03.mp3",
      reward: 50
    },
    {
      title: "poppop",
      difficulty: "easy",
      bpm: 130,
      startAt: 0,
      endAt: 66,
      fadeDuration: 2,
      beatAnchor: 0,
      beatOffset: -0.10,
      pickupBeats: 0,
      fallDuration: 2.4,
      audio: "track-04.mp3",
      reward: 40
    }
  ];

  const LANES = [
    "left",
    "up",
    "down",
    "right"
  ];

  const APPROACH = 2.4;

  // 판정 관련 기존 값 유지
  const TOP_Y = 20;
  const HIT_Y = 90;
  const CLEAR_ACCURACY = 0.70;
  const MISS_PENALTY = 8;

  const screen = document.getElementById("screenArea");
  const hud = document.getElementById("gameHud");
  const menu = document.getElementById("menuPanel");

  const A = document.getElementById("buttonA");
  const B = document.getElementById("buttonB");
  const C = document.getElementById("buttonC");

  if (![screen, hud, menu, A, B, C].every(Boolean)) {
    console.error("WISH BEAT: HTML ELEMENT MISSING");
    return;
  }

  let current = null;

  const img = name =>
    IMAGE_ROOT + `wb-${name}.png`;

  function el(tag, className, parent) {
    const node = document.createElement(tag);
    node.className = className || "";

    if (parent) {
      parent.appendChild(node);
    }

    return node;
  }

  /* --------------------------------------
     AUDIO STOP
  -------------------------------------- */

  function stopAudio(s) {
    cancelAnimationFrame(s.fadeRaf);
    s.fadeRaf = 0;

    if (!s.audio) return;

    const audio = s.audio;
    s.audio = null;

    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  /* --------------------------------------
     AUDIO FADE OUT
  -------------------------------------- */

  function fadeAudio(s, duration, done) {
    const audio = s.audio;

    if (!audio || audio.paused) {
      if (audio) audio.pause();
      done();
      return;
    }

    cancelAnimationFrame(s.fadeRaf);

    const started = performance.now();
    const base = audio.volume;

    function tick(now) {
      if (
        current !== s ||
        s.audio !== audio
      ) return;

      const progress = Math.min(
        1,
        (now - started) / (duration * 1000)
      );

      audio.volume =
        base * (1 - progress) ** 2;

      if (progress < 1) {
        s.fadeRaf = requestAnimationFrame(tick);
      } else {
        audio.volume = 0;
        audio.pause();

        s.fadeRaf = 0;
        done();
      }
    }

    s.fadeRaf = requestAnimationFrame(tick);
  }

  /* --------------------------------------
     CLEANUP
  -------------------------------------- */

  function cleanup() {
    if (!current) return;

    const s = current;

    cancelAnimationFrame(s.raf);
    clearInterval(s.countdownTimer);
    cancelAnimationFrame(s.fadeRaf);

    document.removeEventListener(
      "keydown", s.onKey, true
    );

    A.removeEventListener("click", s.onA, true);
    B.removeEventListener("click", s.onB, true);
    C.removeEventListener("click", s.onC, true);

    if (s.pauseMenu) {
      s.pauseMenu.close();
      s.pauseMenu = null;
    }

    stopAudio(s);

    s.root.remove();
    current = null;
  }

  /* --------------------------------------
     ART SCREEN
  -------------------------------------- */

  function artPage(s, name) {
    s.root.replaceChildren();

    const stage = el(
      "div", "wb-art-stage", s.root
    );

    const frame = el(
      "div", "wb-art-frame", stage
    );

    const image = el(
      "img", "wb-art-image", frame
    );

    image.src = img(name);
    image.draggable = false;

    return frame;
  }

  function hotspot(
    parent,
    name,
    x,
    y,
    w,
    h,
    action
  ) {
    const button = el(
      "button", "wb-image-button", parent
    );

    button.type = "button";
    button.setAttribute("aria-label", name);

    Object.assign(button.style, {
      left: x + "%",
      top: y + "%",
      width: w + "%",
      height: h + "%"
    });

    button.addEventListener("click", action);

    return button;
  }

  /* --------------------------------------
     START SCREEN
  -------------------------------------- */

  function intro(s) {
    if (current !== s) return;

    s.phase = "intro";

    hotspot(
      artPage(s, "start"),
      "START",
      22,
      78,
      56,
      20,
      () => select(s)
    );
  }

  /* --------------------------------------
     SONG SELECT
  -------------------------------------- */

  function select(s) {
    if (current !== s) return;

    s.phase = "select";

    const frame = artPage(s, "select");
    const ys = [20, 41, 62, 83];

    const marker = el(
      "div", "wb-select-marker", frame
    );

    s.refreshSelect = () => {
      Object.assign(marker.style, {
        top: ys[s.trackIndex] + 1.2 + "%",
        left: "10%",
        width: "80%",
        height: "14.5%"
      });
    };

    s.refreshSelect();

    TRACKS.forEach((track, index) => {
      hotspot(
        frame,
        track.title,
        6,
        ys[index],
        88,
        17,
        () => {
          if (
            current !== s ||
            s.phase !== "select"
          ) return;

          if (s.trackIndex === index) {
            countdown(s);
          } else {
            s.trackIndex = index;
            s.refreshSelect();
          }
        }
      );
    });
  }

  function nextTrack(s, direction) {
    if (
      current !== s ||
      s.phase !== "select"
    ) return;

    s.trackIndex =
      (s.trackIndex + direction + TRACKS.length) %
      TRACKS.length;

    s.refreshSelect();
  }

  /* --------------------------------------
     CHART GENERATION
     BPM / BEAT ANCHORS PRESERVED
  -------------------------------------- */

  function generateChart(track) {
    const beat = 60 / track.bpm;

    const anchor =
      track.beatAnchor + track.beatOffset;

    const notes = [];

    const patterns = {
      easy: [
        0, 1, 2, 3,
        2, 1, 0, 2,
        1, 3, 2, 0
      ],
      normal: [
        0, 2, 1, 3,
        1, 0, 3, 2,
        0, 3, 1, 2
      ],
      hard: [
        0, 2, 1, 3,
        0, 1, 3, 2,
        1, 0, 2, 3
      ]
    };

    const pattern = patterns[track.difficulty];
    const approach =
      track.fallDuration || APPROACH;

    let noteIndex = 0;

    function push(time, lane) {
      if (
        time < track.startAt + approach + 0.1 ||
        time >= track.endAt - 0.6
      ) return;

      notes.push({
        at: +time.toFixed(5),
        lane,
        judged: false,
        node: null
      });
    }

    if (track.pickupBeats > 0) {
      push(
        anchor - track.pickupBeats * beat,
        0
      );
    }

    for (let i = 0; ; i++) {
      const time = anchor + i * beat;

      if (time >= track.endAt - 0.6) break;
      if (i % 8 === 7) continue;

      const lane =
        pattern[noteIndex % pattern.length];

      push(time, lane);
      noteIndex++;

      if (
        track.title === "Cheat Code" &&
        i % 4 === 1
      ) {
        push(
          time + beat / 2,
          (lane + 2) % 4
        );
      }

      if (
        track.title === "I SPY" &&
        i % 4 === 0
      ) {
        push(
          time + beat / 2,
          (lane + 1) % 4
        );
      }
    }

    // Cheat Code 초반 / 후반 채보

    if (track.title === "Cheat Code") {
      const introNotes = [
        [4.35, 0],
        [4.86, 2],
        [6.48, 1],
        [7.09, 3],
        [8.70, 0]
      ];

      const outroNotes = [
        [62.06, 1],
        [63.66, 3],
        [64.08, 2],
        [64.62, 0],
        [66.08, 1]
      ];

      for (
        let i = notes.length - 1;
        i >= 0;
        i--
      ) {
        if (
          notes[i].at < 9 ||
          notes[i].at >= 62
        ) {
          notes.splice(i, 1);
        }
      }

      for (const [at, lane] of [
        ...introNotes,
        ...outroNotes
      ]) {
        notes.push({
          at,
          lane,
          judged: false,
          node: null
        });
      }
    }

    notes.sort((a, b) => a.at - b.at);

    return notes;
  }

  /* --------------------------------------
     PLAY SCREEN
  -------------------------------------- */

  
  function buildPlay(s) {
    s.root.replaceChildren();

    s.field = el(
      "div", "wb-play", s.root
    );

    s.field.style.backgroundImage =
      `url("${img("play-bg")}")`;

      s._wbTravelPixels = null;

    el(
      "div", "wb-song-title", s.field
    ).textContent = TRACKS[s.trackIndex].title;

    // 상단 콤보는 기존 위치 그대로 유지
    s.comboText = el(
      "div", "wb-combo-value", s.field
    );
    s.comboText.textContent = "0";

    // 플레이 중 중앙에도 콤보 표시
    s.centerCombo = el(
      "div", "wb-center-combo", s.field
    );

    s.centerCombo.innerHTML =
      '<span class="wb-center-count">0</span>' +
      '<span class="wb-center-label">COMBO</span>';

    s.centerComboCount =
      s.centerCombo.querySelector(".wb-center-count");

    const meter = el(
      "div", "wb-meter-outline", s.field
    );

    s.meterFill = el(
      "div", "wb-meter-fill", meter
    );
    s.meterFill.style.width = "70%";

    // 검정 판정선 대신 반투명 화살표
    // 떨어지는 노트의 도착점(HIT_Y)과 정확히 일치
    LANES.forEach((direction, index) => {
      const arrow = el(
        "img", "wb-fixed-arrow", s.field
      );

      arrow.src = img(`arrow-${direction}`);
      arrow.alt = direction;
      arrow.draggable = false;
      arrow.style.left = (index + 0.5) * 25 + "%";
      arrow.style.top = HIT_Y + "%";
    });

    s.notesLayer = el(
      "div", "wb-notes-layer", s.field
    );

    s.feedback = el(
      "div", "wb-feedback", s.field
    );

    // 기존 모바일 터치 키 유지
    const mobile = el(
      "div", "wb-mobile-keys", s.root
    );

    LANES.forEach((direction, index) => {
      const button = el(
        "button", "wb-touch-key", mobile
      );

      button.type = "button";
      button.setAttribute("aria-label", direction);

      el(
        "img", "", button
      ).src = img(`arrow-${direction}`);

      button.addEventListener(
        "pointerdown",
        event => {
          event.preventDefault();
          if (s.phase === "play") {
            pressLane(s, index);
          }
        }
      );
    });
  }


  /* --------------------------------------
     COUNTDOWN
  -------------------------------------- */

  function countdown(s) {
    if (
      current !== s ||
      s.phase !== "select"
    ) return;

    clearInterval(s.countdownTimer);
    stopAudio(s);

    s.phase = "countdown";
    s.gauge = 70;
    s.combo = 0;

    s.hits = 0;
    s.misses = 0;

    s.perfect = 0;
    s.great = 0;
    s.good = 0;

    s.committed = false;
    s.resultIndex = 0;
    s.resultWon = false;

    s.notes = generateChart(
      TRACKS[s.trackIndex]
    );

    buildPlay(s);

    const cover = el(
      "div", "wb-countdown", s.field
    );

    let count = 3;
    cover.textContent = "3";

    s.countdownTimer = setInterval(() => {
      if (
        current !== s ||
        s.phase !== "countdown"
      ) {
        clearInterval(s.countdownTimer);
        return;
      }

      count--;

      if (count > 0) {
        cover.textContent = String(count);
        return;
      }

      clearInterval(s.countdownTimer);

      cover.textContent = "♪";

      startPlay(s).finally(() => {
        if (cover.isConnected) {
          cover.remove();
        }
      });
    }, 1000);
  }

  /* --------------------------------------
     START AUDIO
  -------------------------------------- */

  async function startPlay(s) {
    if (
      current !== s ||
      s.phase !== "countdown"
    ) return;

    const track = TRACKS[s.trackIndex];

    s.phase = "loading-audio";

    const audio = new Audio(
      AUDIO_ROOT + track.audio
    );

    s.audio = audio;
    audio.preload = "auto";
    audio.volume = 1;

    try {
      if (audio.readyState < 1) {
        await new Promise((resolve, reject) => {
          const ready = () => {
            tidy();
            resolve();
          };

          const error = () => {
            tidy();
            reject(
              new Error("MP3 loading failed")
            );
          };

          const tidy = () => {
            audio.removeEventListener(
              "loadedmetadata", ready
            );

            audio.removeEventListener(
              "error", error
            );
          };

          audio.addEventListener(
            "loadedmetadata", ready
          );

          audio.addEventListener(
            "error", error
          );

          audio.load();
        });
      }

      if (
        current !== s ||
        s.audio !== audio ||
        s.phase !== "loading-audio"
      ) return;

      audio.currentTime = track.startAt;

      if (audio.seeking) {
        await new Promise(resolve => {
          audio.addEventListener(
            "seeked",
            resolve,
            { once: true }
          );
        });
      }

      if (
        current !== s ||
        s.audio !== audio ||
        s.phase !== "loading-audio"
      ) return;

      await audio.play();

      if (
        current !== s ||
        s.audio !== audio ||
        s.phase !== "loading-audio"
      ) {
        audio.pause();
        return;
      }

      s.phase = "play";

      s.raf = requestAnimationFrame(
        () => gameFrame(s)
      );
    } catch (error) {
      if (
        current !== s ||
        s.audio !== audio
      ) return;

      console.error(
        "WISH BEAT AUDIO ERROR",
        track.title,
        error
      );

      stopAudio(s);
      s.phase = "audio-error";

      if (s.feedback) {
        s.feedback.textContent = "AUDIO ERROR";
      }

      setTimeout(() => {
        if (
          current === s &&
          s.phase === "audio-error"
        ) {
          select(s);
        }
      }, 1600);
    }
  }

  const audioTime = s =>
    s.audio ? s.audio.currentTime : 0;

  /* --------------------------------------
     PAUSE / RESUME
  -------------------------------------- */

  function pausePlay(s) {
    if (
      current !== s ||
      s.phase !== "play"
    ) return;

    s.phase = "paused";

    cancelAnimationFrame(s.raf);
    s.audio?.pause();

    s.pauseMenu = createMiniPause(
      s.root,
      () => resumePlay(s),
      exit
    );
  }

  async function resumePlay(s) {
    if (
      current !== s ||
      s.phase !== "paused"
    ) return;

    s.pauseMenu.close();
    s.pauseMenu = null;

    s.phase = "resuming";

    try {
      if (s.audio) {
        await s.audio.play();
      }

      if (
        current !== s ||
        s.phase !== "resuming"
      ) return;

      s.phase = "play";

      s.raf = requestAnimationFrame(
        () => gameFrame(s)
      );
    } catch (error) {
      console.error(
        "Resume audio failed",
        error
      );

      if (current === s) {
        exit();
      }
    }
  }

  /* --------------------------------------
     GAUGE
  -------------------------------------- */

  function updateGauge(s) {
    s.gauge = Math.max(
      0,
      Math.min(100, s.gauge)
    );

    s.meterFill.style.width =
      s.gauge + "%";

    s.meterFill.classList.toggle(
      "wb-danger",
      s.gauge <= 23
    );
  }

  /* --------------------------------------
     JUDGEMENT FEEDBACK
  -------------------------------------- */

  function feedback(s, word) {
    s.feedback.textContent = word;

    s.feedback.classList.remove("wb-pop");
    void s.feedback.offsetWidth;
    s.feedback.classList.add("wb-pop");
  }

  
  // PERFECT일 때 맞힌 방향의 화살표에서 반짝임
  function showWishBeatSparkle(s, lane) {
    if (!s.field || !s.field.isConnected) return;

    const offsets = [
      [-30, -14], [-22, -36], [-8, -55],
      [10, -49], [29, -29], [34, -4],
      [0, -20], [-33, -49]
    ];

    const colors = [
      "#FFFFFF", "#FFE894",
      "#FFB5D4", "#D5FFF1"
    ];

    offsets.forEach(([dx, dy], index) => {
      const star = el(
        "span", "wb-perfect-particle", s.field
      );

      star.textContent = "✦";
      star.style.left = (lane + 0.5) * 25 + "%";
      star.style.top = HIT_Y + "%";
      star.style.color = colors[index % colors.length];
      star.style.fontSize =
        index % 2 === 0 ? "18px" : "12px";
      star.style.setProperty("--dx", dx + "px");
      star.style.setProperty("--dy", dy + "px");

      star.addEventListener(
        "animationend",
        () => star.remove(),
        { once: true }
      );
    });
  }

  function judge(s, note, grade) {
    if (
      current !== s ||
      s.phase !== "play" ||
      note.judged
    ) return;

    note.judged = true;

    if (note.node) {
      note.node.remove();
      note.node = null;
    }

    if (grade === "MISS") {
      s.misses++;
      s.combo = 0;
      s.gauge -= MISS_PENALTY;
    } else {
      s.hits++;
      s.combo++;

      if (grade === "PERFECT") {
        s.perfect++;
        s.gauge += 3;
        showWishBeatSparkle(s, note.lane);
      } else if (grade === "GREAT") {
        s.great++;
        s.gauge += 2;
      } else {
        s.good++;
        s.gauge += 1;
      }
    }

    // 상단 콤보는 계속 갱신
    s.comboText.textContent = String(s.combo);

    // 중앙 콤보도 함께 갱신
    s.centerComboCount.textContent = String(s.combo);
    s.centerCombo.classList.toggle(
      "wb-combo-visible",
      s.combo > 0
    );

    s.centerCombo.classList.remove(
      "wb-combo-bump"
    );

    if (s.combo > 0) {
      void s.centerCombo.offsetWidth;
      s.centerCombo.classList.add(
        "wb-combo-bump"
      );
    }

    updateGauge(s);
    feedback(s, grade);

    if (s.gauge <= 0) {
      finishPlay(s, false);
    }
  }


  /* --------------------------------------
     PRESS LANE
  -------------------------------------- */

  function pressLane(s, lane) {
    if (
      current !== s ||
      s.phase !== "play"
    ) return;

    const time = audioTime(s);

    let best = 0.251;
    let target = null;

    for (const note of s.notes) {
      if (
        note.judged ||
        note.lane !== lane
      ) continue;

      const delta = Math.abs(
        note.at - time
      );

      if (delta < best) {
        best = delta;
        target = note;
      }
    }

    if (!target) return;

    const grade =
      best <= 0.08
        ? "PERFECT"
        : best <= 0.15
          ? "GREAT"
          : "GOOD";

    judge(s, target, grade);
  }

  /* --------------------------------------
     FRAME LOOP
  -------------------------------------- */

  function gameFrame(s) {
    if (
      current !== s ||
      s.phase !== "play"
    ) return;

    const time = audioTime(s);
    const track = TRACKS[s.trackIndex];

    if (time >= track.endAt) {
      const accuracy =
        s.hits / Math.max(1, s.notes.length);

      finishPlay(
        s,
        accuracy >= CLEAR_ACCURACY
      );

      return;
    }

    const fallDuration =
      track.fallDuration || APPROACH;


    // 화면 높이는 처음에 한 번만 측정
    if (s._wbTravelPixels === null) {
      s._wbTravelPixels =
        s.field.clientHeight *
        (HIT_Y - TOP_Y) / 100;
    }


    for (const note of s.notes) {
      if (note.judged) continue;

      const remain = note.at - time;

      if (remain < -0.25) {
        judge(s, note, "MISS");

        if (s.phase !== "play") return;

        continue;
      }

      if (remain > fallDuration) continue;

      if (!note.node) {
        const arrow = el(
          "img",
          "wb-falling-arrow",
          s.notesLayer
        );

        arrow.src = img(
          `arrow-${LANES[note.lane]}`
        );

        arrow.alt = "";
        arrow.draggable = false;

        arrow.style.left =
          (note.lane + 0.5) * 25 + "%";

        arrow.style.top = TOP_Y + "%";

        note.node = arrow;
      }

      const fraction =
        1 - remain / fallDuration;

      
      const travel =
        fraction * s._wbTravelPixels;

      note.node.style.transform =
        `translate3d(-50%, calc(-50% + ${travel.toFixed(1)}px), 0)`;

    }

    s.raf = requestAnimationFrame(
      () => gameFrame(s)
    );
  }

  /* --------------------------------------
     GAME END + FADE OUT
  -------------------------------------- */

  function finishPlay(s, won) {
    if (
      current !== s ||
      s.phase !== "play"
    ) return;

    s.phase = "fading";

    cancelAnimationFrame(s.raf);

    // 판정되지 않은 노트 MISS 포함
    for (const note of s.notes) {
      if (!note.judged) {
        note.judged = true;
        s.misses++;

        if (note.node) {
          note.node.remove();
          note.node = null;
        }
      }
    }

    s.resultWon = won;

    fadeAudio(
      s,
      TRACKS[s.trackIndex].fadeDuration,
      () => {
        if (
          current === s &&
          s.phase === "fading"
        ) {
          showScore(s);
        }
      }
    );
  }

  /* ==================================================
     SCORE SCREEN

     PERFECT / GREAT / GOOD / MISS
     YOUR RANK
     B BUTTON → SUCCESS / FAIL
  ================================================== */

  function showScore(s) {
    if (current !== s) return;

    s.phase = "score";

    const accuracy =
      s.hits / Math.max(1, s.notes.length) * 100;

    const rank =
      accuracy >= 95 ? "S" :
      accuracy >= 80 ? "A" :
      accuracy >= 70 ? "B" :
      accuracy >= 40 ? "C" : "D";

    s.rank = rank;

    s.root.replaceChildren();

    const root = el(
      "div", "wb-score-screen", s.root
    );

    Object.assign(root.style, {
      position: "absolute",
      inset: "0",
      zIndex: "50",
      overflow: "hidden",
      background: "#FFF9FC",
      color: "#211815",
      fontFamily:
        '"WichuPixel","WichuKorean",monospace',
      containerType: "size",
      boxSizing: "border-box"
    });

    const panel = el(
      "div", "wb-score-compact", root
    );

    Object.assign(panel.style, {
      position: "absolute",
      inset: "0",
      border: "none",
      boxShadow: "none",
      borderRadius: "0",
      background: "transparent",
      boxSizing: "border-box",
      transform: "translateY(-8%)"
    });

    function place(
      tag,
      content,
      style,
      parent = panel
    ) {
      const node = el(tag, "", parent);
      node.textContent = content;

      Object.assign(node.style, style);

      return node;
    }

    const center = {
      position: "absolute",
      left: "0",
      width: "100%",
      textAlign: "center",
      lineHeight: "1.1",
      boxSizing: "border-box"
    };

    // SCORE

    place("div", "SCORE", {
      ...center,
      top: "8%",
      fontSize: "clamp(25px,7.3cqw,34px)",
      fontWeight: "900"
    });

    // SONG TITLE

    place(
      "div",
      TRACKS[s.trackIndex].title,
      {
        ...center,
        top: "17%",
        fontSize: "clamp(16px,4.3cqw,20px)",
        fontWeight: "bold",
        color: "#977584"
      }
    );

    // DIVIDERS

    function divider(top) {
      place("div", "", {
        position: "absolute",
        left: "9%",
        width: "82%",
        top,
        height: "2px",
        background: "#EAC6D6"
      });
    }

    divider("24%");

    // SCORES

    const resultStats = [
      ["PERFECT", s.perfect],
      ["GREAT", s.great],
      ["GOOD", s.good],
      ["MISS", s.misses]
    ];

    resultStats.forEach(([name, count], index) => {
      const top =
        (30 + index * 9.2) + "%";

      const common = {
        position: "absolute",
        top,
        fontSize: "clamp(18px,5.2cqw,24px)",
        fontWeight: "bold",
        lineHeight: "1.1"
      };

      place("span", name, {
        ...common,
        left: "9%",
        textAlign: "left"
      });

      place("span", String(count), {
        ...common,
        right: "9%",
        textAlign: "right"
      });
    });

    divider("69%");

    // YOUR RANK

    place("div", "YOUR RANK", {
      ...center,
      top: "73%",
      fontSize: "clamp(19px,5.5cqw,25px)",
      fontWeight: "bold"
    });

    // RANK LETTER

    place("div", rank, {
      ...center,
      top: "78%",
      fontSize: "clamp(67px,18cqw,82px)",
      fontWeight: "900",
      lineHeight: "1",
      color: "#D27FA5"
    });
  }

  /* --------------------------------------
     SUCCESS / FAIL
  -------------------------------------- */

  function result(s, won) {
    if (
      current !== s ||
      s.phase === "result"
    ) return;

    s.phase = "result";
    s.resultIndex = 0;

    cancelAnimationFrame(s.raf);
    stopAudio(s);

    if (!s.committed) {
      s.committed = true;

      if (typeof finishMinigame === "function") {
        finishMinigame(
          won,
          won ? TRACKS[s.trackIndex].reward : 0
        );
      }
    }

    hud.hidden = true;
    menu.hidden = true;

    const frame = artPage(
      s,
      won ? "success" : "fail"
    );

    hotspot(
      frame,
      "RETRY",
      19,
      75,
      31,
      22,
      () => {
        if (current !== s) return;

        if (typeof activeGame !== "undefined") {
          activeGame = "WISH BEAT";
        }

        s.phase = "select";
        countdown(s);
      }
    );

    hotspot(
      frame,
      "EXIT",
      50,
      75,
      31,
      22,
      exit
    );
  }

  function confirmResult(s) {
    const buttons = s.root.querySelectorAll(
      ".wb-image-button"
    );

    buttons[s.resultIndex]?.click();
  }

  function exit() {
    cleanup();

    if (typeof closeMenu === "function") {
      closeMenu();
    }

    hud.hidden = false;
    menu.hidden = true;

    if (typeof updateHud === "function") {
      updateHud();
    }
  }

  /* --------------------------------------
     MUSIC STOPS WHEN PAGE IS HIDDEN
  -------------------------------------- */

  function onVisibility() {
    const s = current;

    if (!s || !document.hidden) return;

    if (s.phase === "play") {
      pausePlay(s);
    } else if (s.phase === "countdown") {
      clearInterval(s.countdownTimer);
      select(s);
    } else if (s.phase === "loading-audio") {
      s.phase = "select";
      stopAudio(s);
      select(s);
    } else if (s.phase === "fading") {
      cancelAnimationFrame(s.fadeRaf);

      if (s.audio) s.audio.pause();

      showScore(s);
    } else if (s.audio && !s.audio.paused) {
      s.audio.pause();
    }
  }

  document.addEventListener(
    "visibilitychange",
    onVisibility
  );

  window.addEventListener("pagehide", () => {
    if (current && current.audio) {
      current.audio.pause();
    }
  });

  /* --------------------------------------
     START WISH BEAT
  -------------------------------------- */

  function startWishBeat() {
    if (current) return;

    const s = {
      root: el("div", "wb-root", screen),
      phase: "intro",
      trackIndex: 0,

      raf: 0,
      fadeRaf: 0,
      countdownTimer: 0,

      audio: null,
      pauseMenu: null,

      committed: false,
      resultIndex: 0,
      resultWon: false,

      notes: [],
      gauge: 70,
      combo: 0,

      hits: 0,
      misses: 0,

      perfect: 0,
      great: 0,
      good: 0
    };

    current = s;

    if (typeof activeGame !== "undefined") {
      activeGame = "WISH BEAT";
    }

    hud.hidden = true;
    menu.hidden = true;

    function consume(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    /* A BUTTON */

    s.onA = event => {
      if (current !== s) return;

      consume(event);

      if (s.phase === "intro") {
        exit();
      } else if (s.phase === "select") {
        intro(s);
      } else if (s.phase === "countdown") {
        clearInterval(s.countdownTimer);
        select(s);
      }

      // PLAY / PAUSE / SCORE / RESULT:
      // A 버튼 기능 없음
    };

    /* B BUTTON */

    s.onB = event => {
      if (current !== s) return;

      consume(event);

      if (s.phase === "intro") {
        select(s);
      } else if (s.phase === "select") {
        countdown(s);
      } else if (s.phase === "play") {
        pausePlay(s);
      } else if (s.phase === "paused") {
        s.pauseMenu.confirm();
      } else if (s.phase === "score") {
        result(s, s.resultWon);
      } else if (s.phase === "result") {
        confirmResult(s);
      }
    };

    /* C BUTTON */

    s.onC = event => {
      if (current !== s) return;

      consume(event);

      if (s.phase === "select") {
        nextTrack(s, 1);
      } else if (s.phase === "paused") {
        s.pauseMenu.move(1);
      } else if (s.phase === "result") {
        s.resultIndex =
          (s.resultIndex + 1) % 2;
      }
    };

    A.addEventListener("click", s.onA, true);
    B.addEventListener("click", s.onB, true);
    C.addEventListener("click", s.onC, true);

    /* --------------------------------------
       KEYBOARD
    -------------------------------------- */

    s.onKey = event => {
      if (
        current !== s ||
        event.repeat
      ) return;

      const key = event.code;

      const directions = {
        ArrowLeft: 0,
        KeyA: 0,

        ArrowUp: 1,
        KeyW: 1,

        ArrowDown: 2,
        KeyS: 2,

        ArrowRight: 3,
        KeyD: 3
      };

      if (
        !(key in directions) &&
        !["Escape", "Enter", "Space"].includes(key)
      ) return;

      consume(event);

      if (s.phase === "paused") {
        if (key === "Escape") {
          resumePlay(s);
        } else if ([
          "ArrowDown",
          "ArrowRight",
          "KeyS",
          "KeyD"
        ].includes(key)) {
          s.pauseMenu.move(1);
        } else if ([
          "Enter",
          "Space"
        ].includes(key)) {
          s.pauseMenu.confirm();
        }

        return;
      }

      if (s.phase === "intro") {
        if ([
          "Enter",
          "Space"
        ].includes(key)) {
          select(s);
        } else if (key === "Escape") {
          exit();
        }

        return;
      }

      if (s.phase === "select") {
        if ([
          "ArrowUp",
          "KeyW"
        ].includes(key)) {
          nextTrack(s, -1);
        } else if ([
          "ArrowDown",
          "KeyS"
        ].includes(key)) {
          nextTrack(s, 1);
        } else if ([
          "Enter",
          "Space"
        ].includes(key)) {
          countdown(s);
        } else if (key === "Escape") {
          intro(s);
        }

        return;
      }

      if (s.phase === "play") {
        if (key === "Escape") {
          pausePlay(s);
        } else if (key in directions) {
          pressLane(s, directions[key]);
        }

        return;
      }

      if (s.phase === "score") {
        if ([
          "Enter",
          "Space"
        ].includes(key)) {
          result(s, s.resultWon);
        }

        return;
      }

      if (s.phase === "result") {
        if ([
          "Enter",
          "Space"
        ].includes(key)) {
          confirmResult(s);
        } else if (key === "ArrowRight") {
          s.resultIndex =
            (s.resultIndex + 1) % 2;
        } else if (key === "Escape") {
          exit();
        }
      }
    };

    document.addEventListener(
      "keydown",
      s.onKey,
      true
    );

    intro(s);
  }

  window.startWishBeat = startWishBeat;

  console.log("WISH BEAT: READY");
})();

/* ==================================================
   WISHGAME VERSION 10 END
================================================== */

console.log("WISHGAME VERSION 10 LOADED");



/* ==========================================
   WICHU MOBILE BACK BUTTON -> PAUSE

   CATCH THE WISH + WISH BEAT
   기존 게임 함수 수정 없이 연결
========================================== */

(() => {
  "use strict";

  const media = window.matchMedia(
    "(pointer: coarse) and (max-width: 700px)"
  );

  const screen = document.getElementById(
    "screenArea"
  );

  if (!screen) return;

  const originalCatch = window.startCatchTheWish;
  const originalBeat = window.startWishBeat;

  if (
    typeof originalCatch !== "function" ||
    typeof originalBeat !== "function"
  ) {
    return;
  }

  const STATE_KEY = "__wichuMiniGamePause";

  let armed = false;

  function activeGameRoot() {
    return screen.querySelector(
      ".ctw-root, .wb-root"
    );
  }

  /* --------------------------------------
     모바일 뒤로가기 기록 설정
  -------------------------------------- */

  function arm() {
    if (!media.matches || armed) return;

    try {
      const previous = history.state;

      const state =
        previous && typeof previous === "object"
          ? { ...previous }
          : {};

      state[STATE_KEY] = true;

      history.pushState(
        state,
        "",
        location.href
      );

      armed = true;

    } catch (error) {
      console.warn(
        "모바일 뒤로가기 PAUSE 설정 불가",
        error
      );
    }
  }

  /* --------------------------------------
     기존 미니게임 실행 함수 유지
  -------------------------------------- */

  function wrap(original) {
    return function (...args) {
      const result = original.apply(this, args);

      if (activeGameRoot()) {
        arm();
      }

      return result;
    };
  }

  window.startCatchTheWish = wrap(originalCatch);
  window.startWishBeat = wrap(originalBeat);

  /* --------------------------------------
     휴대폰 뒤로가기 처리
  -------------------------------------- */

  window.addEventListener("popstate", () => {
    if (!armed) return;

    armed = false;

    const root = activeGameRoot();

    if (!root) return;

    // 다음 뒤로가기도 감지
    arm();

    const playing = root.querySelector(
      ".ctw-play, .wb-play"
    );

    const paused = root.querySelector(
      ".wichu-mini-pause"
    );

    if (playing && !paused) {
      // 기존 PAUSE 로직 재사용
      document.getElementById(
        "buttonB"
      )?.click();
    }
  });

  /* --------------------------------------
     미니게임 종료 시 기록 정리
  -------------------------------------- */

  const observer = new MutationObserver(() => {
    if (!armed || activeGameRoot()) return;

    armed = false;

    if (history.state?.[STATE_KEY]) {
      history.back();
    }
  });

  observer.observe(screen, {
    childList: true
  });

})();
