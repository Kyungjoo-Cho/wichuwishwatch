
"use strict";

/* ==========================================
   WICHU WISH WATCH
   SCRIPT VERSION 12 — REPAIRED
========================================== */

console.log("WICHU GAME: VERSION 12 REPAIRED");

const $ = id => document.getElementById(id);

const loadingScreen = $("loadingScreen");
const siteWrap = $("siteWrap") || document.querySelector(".site-wrap");
const welcomeScreen = $("welcomeScreen");
const welcomeTypeMask = $("welcomeTypeMask");
const wishMessage = $("wishMessage");
const nameScreen = $("nameScreen");
const wichuNameInput = $("wichuName");
const startButton = $("startButton");
const roomScreen = $("roomScreen");
const gardenScreen = $("gardenScreen");
const gameHud = $("gameHud");
const gardenBroom = $("gardenBroom");
const poopLayer = $("poopLayer");
const gardenMessage = $("gardenMessage");
const roomMessage = $("roomMessage");
const menuPanel = $("menuPanel");
const menuButton = $("menuButton");
const inoutButton = $("inoutButton");
const sceneLoading = $("sceneLoading");
const loadingText = $("loadingText");
const buttonA = $("buttonA");
const buttonB = $("buttonB");
const buttonC = $("buttonC");

const IMAGE_ROOT = "assets/images/";

const required = {
  loadingScreen, siteWrap, welcomeScreen,
  welcomeTypeMask, wishMessage, nameScreen,
  wichuNameInput, startButton, roomScreen,
  gardenScreen, gameHud, gardenBroom,
  poopLayer, gardenMessage, menuPanel,
  menuButton, inoutButton, sceneLoading,
  loadingText, buttonA, buttonB, buttonC
};

const missing = Object.entries(required)
  .filter(([, element]) => !element)
  .map(([name]) => name);

if (missing.length) {
  throw new Error("HTML 요소 누락: " + missing.join(", "));
}

/* ==========================================
   GAME SETTINGS
========================================== */

const TEST_MODE = true;
const EVOLVE_TEST_DIRECT = true;
const START_STARS = 10;
const ROOM_FADE_MS = 1500;
const SCENE_LOADING_MS = 1200;
const MAX_POOP = 6;
const FIRST_GARDEN_REWARD = 30;
const FIRST_ROOM_REWARD = 30;
const EVOLVE_TOTAL_STARS = 200;
const BROOM_NOTICE_MS = 5000;
const GREETING_MS = 5000;

/* ==========================================
   GAME STATE
========================================== */

let currentScreen = "loading";
let playerName = "";
let isComposing = false;
let nameStarted = false;

let stars = START_STARS;
let totalStars = 0;
let ownedFurniture = ["drawer"];
let hasBroom = false;
let cleanedPoopCount = 0;
let gardenCleared = false;
let roomCleared = false;
let hasPlayedMinigame = false;

let isEvolved = false;
let testEvolveUnlock = false;
let evolveName = "";

let panelPage = "menu";
let selection = 0;
let confirmItem = null;
let shopMessage = "";
let activeGame = null;

let drag = null;
let messageTimer = null;
let roomMessageTimer = null;
let greetingTimer = null;
let nextPoopId = 1;

const poops = [];

/* ==========================================
   MENU HTML
========================================== */

menuPanel.replaceChildren();

const panelContent = document.createElement("div");
panelContent.id = "panelContent";
panelContent.className = "v7-content";

menuPanel.appendChild(panelContent);
menuPanel.hidden = true;

/* ==========================================
   ROOM FURNITURE / HUD
========================================== */

const roomFurniture = {
  frame: $("roomFrame"),
  bed: $("roomBed"),
  drawer: $("roomDrawer"),
  lamp: $("roomLamp")
};

function updateRoomFurniture() {
  Object.entries(roomFurniture).forEach(([key, element]) => {
    if (element) {
      element.hidden = !ownedFurniture.includes(key);
    }
  });
}

function updateHud() {
  const counter = $("starCount");

  if (counter) {
    counter.textContent = String(stars).padStart(3, "0");
  }

  inoutButton.setAttribute(
    "aria-label",
    currentScreen === "garden"
      ? "ROOM으로 이동"
      : "GARDEN으로 이동"
  );
}

/* ==========================================
   NAME INPUT
========================================== */

const allowedNameCharacter = /^[가-힣a-zA-Z0-9,.*_!?^-]$/;

function nameLength(value) {
  const chars = Array.from(value);

  if (!/[a-zA-Z]/.test(value)) {
    return chars.length;
  }

  return chars.reduce(
    (sum, ch) => sum + (/[가-힣]/.test(ch) ? 2 : 1),
    0
  );
}

function filterName(value) {
  let result = "";

  for (const ch of Array.from(value)) {
    if (!allowedNameCharacter.test(ch)) continue;

    const next = result + ch;
    const limit = /[a-zA-Z]/.test(next) ? 10 : 6;

    if (nameLength(next) <= limit) {
      result = next;
    }
  }

  return result;
}

const blockedNicknameWords = [
  "시발", "씨발", "씨팔", "시팔",
  "ㅅㅂ", "ㅂㅅ", "개새끼", "새끼",
  "병신", "좆", "좃", "지랄",
  "꺼져", "보지", "자지", "섹스",
  "강간", "성교", "야동",
  "fuck", "fucking", "shit",
  "bitch", "pussy", "porn"
];

function isInappropriateName(value) {
  const normalize = text =>
    text.normalize("NFKC")
      .toLowerCase()
      .replace(/[^가-힣a-z0-9]/g, "");

  const name = normalize(value);

  return blockedNicknameWords.some(word => {
    const bad = normalize(word);
    return bad && name.includes(bad);
  });
}

wichuNameInput.addEventListener("compositionstart", () => {
  isComposing = true;
});

wichuNameInput.addEventListener("compositionend", () => {
  isComposing = false;
  wichuNameInput.value = filterName(wichuNameInput.value);
});

wichuNameInput.addEventListener("input", () => {
  if (!isComposing) {
    wichuNameInput.value = filterName(wichuNameInput.value);
  }
});

wichuNameInput.addEventListener("keydown", event => {
  if (
    event.key === "Enter" &&
    !event.isComposing &&
    !isComposing
  ) {
    event.preventDefault();
    startButton.click();
  }
});

/* ==========================================
   WELCOME / NAME / ROOM
========================================== */

function showNameScreen() {
  currentScreen = "name";
  nameScreen.hidden = false;

  nameScreen.classList.remove("is-entering");
  void nameScreen.offsetWidth;
  nameScreen.classList.add("is-entering");

  setTimeout(() => {
    welcomeScreen.hidden = true;
    nameScreen.classList.remove("is-entering");

    if (currentScreen === "name") {
      wichuNameInput.focus({ preventScroll: true });
    }
  }, 400);
}

function playWelcome() {
  currentScreen = "welcome";

  welcomeScreen.hidden = false;
  wishMessage.hidden = true;
  nameScreen.hidden = true;
  roomScreen.hidden = true;
  gardenScreen.hidden = true;

  welcomeTypeMask.classList.remove("is-typing");
  void welcomeTypeMask.offsetWidth;
  welcomeTypeMask.classList.add("is-typing");

  setTimeout(() => {
    wishMessage.hidden = false;
  }, 1900);

  setTimeout(showNameScreen, 4000);
}

function startLoading() {
  console.log("LOADING START");

  setTimeout(() => {
    siteWrap.hidden = false;
    siteWrap.style.visibility = "visible";
    loadingScreen.classList.add("fade-out");

    setTimeout(() => {
      loadingScreen.hidden = true;
      console.log("LOADING COMPLETE");
      playWelcome();
    }, 600);
  }, 3000);
}

const wichuGreeting = document.createElement("div");
wichuGreeting.id = "wichuGreeting";
wichuGreeting.hidden = true;

roomScreen.appendChild(wichuGreeting);

function showWichuGreeting() {
  clearTimeout(greetingTimer);
  wichuGreeting.replaceChildren();

  const english = document.createElement("span");
  english.className = "greeting-english";
  english.textContent = "Hi, I am ";

  const name = document.createElement("span");
  name.className = "greeting-name";
  name.lang = /[가-힣]/.test(playerName) ? "ko" : "en";
  name.textContent = playerName;

  const ending = document.createElement("span");
  ending.className = "greeting-english";
  ending.textContent = "!";

  wichuGreeting.append(english, name, ending);
  wichuGreeting.hidden = false;

  wichuGreeting.classList.remove("greeting-show");
  void wichuGreeting.offsetWidth;
  wichuGreeting.classList.add("greeting-show");

  greetingTimer = setTimeout(() => {
    wichuGreeting.hidden = true;
  }, GREETING_MS);
}

function enterRoom() {
  if (currentScreen !== "name") return;

  currentScreen = "transition";
  startButton.disabled = true;
  wichuNameInput.blur();

  updateRoomFurniture();

  roomScreen.hidden = false;
  roomScreen.classList.remove("is-entering");
  void roomScreen.offsetWidth;
  roomScreen.classList.add("is-entering");

  setTimeout(() => {
    nameScreen.hidden = true;
    welcomeScreen.hidden = true;
    roomScreen.classList.remove("is-entering");

    currentScreen = "room";
    gameHud.hidden = false;

    
    updateHud();

    if (EVOLVE_TEST_DIRECT) {
      // 테스트 모드: 닉네임 입력 후 진화 화면으로 이동
      wichuGreeting.hidden = true;

      menuPanel.hidden = false;

      menuButton.setAttribute(
        "aria-expanded",
        "true"
      );

      inoutButton.disabled = true;

      openPage("evolve");

      console.log("EVOLVE TEST READY");
    } else {
      // 일반 모드: 기존 ROOM 입장
      showWichuGreeting();
      console.log("ROOM COMPLETE");
    }

  }, ROOM_FADE_MS);
}

startButton.addEventListener("click", () => {
  if (
    currentScreen !== "name" ||
    nameStarted ||
    isComposing
  ) return;

  const name = filterName(wichuNameInput.value);

  if (!name) {
    wichuNameInput.focus();
    return;
  }

  if (isInappropriateName(name)) {
    alert("사용할 수 없는 닉네임이에요. 다시 입력해 주세요!");
    wichuNameInput.focus();
    wichuNameInput.select();
    return;
  }

  playerName = name;
  nameStarted = true;
  wichuNameInput.value = name;

  enterRoom();
});

/* ==========================================
   MESSAGES
========================================== */

function showGardenMessage(text, duration = 2200) {
  clearTimeout(messageTimer);

  gardenMessage.textContent = text;
  gardenMessage.hidden = false;

  messageTimer = setTimeout(() => {
    gardenMessage.hidden = true;
  }, duration);
}

function hideGardenMessage() {
  clearTimeout(messageTimer);
  gardenMessage.hidden = true;
}

function showRoomMessage(text) {
  if (!roomMessage) return;

  clearTimeout(roomMessageTimer);

  roomMessage.textContent = text;
  roomMessage.hidden = false;

  roomMessageTimer = setTimeout(() => {
    roomMessage.hidden = true;
  }, 2200);
}

/* ==========================================
   ROOM / GARDEN TRANSITION
========================================== */

let hasTouchedBroom = false;

const broomHint = document.createElement("div");
broomHint.id = "broomHint";
broomHint.textContent = "DRAG";
broomHint.hidden = true;

gardenScreen.appendChild(broomHint);

function updateBroomHint() {
  broomHint.hidden =
    !hasBroom ||
    hasTouchedBroom ||
    currentScreen !== "garden";

  if (!broomHint.hidden) {
    broomHint.classList.remove("hide-hint");
  }
}

function hideBroomHint() {
  if (hasTouchedBroom) return;

  hasTouchedBroom = true;
  broomHint.classList.add("hide-hint");

  setTimeout(() => {
    broomHint.hidden = true;
  }, 300);
}

function prepareGarden() {
  gardenBroom.hidden = !hasBroom;
  updateBroomHint();

  if (
    currentScreen === "garden" &&
    poops.length > 0 &&
    !hasBroom
  ) {
    showGardenMessage(
      "SHOP에서 빗자루를 구매해 줘!",
      BROOM_NOTICE_MS
    );
  }
}

function switchScene() {
  if (
    !["room", "garden"].includes(currentScreen) ||
    !menuPanel.hidden ||
    activeGame
  ) return;

  const target =
    currentScreen === "room" ? "garden" : "room";

  stopDrag();
  hideGardenMessage();

  currentScreen = "transition";
  gameHud.hidden = true;
  sceneLoading.hidden = false;

  let dots = 1;
  loadingText.textContent = "LOADING.";

  const ticker = setInterval(() => {
    dots = dots % 3 + 1;
    loadingText.textContent =
      "LOADING" + ".".repeat(dots);
  }, 300);

  setTimeout(() => {
    clearInterval(ticker);

    roomScreen.hidden = target !== "room";
    gardenScreen.hidden = target !== "garden";
    currentScreen = target;

    sceneLoading.hidden = true;
    gameHud.hidden = false;

    updateHud();

    if (target === "garden") {
      prepareGarden();
    } else {
      updateRoomFurniture();
      broomHint.hidden = true;
    }
  }, SCENE_LOADING_MS);
}

inoutButton.addEventListener("click", switchScene);

/* ==========================================
   GARDEN POOP
========================================== */

poopLayer.replaceChildren();

const poopSlots = [
  { x: 3, y: 56 },
  { x: 18, y: 56 },
  { x: 3, y: 72 },
  { x: 18, y: 72 },
  { x: 72, y: 56 },
  { x: 86, y: 56 },
  { x: 72, y: 72 },
  { x: 86, y: 72 },
  { x: 72, y: 86 },
  { x: 86, y: 86 }
];

function spawnPoop(slot) {
  if (
    poops.length >= MAX_POOP ||
    poops.some(p => p.slot === slot)
  ) return;

  const position = poopSlots[slot];
  if (!position) return;

  const image = document.createElement("img");

  image.src =
    IMAGE_ROOT + "garden/garden-heart-poop.png";

  image.alt = "하트똥";
  image.className = "garden-poop";
  image.draggable = false;
  image.style.left = position.x + "%";
  image.style.top = position.y + "%";

  poopLayer.appendChild(image);

  poops.push({
    id: nextPoopId++,
    slot,
    element: image
  });
}

function spawnAfterGame() {
  if (poops.length > 0) return;

  const target =
    5 + Math.floor(Math.random() * 2);

  const candidates =
    poopSlots.map((_, i) => i);

  for (let i = 0; i < target; i++) {
    const randomIndex =
      Math.floor(Math.random() * candidates.length);

    const slot =
      candidates.splice(randomIndex, 1)[0];

    spawnPoop(slot);
  }
}

let broomNoticeShownThisVisit = false;

function checkGardenBroomNotice() {
  if (
    gardenScreen.hidden ||
    currentScreen !== "garden"
  ) {
    if (gardenScreen.hidden) {
      broomNoticeShownThisVisit = false;
    }
    return;
  }

  if (broomNoticeShownThisVisit) return;

  if (poops.length > 0 && !hasBroom) {
    broomNoticeShownThisVisit = true;

    showGardenMessage(
      "SHOP에서 빗자루를 구매해 줘!",
      BROOM_NOTICE_MS
    );
  }
}

const gardenEntryObserver = new MutationObserver(() => {
  requestAnimationFrame(checkGardenBroomNotice);
});

gardenEntryObserver.observe(gardenScreen, {
  attributes: true,
  attributeFilter: ["hidden"]
});

const gardenPoopObserver = new MutationObserver(() => {
  requestAnimationFrame(checkGardenBroomNotice);
});

gardenPoopObserver.observe(poopLayer, {
  childList: true
});

/* ==========================================
   GARDEN CLEANING
========================================== */

function removePoop(poop) {
  const index = poops.indexOf(poop);
  if (index < 0) return;

  const position = poopSlots[poop.slot];

  const spark = document.createElement("span");
  spark.className = "garden-spark";
  spark.textContent = "✦";

  spark.style.left = position.x + 6.5 + "%";
  spark.style.top = position.y + 6.5 + "%";

  poopLayer.appendChild(spark);
  setTimeout(() => spark.remove(), 550);

  poop.element.remove();
  poops.splice(index, 1);
  cleanedPoopCount++;

  if (poops.length === 0) {
    if (!gardenCleared) {
      gardenCleared = true;

      stars += FIRST_GARDEN_REWARD;
      totalStars += FIRST_GARDEN_REWARD;

      updateHud();

      showRewardPopup(
        "GARDEN CLEAR!",
        FIRST_GARDEN_REWARD
      );
    }
  }
}

function broomBrushPoint() {
  const rect =
    gardenBroom.getBoundingClientRect();

  return {
    x: rect.left + rect.width * .23,
    y: rect.top + rect.height * .79
  };
}

function distanceToSegment(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;

  const t = length2
    ? Math.max(
        0,
        Math.min(
          1,
          ((px - a.x) * dx +
           (py - a.y) * dy) / length2
        )
      )
    : 0;

  return Math.hypot(
    px - (a.x + t * dx),
    py - (a.y + t * dy)
  );
}

function cleanAlong(from, to) {
  const brushRect =
    gardenBroom.getBoundingClientRect();

  const brushRadius =
    brushRect.width * .13;

  for (const poop of [...poops]) {
    const rect =
      poop.element.getBoundingClientRect();

    const cx = rect.left + rect.width * .5;
    const cy = rect.top + rect.height * .55;

    const distance =
      distanceToSegment(cx, cy, from, to);

    if (
      rect.width > 0 &&
      distance <= brushRadius + rect.width * .30
    ) {
      removePoop(poop);
    }
  }
}

gardenBroom.addEventListener("pointerdown", event => {
  if (
    currentScreen !== "garden" ||
    !hasBroom ||
    !menuPanel.hidden ||
    drag ||
    activeGame
  ) return;

  if (
    event.pointerType === "mouse" &&
    event.button !== 0
  ) return;

  event.preventDefault();
  hideBroomHint();

  const rect =
    gardenBroom.getBoundingClientRect();

  drag = {
    id: event.pointerId,
    dx: event.clientX - rect.left,
    dy: event.clientY - rect.top,
    last: broomBrushPoint()
  };

  gardenBroom.setPointerCapture(event.pointerId);
  gardenBroom.classList.add("is-dragging");
});

gardenBroom.addEventListener("pointermove", event => {
  if (!drag || drag.id !== event.pointerId) return;

  const area =
    gardenScreen.getBoundingClientRect();

  const rect =
    gardenBroom.getBoundingClientRect();

  const x = Math.max(
    -rect.width * .18,
    Math.min(
      area.width - rect.width * .3,
      event.clientX - area.left - drag.dx
    )
  );

  const y = Math.max(
    -rect.height * .6,
    Math.min(
      area.height - rect.height * .88,
      event.clientY - area.top - drag.dy
    )
  );

  gardenBroom.style.left =
    (x / area.width * 100) + "%";

  gardenBroom.style.top =
    (y / area.height * 100) + "%";

  const next = broomBrushPoint();

  cleanAlong(drag.last, next);
  drag.last = next;
});

function stopDrag(event) {
  if (!drag) return;

  if (
    event &&
    event.pointerId !== drag.id
  ) return;

  const id = drag.id;
  drag = null;

  gardenBroom.classList.remove("is-dragging");

  if (gardenBroom.hasPointerCapture(id)) {
    gardenBroom.releasePointerCapture(id);
  }
}

[
  "pointerup",
  "pointercancel",
  "lostpointercapture"
].forEach(type => {
  gardenBroom.addEventListener(type, stopDrag);
});

/* ==========================================
   REWARD POPUP
========================================== */

function showRewardPopup(title, amount) {
  const oldPopup =
    document.getElementById("rewardPopup");

  if (oldPopup) oldPopup.remove();

  const overlay = document.createElement("div");
  overlay.id = "rewardPopup";

  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "99999",
    background: "rgba(0,0,0,.4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  });

  const popup = document.createElement("div");

  Object.assign(popup.style, {
    width: "min(280px,80vw)",
    padding: "26px 20px",
    background: "#FFF9FC",
    border: "3px solid #211815",
    borderRadius: "18px",
    textAlign: "center",
    fontFamily:
      '"WichuPixel","WichuKorean",monospace',
    color: "#211815",
    boxShadow: "5px 5px 0 #211815"
  });

  const heading = document.createElement("div");
  heading.textContent = title;

  Object.assign(heading.style, {
    fontSize: "24px",
    fontWeight: "bold",
    marginBottom: "16px"
  });

  const reward = document.createElement("div");
  reward.textContent = `★ +${amount}`;

  Object.assign(reward.style, {
    fontSize: "32px",
    fontWeight: "bold",
    color: "#E68FB4",
    marginBottom: "20px"
  });

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "OK";

  Object.assign(button.style, {
    padding: "10px 35px",
    border: "3px solid #211815",
    borderRadius: "999px",
    background: "#F9D8E7",
    color: "#211815",
    fontFamily: "inherit",
    fontSize: "18px",
    fontWeight: "bold",
    cursor: "pointer"
  });

  button.addEventListener("click", () => {
    overlay.remove();
  });

  popup.append(heading, reward, button);
  overlay.appendChild(popup);
  document.body.appendChild(overlay);
}

/* ==========================================
   NOT ENOUGH STARS
========================================== */

let notEnoughStarsTimer = null;

function showNotEnoughStarsPopup() {
  document.getElementById(
    "notEnoughStarsPopup"
  )?.remove();

  clearTimeout(notEnoughStarsTimer);

  const message = document.createElement("div");
  message.id = "notEnoughStarsPopup";
  message.textContent = "별이 부족해요!";

  Object.assign(message.style, {
    position: "absolute",
    left: "50%",
    top: "12%",
    bottom: "auto",
    transform: "translateX(-50%)",
    zIndex: "999",
    width: "max-content",
    maxWidth: "90%",
    border: "2px solid #211815",
    borderRadius: "8px",
    background: "#FFF9FC",
    padding: "9px 15px",
    color: "#211815",
    fontFamily:
      '"WichuPixel","WichuKorean",monospace',
    fontSize: "15px",
    fontWeight: "bold",
    textAlign: "center",
    whiteSpace: "nowrap",
    pointerEvents: "none"
  });

  if (getComputedStyle(menuPanel).position === "static") {
    menuPanel.style.position = "relative";
  }

  menuPanel.appendChild(message);

  notEnoughStarsTimer = setTimeout(() => {
    message.remove();
  }, 3000);
}

/* ==========================================
   SHOP
========================================== */

const catalog = [
  {
    id: "frame",
    name: "FRAME",
    price: 20,
    img: "room/room-frame.png"
  },
  {
    id: "lamp",
    name: "LAMP",
    price: 20,
    img: "room/room-lamp.png"
  },
  {
    id: "bed",
    name: "BED",
    price: 30,
    img: "room/room-bed.png"
  },
  {
    id: "broom",
    name: "BROOM",
    price: 20,
    img: "garden/garden-broom.png"
  }
];

function owned(item) {
  return item.id === "broom"
    ? hasBroom
    : ownedFurniture.includes(item.id);
}

function isRoomComplete() {
  return ["frame", "lamp", "bed"].every(
    id => ownedFurniture.includes(id)
  );
}

function buyItem(item) {
  if (!item) return;

  if (owned(item)) {
    shopMessage = "완료";
    return;
  }

  if (stars < item.price) {
    shopMessage = "";
    showNotEnoughStarsPopup();
    return;
  }

  stars -= item.price;

  if (item.id === "broom") {
    hasBroom = true;
    hideGardenMessage();

    if (currentScreen === "garden") {
      prepareGarden();
    }
  } else {
    ownedFurniture.push(item.id);
  }

  if (!roomCleared && isRoomComplete()) {
    roomCleared = true;

    stars += FIRST_ROOM_REWARD;
    totalStars += FIRST_ROOM_REWARD;

    shopMessage = "ROOM CLEAR! +30 ★";
    updateHud();

    showRewardPopup(
      "ROOM CLEAR!",
      FIRST_ROOM_REWARD
    );
  } else {
    shopMessage = "THANK YOU!";
  }

  updateRoomFurniture();
  updateHud();
}

/* ==========================================
   EVOLVE
========================================== */

function canEvolve() {
  return (
    !isEvolved &&
    stars >= EVOLVE_TOTAL_STARS &&
    isRoomComplete() &&
    gardenCleared &&
    hasPlayedMinigame
  );
}

const EVOLVE_NAMES = [
  "SION", "RIKU", "YUSHI",
  "JAEHEE", "RYO", "SAKUYA"
];

const EVOLVE_CHARACTERS = {
  SION: {
    name: "시오닝",
    image: "evolve-sion.png"
  },
  RIKU: {
    name: "쿠리",
    image: "evolve-riku.png"
  },
  YUSHI: {
    name: "버블냥",
    image: "evolve-yushi.png"
  },
  JAEHEE: {
    name: "댕트리버",
    image: "evolve-jaehee.png"
  },
  RYO: {
    name: "룐룐",
    image: "evolve-ryo.png"
  },
  SAKUYA: {
    name: "팡",
    image: "evolve-sakuya.png"
  }
};

const EVOLVE_IMAGE_ROOT = "assets/images/evolve/";


const EVOLVE_DOWNLOAD_POPUP =
  EVOLVE_IMAGE_ROOT + "evolve-download-popup.png";

const EVOLVE_TRY_AGAIN_POPUP =
  EVOLVE_IMAGE_ROOT + "evolve-try-again.png";


let evolveDownloadButton = null;

/* ==========================================
   EVOLVE DOWNLOAD BUTTON
========================================== */

function ensureEvolveDownloadButton() {
  if (evolveDownloadButton) return;

  evolveDownloadButton = document.createElement("button");
  evolveDownloadButton.type = "button";
  evolveDownloadButton.id = "evolveDownloadButton";
  evolveDownloadButton.setAttribute(
    "aria-label",
    "download evolution image"
  );

  Object.assign(evolveDownloadButton.style, {
    position: "absolute",
    left: "50%",
    top: "2.1%",
    transform: "translateX(-50%)",
    width: "42px",
    height: "42px",
    padding: "0",
    border: "none",
    background: "transparent",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    zIndex: "9999"
  });

  evolveDownloadButton.innerHTML = `
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path fill="#FFFFFF" d="M12 3a1 1 0 0 1 1 1v8.17l2.59-2.58a1 1 0 1 1 1.41 1.41l-4.3 4.3a1 1 0 0 1-1.4 0l-4.3-4.3a1 1 0 1 1 1.41-1.41L11 12.17V4a1 1 0 0 1 1-1Z"/>
      <path fill="#FFFFFF" d="M5 17a1 1 0 0 1 1 1v1h12v-1a1 1 0 1 1 2 0v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z"/>
    </svg>
  `;

  evolveDownloadButton.addEventListener(
    "click",
    downloadEvolutionCard
  );

  (siteWrap || document.body).appendChild(
    evolveDownloadButton
  );
}

function updateEvolveDownloadButton() {
  if (evolveDownloadButton) {
    evolveDownloadButton.style.display = "none";
  }
}


function downloadEvolutionCard() {
  const character = EVOLVE_CHARACTERS[evolveName];
  if (!character) return;

  const SIZE = 1080;

  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.imageSmoothingEnabled = false;

  // 배경과 캐릭터 이미지 불러오기
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () => reject(
        new Error("이미지를 찾을 수 없습니다: " + src)
      );

      image.src = src;
    });
  }

  return Promise.all([
    loadImage(
      EVOLVE_IMAGE_ROOT + "evolve-card-template.png"
    ),
    loadImage(
      EVOLVE_IMAGE_ROOT + character.image
    )
  ])
    .then(async ([bg, ch]) => {
      // 1. JPG 배경
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, SIZE, SIZE);

      ctx.drawImage(bg, 0, 0, SIZE, SIZE);

      // 2. 캐릭터 이미지
      // 원본 비율을 유지하며 중앙에 배치
      const area = {
        x: 190,
        y: 205,
        width: 700,
        height: 660
      };

      const scale = Math.min(
        area.width / ch.naturalWidth,
        area.height / ch.naturalHeight
      );

      const drawWidth = ch.naturalWidth * scale;
      const drawHeight = ch.naturalHeight * scale;

      const drawX =
        area.x + (area.width - drawWidth) / 2;

      const drawY =
        area.y + (area.height - drawHeight) / 2;

      ctx.drawImage(
        ch,
        drawX,
        drawY,
        drawWidth,
        drawHeight
      );

      // 3. 폰트 준비
      try {
        await document.fonts.load(
          '52px "WichuKorean"'
        );
      } catch (_) {}

      // 4. 닉네임
      const nickname = playerName || "";

      ctx.fillStyle = "#211815";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let fontSize = 52;

      function setNicknameFont() {
        ctx.font =
          `bold ${fontSize}px "WichuKorean", "WichuPixel", sans-serif`;
      }

      setNicknameFont();

      // 긴 닉네임도 하단 이름표를 벗어나지 않게
      while (
        fontSize > 24 &&
        ctx.measureText(nickname).width > 580
      ) {
        fontSize -= 2;
        setNicknameFont();
      }

      
ctx.fillText(
  nickname,
  580 * factor,
  845 * factor,
  290 * factor
);


      // 5. JPG 다운로드
      const link = document.createElement("a");

      const safeName = nickname
        .replace(/[\\/:*?"<>|]/g, "_") || "WICHU";

      link.download = `${safeName}_WISH_COME_TRUE.jpg`;

      link.href = canvas.toDataURL(
        "image/jpeg",
        0.96
      );

      document.body.appendChild(link);
      link.click();
      link.remove();
    })
    .catch(error => {
      console.error(
        "EVOLVE JPG 다운로드 오류:",
        error
      );

      alert("이미지를 저장하지 못했어요.");
    });
}


/* ==========================================
   EVOLVE IMAGE STAGE
========================================== */

function makeEvolveStage(
  imageName,
  { fit = "contain", bg = "transparent" } = {}
) {
  const stage = document.createElement("div");
  stage.className = "v7-evolve-stage";

  Object.assign(stage.style, {
    position: "relative",
    width: "100%",
    height: "100%",
    aspectRatio: "1 / 1",
    maxWidth: "100%",
    margin: "auto",
    padding: "0",
    background: bg,
    overflow: "hidden"
  });

  const image = document.createElement("img");
  image.src = EVOLVE_IMAGE_ROOT + imageName;
  image.alt = "";
  image.draggable = false;

  Object.assign(image.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    objectFit: fit,
    objectPosition: "center center",
    imageRendering: "pixelated",
    pointerEvents: "none"
  });

  stage.appendChild(image);

  return stage;
}

function chooseEvolution() {
  let recent = [];

  try {
    const saved = JSON.parse(
      localStorage.getItem("wichu-recent-evolve") || "[]"
    );

    if (Array.isArray(saved)) {
      recent = saved;
    }
  } catch (_) {}

  let available = EVOLVE_NAMES.filter(
    name => !recent.includes(name)
  );

  if (!available.length) {
    available = [...EVOLVE_NAMES];
  }

  const chosen = available[
    Math.floor(Math.random() * available.length)
  ];

  try {
    localStorage.setItem(
      "wichu-recent-evolve",
      JSON.stringify([...recent, chosen].slice(-2))
    );
  } catch (_) {}

  return chosen;
}

function makeEvolveButton(text, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "v7-selectable";
  button.setAttribute("aria-label", text);

  Object.assign(button.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    margin: "0",
    padding: "0",
    border: "none",
    background: "transparent",
    opacity: "0",
    cursor: "pointer",
    zIndex: "5"
  });

  button.addEventListener("click", action);

  return button;
}

/* ==========================================
   MENU BUTTON
========================================== */

function makeButton({
  label = "",
  img = "",
  sub = "",
  kind = "action",
  action = () => {}
} = {}) {
  const button = document.createElement("button");

  button.type = "button";
  button.className =
    "v7-" + kind + " v7-selectable";

  if (img) {
    const image = document.createElement("img");
    image.src = IMAGE_ROOT + img;
    image.alt = "";
    button.appendChild(image);
  }

  if (label) {
    const span = document.createElement("span");
    span.textContent = label;
    button.appendChild(span);
  }

  if (sub) {
    const small = document.createElement("small");
    small.textContent = sub;
    button.appendChild(small);
  }

  button.addEventListener("click", action);

  return button;
}

function closeMenu() {
  menuPanel.hidden = true;

  menuButton.setAttribute(
    "aria-expanded",
    "false"
  );

  inoutButton.disabled = false;
  activeGame = null;
  confirmItem = null;

  if (currentScreen === "garden") {
    updateBroomHint();
  }

  updateEvolveDownloadButton();
}

function openPage(page) {
  panelPage = page;
  selection = 0;
  confirmItem = null;
  shopMessage = "";

  renderPanel();
}

function toggleMenu() {
  if (
    !["room", "garden"].includes(currentScreen) ||
    activeGame
  ) return;

  if (!menuPanel.hidden) {
    closeMenu();
    return;
  }

  stopDrag();

  menuPanel.hidden = false;

  menuButton.setAttribute(
    "aria-expanded",
    "true"
  );

  inoutButton.disabled = true;

  openPage("menu");
}

/* ==========================================
   MENU PAGES
========================================== */

function addPanelPage(title, items, status = "") {
  const heading = document.createElement("div");
  heading.className = "v7-title";
  heading.textContent = title;

  const options = document.createElement("div");
  options.className = "v7-options";

  items.forEach(item => {
    options.append(
      makeButton({
        label: item.label,
        img: item.img || "",
        sub: item.sub || "",
        kind: "action",
        action: item.action
      })
    );
  });

  panelContent.append(heading, options);

  if (status) {
    const text = document.createElement("div");
    text.className = "v7-status";
    text.textContent = status;
    panelContent.append(text);
  }
}

function renderMainMenu() {
  const main = document.createElement("div");
  main.className = "v7-main";

  if (canEvolve()) {
    main.classList.add("unlocked");
  }

  const top = document.createElement("div");
  top.className = "v7-top";

  top.append(
    makeButton({
      label: "SHOP",
      img: "ui/ui-shop.png",
      kind: "tile",
      action: () => openPage("shop")
    }),
    makeButton({
      label: "GAME",
      img: "ui/ui-minigame.png",
      kind: "tile",
      action: () => openPage("games")
    })
  );

  main.appendChild(top);

  if (canEvolve()) {
    const slot = document.createElement("div");
    slot.className = "v7-evolve-slot";
    slot.style.transform = "translateY(-6px)";

    const evolveButton = makeButton({
      label: "EVOLVE",
      img: "ui/ui-evolve.png",
      kind: "tile",
      action: () => openPage("evolve")
    });

    const label = evolveButton.querySelector("span");

    if (label) {
      label.style.transform = "translateY(-3px)";
    }

    slot.appendChild(evolveButton);
    main.appendChild(slot);
  } else {
    main.appendChild(
      makeButton({
        label: "BACK",
        kind: "back",
        action: closeMenu
      })
    );
  }

  panelContent.appendChild(main);
}

function renderShop() {
  panelContent.classList.add("v7-shop-layout");

  const items = catalog.map(item => ({
    label: item.name,
    img: item.img,
    sub: owned(item)
      ? "완료"
      : "★ " + item.price,

    action: () => {
      if (owned(item)) {
        shopMessage = "완료";
        renderPanel();
        return;
      }

      confirmItem = item;
      panelPage = "confirm";
      selection = 0;
      renderPanel();
    }
  }));

  items.push({
    label: "BACK",
    action: () => openPage("menu")
  });

  addPanelPage("", items, "");
}

function renderConfirm() {
  const item = confirmItem;

  if (!item) {
    openPage("shop");
    return;
  }

  addPanelPage(
    "BUY " + item.name + "?",
    [
      {
        label: "BUY",
        action: () => {
          buyItem(item);

          confirmItem = null;
          panelPage = "shop";
          selection = 0;

          renderPanel();
        }
      },
      {
        label: "CANCEL",
        action: () => openPage("shop")
      }
    ],
    "★ " + item.price
  );
}

/* ==========================================
   MINIGAME MENU
========================================== */

function launchMinigame(name, fn) {
  if (typeof fn !== "function") {
    console.error(name + " 실행 함수가 없습니다.");
    return;
  }

  activeGame = name;
  fn();
}

function renderGames() {
  addPanelPage("GAME", [
    {
      label: "CATCH THE WISH",
      action: () => launchMinigame(
        "CATCH THE WISH",
        window.startCatchTheWish
      )
    },
    {
      label: "WISH BEAT",
      action: () => launchMinigame(
        "WISH BEAT",
        window.startWishBeat
      )
    },
    {
      label: "BACK",
      action: () => openPage("menu")
    }
  ]);
}

/* ==========================================
   TEST MENU
========================================== */

function renderGameTest() {
  const items = [];

  if (TEST_MODE) {
    items.push(
      {
        label: "TEST SUCCESS",
        action: () => finishMinigame(true, 30)
      },
      {
        label: "TEST FAIL",
        action: () => finishMinigame(false, 0)
      },
      {
        label: "TEST EVOLVE",
        action: () => {
          testEvolveUnlock = true;
          activeGame = null;
          openPage("menu");
        }
      }
    );
  }

  items.push({
    label: "BACK",
    action: () => {
      activeGame = null;
      openPage("games");
    }
  });

  addPanelPage(
    activeGame || "GAME",
    items,
    TEST_MODE ? "TEST ONLY" : "GAME COMING SOON"
  );
}

/* ==========================================
   EVOLVE READY
========================================== */


function renderEvolve() {
  const stage = makeEvolveStage(
    "evolve-ready.png",
    { fit: "contain" }
  );

  // 디스플레이 영역 중심을 기준으로 배치
  panelContent.style.position = "relative";

  Object.assign(stage.style, {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: "100%",
    height: "100%",
    maxWidth: "none",
    aspectRatio: "1 / 1",
    margin: "0",
    padding: "0",
    transform: "translate(-50%, -50%)",
    overflow: "hidden"
  });

  const image = stage.querySelector("img");

  if (image) {
    Object.assign(image.style, {
      position: "absolute",
      left: "0",
      top: "0",
      width: "100%",
      height: "100%",
      transform: "none",
      objectFit: "contain",
      imageRendering: "pixelated"
    });
  }

  // 화면 안에 GO 글자를 추가하지 않음
  // 물리 B버튼으로 진화 시작
  stage.appendChild(
    makeEvolveButton("GO", startEvolution)
  );

  panelContent.appendChild(stage);
  selection = 0;
  updateSelection();
}

/* ==========================================
   EVOLVE ANIMATION
========================================== */


function startEvolution() {
  if (!EVOLVE_TEST_DIRECT && !canEvolve()) return;
  if (panelPage !== "evolve") return;


  evolveName = chooseEvolution();

  panelPage = "evolving";
  panelContent.replaceChildren();
  updateEvolveDownloadButton();

  const progressImages = [
    "evolve-progress-1.png",
    "evolve-progress-2.png",
    "evolve-progress-3.png"
  ];

  const stage = makeEvolveStage(
    progressImages[0],
    { fit: "contain" }
  );

  panelContent.appendChild(stage);

  const picture = stage.querySelector("img");

  Object.assign(picture.style, {
    width: "100%",
    height: "100%",
    objectFit: "contain",
    objectPosition: "center center",
    imageRendering: "pixelated"
  });

  progressImages.forEach(fileName => {
    const preload = new Image();
    preload.src = EVOLVE_IMAGE_ROOT + fileName;
  });

  let frame = 0;

  const animation = setInterval(() => {
    if (panelPage !== "evolving") {
      clearInterval(animation);
      return;
    }

    frame = (frame + 1) % progressImages.length;
    picture.src =
      EVOLVE_IMAGE_ROOT + progressImages[frame];
  }, 220);

  setTimeout(() => {
    clearInterval(animation);

    if (panelPage !== "evolving") return;

    isEvolved = true;
    panelPage = "evolve-result";
    renderPanel();
  }, 3000);
}

/* ==========================================
   EVOLVE COMPLETE
========================================== */


/* ==========================================
   EVOLVE COMPLETE + POPUP FLOW
========================================== */

let evolveAwaitingNext = false;

function renderEvolveResult() {
  const character = EVOLVE_CHARACTERS[evolveName];

  if (!character) {
    console.error("진화 캐릭터 정보가 없습니다:", evolveName);
    return;
  }

  /* ======================================
     1. 최종 화면 전체 중앙 정렬
  ====================================== */

  const stage = makeEvolveStage(
    "evolve-complete.png",
    { fit: "contain" }
  );

  panelContent.style.position = "relative";

  Object.assign(stage.style, {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: "100%",
    height: "100%",
    maxWidth: "none",
    aspectRatio: "auto",
    margin: "0",
    padding: "0",
    transform: "translate(-50%, -50%)",
    overflow: "hidden"
  });

  /* ======================================
     2. 배경 검정 테두리 중앙 정렬
  ====================================== */

  const background = stage.querySelector("img");

  if (background) {
    Object.assign(background.style, {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: "100%",
      height: "100%",
      maxWidth: "none",
      transform: "translate(-50%, -50%) scale(1.04)",
      objectFit: "contain",
      objectPosition: "center",
      imageRendering: "pixelated",
      pointerEvents: "none",
      zIndex: "1"
    });
  }

  /* ======================================
     3. 캐릭터 중앙 정렬 + 크기 확대
  ====================================== */

  const characterImage = document.createElement("img");

  characterImage.src =
    EVOLVE_IMAGE_ROOT + character.image;

  characterImage.alt = character.name;
  characterImage.draggable = false;

  Object.assign(characterImage.style, {
    position: "absolute",
    left: "50%",
    top: "9%",
    width: "120%",
    height: "76%",
    maxWidth: "none",
    transform: "translateX(-50%)",
    objectFit: "contain",
    objectPosition: "center",
    imageRendering: "pixelated",
    pointerEvents: "none",
    zIndex: "2"
  });

  stage.appendChild(characterImage);

  /* ======================================
     4. 닉네임 이름표 중앙 정렬
  ====================================== */

  const nickname = document.createElement("div");

  nickname.textContent = playerName || "";

  Object.assign(nickname.style, {
    position: "absolute",
    left: "50%",
    top: "82%",
    width: "60%",
    height: "12%",
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0",
    padding: "0",
    background: "transparent",
    border: "none",
    color: "#211815",
    fontFamily:
      '"WichuPixel","WichuKorean",monospace',
    fontSize: "18px",
    fontWeight: "bold",
    lineHeight: "1",
    textAlign: "center",
    whiteSpace: "nowrap",
    overflow: "hidden",
    pointerEvents: "none",
    zIndex: "3"
  });

  stage.appendChild(nickname);
  panelContent.appendChild(stage);

  /* ======================================
     5. 기존 축하 팝업 + NEXT 기능 유지
  ====================================== */

  evolveAwaitingNext = false;

  showEvolveDialog(
    stage,
    character.name + "으로 진화!",
    [
      {
        label: "OK",
        color: "#F9D8E7",
        action: () => {
          evolveAwaitingNext = true;

          const nextButton = makeEvolveButton(
            "NEXT",
            () => {
              nextButton.remove();
              evolveAwaitingNext = false;
              showEvolveDownloadPrompt(stage);
            }
          );

          stage.appendChild(nextButton);
          selection = 0;
          updateSelection();
        }
      }
    ]
  );
}






/* ==========================================
   COMMON EVOLVE DIALOG
========================================== */

function showEvolveDialog(stage, message, choices) {
  // 기존 팝업 제거
  stage.querySelectorAll(".evolve-dialog-overlay")
    .forEach(node => node.remove());

  const overlay = document.createElement("div");
  overlay.className = "evolve-dialog-overlay";

  Object.assign(overlay.style, {
    position: "absolute",
    inset: "0",
    zIndex: "20",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    background: "rgba(0,0,0,0.28)"
  });

  const popup = document.createElement("div");

  
  Object.assign(popup.style, {
    width: "96%",
    minHeight: "70%",
    padding: "24px 14px",
    boxSizing: "border-box",
    background: "#FFF9FC",
    border: "3px solid #211815",
    borderRadius: "18px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "24px"
  });


  const title = document.createElement("div");
  title.textContent = message;

  Object.assign(title.style, {
    width: "100%",
    fontFamily:
      '"WichuKorean",Arial,sans-serif',
    fontSize: "15px",
    fontWeight: "400",
    lineHeight: "1.5",
    textAlign: "center",
    color: "#211815",
    wordBreak: "keep-all"
  });

  const buttons = document.createElement("div");

  Object.assign(buttons.style, {
    display: "flex",
    justifyContent: "center",
    gap: "12px",
    width: "100%"
  });

  choices.forEach(choice => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "v7-selectable";
    button.textContent = choice.label;

    Object.assign(button.style, {
      minWidth: choices.length === 1 ? "110px" : "43%",
      minHeight: "42px",
      padding: "9px 12px",
      border: "2px solid #211815",
      borderRadius: "999px",
      background: choice.color || "#F9D8E7",
      color: "#211815",
      fontFamily:
        '"WichuPixel","WichuKorean",monospace',
      fontSize: "15px",
      fontWeight: "bold",
      cursor: "pointer"
    });

    button.addEventListener("click", () => {
      overlay.remove();
      choice.action();
    });

    buttons.appendChild(button);
  });

  popup.append(title, buttons);
  overlay.appendChild(popup);
  stage.appendChild(overlay);

  selection = 0;
  updateSelection();
}

/* ==========================================
   DOWNLOAD YES / NO
========================================== */

function showEvolveDownloadPrompt(stage) {
  showEvolveDialog(
    stage,
    "최종 캐릭터를 다운받으시겠습니까?",
    [
      {
        label: "YES",
        color: "#F7D8E7",
        action: () => {
          // JPG 다운로드를 시작한 뒤 TRY AGAIN 표시
          Promise.resolve(downloadEvolutionCard())
            .catch(error => {
              console.error("다운로드 오류:", error);
            })
            .finally(showTryAgainPrompt);
        }
      },
      {
        label: "NO",
        color: "#FFF1B9",
        action: showTryAgainPrompt
      }
    ]
  );
}

/* ==========================================
   TRY AGAIN SCREEN
========================================== */

function showTryAgainPrompt() {
  document.getElementById("wichuTryAgain")?.remove();

  const overlay = document.createElement("div");
  overlay.id = "wichuTryAgain";

  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "100000",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(208,244,210,0.97)",
    fontFamily:
      '"WichuPixel","WichuKorean",monospace'
  });

  const panel = document.createElement("div");

  Object.assign(panel.style, {
    width: "min(410px,82vw)",
    minHeight: "245px",
    boxSizing: "border-box",
    background: "#FFFDF1",
    border: "2px solid #E8E5D9",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "36px",
    padding: "35px 22px"
  });

  const heading = document.createElement("div");
  heading.textContent = "TRY AGAIN?";

  Object.assign(heading.style, {
    color: "#ECA4C8",
    fontSize: "clamp(20px,4vw,28px)",
    fontWeight: "bold",
    textAlign: "center"
  });

  const buttons = document.createElement("div");

  Object.assign(buttons.style, {
    display: "flex",
    justifyContent: "center",
    gap: "50px",
    width: "100%"
  });

  function choice(label, color, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;

    Object.assign(button.style, {
      width: "100px",
      minHeight: "40px",
      border: "none",
      borderRadius: "999px",
      background: color,
      color: "#FFFFFF",
      fontFamily: "inherit",
      fontSize: "18px",
      fontWeight: "bold",
      cursor: "pointer"
    });

    button.addEventListener("click", () => {
      overlay.remove();
      action();
    });

    return button;
  }

  buttons.append(
    choice("YES", "#F5C6DC", restartWichuGame),
    choice("NO", "#FFF0AD", () => {
      // 재플레이하지 않고 완성된 진화 화면 유지
      // 필요하면 이후 별도 엔딩 화면으로 교체 가능
    })
  );

  panel.append(heading, buttons);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
}

/* ==========================================
   RESTART — NAME SCREEN
========================================== */

function restartWichuGame() {
  // 진행 상태 초기화
  stars = START_STARS;
  totalStars = 0;

  ownedFurniture = ["drawer"];
  hasBroom = false;
  cleanedPoopCount = 0;

  gardenCleared = false;
  roomCleared = false;
  hasPlayedMinigame = false;

  isEvolved = false;
  testEvolveUnlock = false;
  evolveName = "";

  activeGame = null;
  panelPage = "menu";
  selection = 0;
  confirmItem = null;
  shopMessage = "";

  // 닉네임 다시 입력
  playerName = "";
  nameStarted = false;
  wichuNameInput.value = "";
  startButton.disabled = false;

  // 하트똥 초기화
  poops.splice(0);
  nextPoopId = 1;
  poopLayer.replaceChildren();

  gardenBroom.hidden = true;
  hasTouchedBroom = false;
  broomHint.hidden = true;

  // 메시지 초기화
  clearTimeout(greetingTimer);
  clearTimeout(messageTimer);
  clearTimeout(roomMessageTimer);

  wichuGreeting.hidden = true;
  gardenMessage.hidden = true;

  if (roomMessage) {
    roomMessage.hidden = true;
  }

  document.getElementById("rewardPopup")?.remove();
  document.getElementById("notEnoughStarsPopup")?.remove();

  // 화면 복원
  menuPanel.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
  inoutButton.disabled = false;

  roomScreen.hidden = true;
  gardenScreen.hidden = true;
  gameHud.hidden = true;
  sceneLoading.hidden = true;

  updateRoomFurniture();
  updateHud();
  updateEvolveDownloadButton();

  // 로딩/타이틀을 반복하지 않고 이름 입력으로 이동
  showNameScreen();
}


/* ==========================================
   RENDER MENU
========================================== */

function renderPanel() {
  panelContent.replaceChildren();
  panelContent.classList.remove("v7-shop-layout");

  switch (panelPage) {
    case "menu":
      renderMainMenu();
      break;

    case "shop":
      renderShop();
      break;

    case "confirm":
      renderConfirm();
      break;

    case "games":
      renderGames();
      break;

    case "game":
      renderGameTest();
      break;

    case "evolve":
      renderEvolve();
      break;

    case "evolve-result":
      renderEvolveResult();
      break;

    default:
      panelPage = "menu";
      renderMainMenu();
  }

  updateSelection();
  updateEvolveDownloadButton();
}

/* ==========================================
   MENU A / B / C NAVIGATION
========================================== */

function selectableButtons() {
  return [
    ...panelContent.querySelectorAll(".v7-selectable")
  ];
}

function updateSelection() {
  const buttons = selectableButtons();
  if (!buttons.length) return;

  selection =
    ((selection % buttons.length) +
      buttons.length) % buttons.length;

  buttons.forEach((button, index) => {
    button.classList.toggle(
      "v7-selected",
      index === selection
    );
  });
}

function moveSelection(delta) {
  if (menuPanel.hidden || activeGame) return;

  selection += delta;
  updateSelection();
}

function confirmSelection() {
  if (menuPanel.hidden) return;

  const buttons = selectableButtons();

  if (buttons[selection]) {
    buttons[selection].click();
  }
}

function goBackMenu() {
  if (menuPanel.hidden) return;

  if (
    panelPage === "evolve" ||
    panelPage === "evolving" ||
    panelPage === "evolve-result"
  ) {
    return;
  }

  switch (panelPage) {
    case "menu":
      if (!canEvolve()) {
        closeMenu();
      }
      break;

    case "shop":
    case "games":
      openPage("menu");
      break;

    case "confirm":
      openPage("shop");
      break;

    case "game":
      activeGame = null;
      openPage("games");
      break;

    default:
      openPage("menu");
  }
}

/* ==========================================
   ROOM / GARDEN WICHU MOVEMENT
========================================== */

const roomCharacter =
  roomScreen.querySelector(".room-character");

const gardenCharacter =
  gardenScreen.querySelector(".garden-character");

const CHARACTER_STEP_PERCENT = 5;

function moveWichuInScene(direction) {
  if (activeGame || !menuPanel.hidden) return;

  if (
    !["room", "garden"].includes(currentScreen)
  ) return;

  const scene =
    currentScreen === "room"
      ? roomScreen
      : gardenScreen;

  const character =
    currentScreen === "room"
      ? roomCharacter
      : gardenCharacter;

  if (!character) return;

  const sceneRect =
    scene.getBoundingClientRect();

  const charRect =
    character.getBoundingClientRect();

  if (
    sceneRect.width <= 0 ||
    charRect.width <= 0
  ) return;

  const currentLeft =
    (charRect.left - sceneRect.left) /
    sceneRect.width * 100;

  const widthPercent =
    charRect.width / sceneRect.width * 100;

  const nextLeft = Math.max(
    0,
    Math.min(
      100 - widthPercent,
      currentLeft +
        direction * CHARACTER_STEP_PERCENT
    )
  );

  character.style.left = nextLeft + "%";
}

/* ==========================================
   MOUSE MENU SELECTION
========================================== */

panelContent.addEventListener(
  "pointerover",
  event => {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest(
      ".v7-selectable"
    );

    if (
      !button ||
      !panelContent.contains(button)
    ) return;

    const index =
      selectableButtons().indexOf(button);

    if (
      index >= 0 &&
      index !== selection
    ) {
      selection = index;
      updateSelection();
    }
  }
);

/* ==========================================
   PHYSICAL BUTTON A
========================================== */

buttonA.addEventListener("click", () => {
  if (activeGame) return;

  if (
    !menuPanel.hidden &&
    ["evolve", "evolving", "evolve-result"].includes(panelPage)
  ) {
    return;
  }

  if (!menuPanel.hidden) {
    goBackMenu();
  } else {
    moveWichuInScene(-1);
  }
});

/* ==========================================
   PHYSICAL BUTTON B
========================================== */

buttonB.addEventListener("click", () => {
  if (activeGame) return;

  if (!menuPanel.hidden && panelPage === "evolving") {
    return;
  }

  if (menuPanel.hidden) {
    toggleMenu();
  } else {
    confirmSelection();
  }
});

/* ==========================================
   PHYSICAL BUTTON C
========================================== */

buttonC.addEventListener("click", () => {
  if (activeGame) return;

  if (
    !menuPanel.hidden &&
    ["evolve", "evolving", "evolve-result"].includes(panelPage)
  ) {
    return;
  }

  if (!menuPanel.hidden) {
    moveSelection(1);
  } else {
    moveWichuInScene(1);
  }
});

menuButton.addEventListener("click", toggleMenu);

/* ==========================================
   MINIGAME REWARD
========================================== */

function finishMinigame(success, reward = 0) {
  if (!activeGame) return;

  hasPlayedMinigame = true;

  const amount = success
    ? Math.max(
        0,
        Math.floor(Number(reward) || 0)
      )
    : 0;

  stars += amount;
  totalStars += amount;

  spawnAfterGame();

  closeMenu();
  updateHud();

  const message = success
    ? `SUCCESS! +${amount} ★`
    : "WISH AGAIN!";

  if (currentScreen === "garden") {
    showGardenMessage(message);

    if (!hasBroom && poops.length > 0) {
      setTimeout(() => {
        if (
          currentScreen === "garden" &&
          !hasBroom
        ) {
          showGardenMessage(
            "SHOP에서 빗자루를 구매해 줘!",
            BROOM_NOTICE_MS
          );
        }
      }, 2300);
    }
  } else {
    showRoomMessage(message);
  }

  console.log(
    "MINIGAME COMPLETE",
    {
      success,
      reward: amount,
      poops: poops.length
    }
  );
}

/* ==========================================
   INITIAL GAME SETUP
========================================== */

updateRoomFurniture();
poopLayer.replaceChildren();

gardenBroom.hidden = !hasBroom;
menuPanel.hidden = true;
gameHud.hidden = true;

console.log("MENU VERSION 12 READY");

startLoading();

/* ==========================================
   A / B / C BUTTON LABELS
========================================== */

function setupWichuButtonLabels() {
  const buttons = [
    buttonA,
    buttonB,
    buttonC
  ];

  if (buttons.some(button => !button)) return;

  const labels = buttons.map(button => {
    const existing = button.querySelector(
      ".wichu-button-label"
    );

    if (existing) {
      existing.remove();
    }

    button.style.position = "absolute";

    const label = document.createElement("span");
    label.className = "wichu-button-label";

    Object.assign(label.style, {
      position: "absolute",
      left: "50%",
      top: "calc(50% + 23px)",
      transform: "translate(-50%, -50%)",
      display: "block",
      width: "max-content",
      maxWidth: "none",
      margin: "0",
      padding: "0",
      lineHeight: "1",
      color: "#FFFFFF",
      fontFamily: "Arial, sans-serif",
      fontSize: "9px",
      fontWeight: "600",
      letterSpacing: "0",
      textAlign: "center",
      whiteSpace: "nowrap",
      pointerEvents: "none",
      userSelect: "none",
      zIndex: "3"
    });

    if (button.id === "buttonA") {
      label.style.left = "calc(50% - 4px)";
      label.style.top = "calc(50% + 20px)";
    }

    if (button.id === "buttonB") {
      label.style.left = "50%";
      label.style.top = "calc(50% + 20px)";
    }

    if (button.id === "buttonC") {
      label.style.left = "calc(50% + 4px)";
      label.style.top = "calc(50% + 20px)";
    }

    button.appendChild(label);

    return label;
  });

  function hasPause(root) {
    if (!root) return false;

    if (root.querySelector(".wichu-mini-pause")) {
      return true;
    }

    return [
      ...root.querySelectorAll("button")
    ].some(button =>
      button.textContent.trim() === "CONTINUE"
    );
  }

  function updateLabels() {
    const visible =
      currentScreen === "room" ||
      currentScreen === "garden";

    const catchRoot =
      document.querySelector(".ctw-root");

    const beatRoot =
      document.querySelector(".wb-root");

    let words = [
      "← MOVE",
      "MENU",
      "MOVE →"
    ];

    /* CATCH THE WISH */

    if (catchRoot) {
      if (hasPause(catchRoot)) {
        words = ["BACK", "SELECT", "NEXT"];
      }

      else if (catchRoot.querySelector(".ctw-play")) {
        words = ["← MOVE", "PAUSE", "MOVE →"];
      }

      else if (
        catchRoot.querySelector(
          '.ctw-art-image[src*="ctw-start.png"]'
        )
      ) {
        words = ["BACK", "START", "—"];
      }

      else {
        words = ["BACK", "SELECT", "NEXT"];
      }
    }

    /* WISH BEAT */

    else if (beatRoot) {
      if (hasPause(beatRoot)) {
        words = ["—", "SELECT", "NEXT"];
      }

      else if (
        beatRoot.querySelector(".wb-score-screen") ||
        [
          ...beatRoot.querySelectorAll("button")
        ].some(button =>
          button.textContent.trim() === "B - NEXT"
        )
      ) {
        words = ["—", "NEXT", "—"];
      }

      else if (
        beatRoot.querySelector(
          '.wb-art-image[src*="wb-success.png"],' +
          '.wb-art-image[src*="wb-fail.png"]'
        )
      ) {
        words = ["—", "SELECT", "NEXT"];
      }

      else if (
        beatRoot.querySelector(
          '.wb-art-image[src*="wb-start.png"]'
        )
      ) {
        words = ["BACK", "START", "—"];
      }

      else if (
        beatRoot.querySelector(
          '.wb-art-image[src*="wb-select.png"]'
        )
      ) {
        words = ["BACK", "SELECT", "NEXT"];
      }

      else if (beatRoot.querySelector(".wb-play")) {
        words = ["—", "PAUSE", "—"];
      }

      else {
        words = ["—", "—", "—"];
      }
    }

    /* MENU / SHOP / GAME / EVOLVE */

    else if (!menuPanel.hidden) {
      if (panelPage === "evolve") {
        words = ["—", "GO", "—"];
      }

      else if (panelPage === "evolving") {
        words = ["—", "—", "—"];
      }

      else if (panelPage === "evolve-result") {
  words = [
    "",
    evolveAwaitingNext ? "NEXT" : "OK",
    ""
  ];
}

      else if (panelPage === "menu" && canEvolve()) {
        words = ["—", "SELECT", "NEXT"];
      }

      else {
        words = ["BACK", "SELECT", "NEXT"];
      }
    }

    labels.forEach((label, index) => {
      label.textContent =
        words[index] === "—"
          ? ""
          : words[index];

      label.style.display =
        visible ? "block" : "none";
    });
  }

  const observer = new MutationObserver(updateLabels);

  const screen =
    document.getElementById("screenArea");

  if (screen) {
    observer.observe(screen, {
      childList: true,
      subtree: true
    });
  }

  observer.observe(menuPanel, {
    childList: true,
    attributes: true,
    attributeFilter: ["hidden"]
  });

  observer.observe(gameHud, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  observer.observe(roomScreen, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  observer.observe(gardenScreen, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  buttons.forEach(button => {
    button.addEventListener("click", () => {
      requestAnimationFrame(updateLabels);
    });
  });

  updateLabels();
}

setupWichuButtonLabels();


/* ==========================================
   EVOLVE TEST SHORTCUT
   ALT + SHIFT + E
========================================== */

document.addEventListener("keydown", event => {
  if (!TEST_MODE) return;

  if (
    !event.altKey ||
    !event.shiftKey ||
    event.code !== "KeyE"
  ) return;

  if (
    currentScreen !== "room" &&
    currentScreen !== "garden"
  ) return;

  event.preventDefault();

  // 미니게임 진행 중에는 작동하지 않음
  if (activeGame) return;

  // 진화 테스트 화면 열기
  menuPanel.hidden = false;
  menuButton.setAttribute("aria-expanded", "true");
  inoutButton.disabled = true;

  openPage("evolve");

  console.log("EVOLVE TEST MODE START");
});


/* ==========================================
   EVOLVE POPUP + PNG DOWNLOAD FIX
========================================== */

(() => {
  const IMAGE_DIR = "assets/images/evolve/";

  const DOWNLOAD_POPUP_IMAGE =
    IMAGE_DIR + "evolve-download-popup.png";

  const AGAIN_POPUP_IMAGE =
    IMAGE_DIR + "evolve-try-again.png";

  const DOWNLOAD_TEMPLATE_IMAGE =
    IMAGE_DIR + "wichu_download_template_exact.png";

  let activePopup = null;

  /* ======================================
     IMAGE POPUP
  ====================================== */

  function openImagePopup(imagePath, actions, options = {}) {
    if (activePopup) activePopup.close();

    const fullscreen = Boolean(options.fullscreen);
    const host = document.body;

    if (!host) {
      console.error("팝업을 표시할 화면이 없습니다.");
      return;
    }

    const overlay = document.createElement("div");
    overlay.className = "wichu-evolve-image-popup";

    Object.assign(overlay.style, {
      position: "fixed",
inset: "0",
zIndex: "100000",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: fullscreen
        ? "rgba(208,244,210,0.97)"
        : "rgba(0,0,0,0.16)"
    });

    const frame = document.createElement("div");

    Object.assign(frame.style, {
      position: "relative",
      width: options.popupWidth || (
  fullscreen
    ? "min(960px, 85vw)"
    : "min(550px, 94vw, 144vh)"
),

maxHeight: fullscreen ? "85vh" : "90vh",
      aspectRatio: "8 / 5",
      flex: "none"
    });

    const art = document.createElement("img");
    art.src = imagePath;
    art.alt = options.alt || "";
    art.draggable = false;

    Object.assign(art.style, {
      display: "block",
      width: "100%",
      height: "100%",
      objectFit: "fill",
      imageRendering: "pixelated",
      pointerEvents: "none"
    });

    art.onerror = () => {
      console.error("팝업 이미지 오류:", imagePath);
      art.alt = "팝업 이미지를 찾을 수 없습니다.";
    };

    frame.appendChild(art);

    let selected = 0;
    let busy = false;
    const choices = [];

    // 네가 보내준 960x600 이미지 기준
    const zones = [
      {
        left: "16.7%",
        top: "63.5%",
        width: "23%",
        height: "14%"
      },
      {
        left: "61.2%",
        top: "63.5%",
        width: "23%",
        height: "14%"
      }
    ];

    const popup = {
      overlay,

      close() {
        overlay.remove();

        if (activePopup === popup) {
          activePopup = null;
        }
      },

      select(index) {
        if (!overlay.isConnected) return;

        selected = Math.max(
          0,
          Math.min(actions.length - 1, index)
        );

        // 검정색 선택 테두리 제거
        choices.forEach(button => {
          button.style.outline = "none";
          button.style.boxShadow = "none";
        });
      },

      async confirm(index = selected) {

        if (busy || !overlay.isConnected) return;

        selected = index;
        busy = true;

        try {
          await actions[selected]();
        } catch (error) {
          console.error("진화 팝업 실행 오류:", error);

          alert(
            "이미지를 저장하지 못했어요. " +
            "파일 경로와 접속 주소를 확인해 주세요."
          );
        } finally {
          busy = false;
        }
      }
    };

    actions.forEach((_, i) => {
      const hit = document.createElement("button");

      hit.type = "button";
      hit.setAttribute(
        "aria-label",
        i === 0 ? "YES" : "NO"
      );

      Object.assign(hit.style, {
        position: "absolute",
        ...zones[i],
        padding: "0",
        margin: "0",
        border: "none",
        background: "transparent",
        cursor: "pointer",
        borderRadius: "999px",
        boxSizing: "border-box"
      });

      hit.addEventListener("click", () => {
        popup.confirm(i);
      });

      choices.push(hit);
      frame.appendChild(hit);
    });

    overlay.appendChild(frame);
    host.appendChild(overlay);

    activePopup = popup;
    popup.select(0);
  }

  /* ======================================
     A / B / C BUTTON CONTROL
  ====================================== */

  buttonA.addEventListener("click", event => {
    if (!activePopup) return;

    event.stopImmediatePropagation();
    activePopup.select(0);
  }, true);

  buttonC.addEventListener("click", event => {
    if (!activePopup) return;

    event.stopImmediatePropagation();
    activePopup.select(1);
  }, true);

  buttonB.addEventListener("click", event => {
    if (!activePopup) return;

    event.stopImmediatePropagation();
    activePopup.confirm();
  }, true);

  document.addEventListener("keydown", event => {
    if (!activePopup) return;

    if (["ArrowLeft", "a", "A"].includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      activePopup.select(0);
    }

    else if (["ArrowRight", "d", "D"].includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      activePopup.select(1);
    }

    else if (["Enter", " "].includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      activePopup.confirm();
    }
  }, true);

  /* ======================================
     IMAGE LOADER
  ====================================== */

  function loadImage(path) {
    return new Promise((resolve, reject) => {
      const img = new Image();

      img.onload = () => resolve(img);

      img.onerror = () => {
        reject(
          new Error("이미지 로드 실패: " + path)
        );
      };

      img.src = path;
    });
  }

  /* ======================================
     TRANSPARENT PNG DOWNLOAD
  ====================================== */

  downloadEvolutionCard = async function () {
    const character = EVOLVE_CHARACTERS[evolveName];

    if (!character) {
      throw new Error("진화 캐릭터를 찾을 수 없습니다.");
    }

    const [template, sprite] = await Promise.all([
      loadImage(DOWNLOAD_TEMPLATE_IMAGE),
      loadImage(IMAGE_DIR + character.image)
    ]);

    const canvas = document.createElement("canvas");

    canvas.width = template.naturalWidth;
    canvas.height = template.naturalHeight;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("캔버스를 만들 수 없습니다.");
    }

    // 배경 투명 유지
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    // 원본 다마고치 + WISH COME TRUE 프레임
    ctx.drawImage(template, 0, 0);

    // 1150x1368 템플릿의 캐릭터 영역
    const factor = canvas.width / 1150;

    const area = {
      x: 370 * factor,
      y: 472 * factor,
      w: 410 * factor,
      h: 300 * factor
    };

    const scale = Math.min(
      area.w / sprite.naturalWidth,
      area.h / sprite.naturalHeight
    );

    const w = sprite.naturalWidth * scale;
    const h = sprite.naturalHeight * scale;

    const x = area.x + (area.w - w) / 2;
    const y = area.y + (area.h - h) / 2;

    ctx.drawImage(sprite, x, y, w, h);

    // 닉네임
    try {
      await document.fonts.load(
        'bold 34px "WichuKorean"'
      );
    } catch (_) {}

    const nickname = String(playerName || "");

    ctx.fillStyle = "#211815";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    let fontSize = 34 * factor;

    do {
      ctx.font =
        `bold ${fontSize}px "WichuKorean", ` +
        `"WichuPixel", sans-serif`;

      if (
        ctx.measureText(nickname).width <= 290 * factor ||
        fontSize <= 18 * factor
      ) {
        break;
      }

      fontSize -= 2 * factor;
    } while (true);

    
    // 최종 PNG 이름표의 정확한 중앙
    
    // 이름표 내부의 실제 중심 좌표

    ctx.textAlign = "center";
ctx.textBaseline = "alphabetic";

    
    // 다운로드 PNG 닉네임 중앙 정렬
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(
      nickname,
      573 * factor,
      836 * factor,
      290 * factor
    );

    console.log("EVOLVE NAME FIX 573 836");

   




    // PNG로 다운로드
    const data = canvas.toDataURL("image/png");

    const anchor = document.createElement("a");

    anchor.href = data;

    const safeName =
      nickname.replace(/[\\/:*?"<>|]/g, "_") || "WICHU";

    anchor.download =
      `${safeName}_WISH_COME_TRUE.png`;

    document.body.appendChild(anchor);

    anchor.click();
    anchor.remove();
  };

  /* ======================================
     DOWNLOAD YES / NO
  ====================================== */

  showEvolveDownloadPrompt = function (stage) {
    openImagePopup(
      DOWNLOAD_POPUP_IMAGE,
      [
        // YES
        async () => {
          await downloadEvolutionCard();

          if (activePopup) activePopup.close();

          showTryAgainPrompt();
        },

        // NO
        () => {
          if (activePopup) activePopup.close();

          showTryAgainPrompt();
        }
      ],
      {
        stage,
        alt: "최종 캐릭터 다운로드 여부"
      }
    );
  };

  /* ======================================
     TRY AGAIN YES / NO
  ====================================== */

  
  /* ======================================
     TRY AGAIN YES / NO
     게임 화면 위에 큰 팝업으로 표시
  ====================================== */

  
  /* ======================================
     TRY AGAIN YES / NO
  ====================================== */

  showTryAgainPrompt = function () {
    openImagePopup(
      AGAIN_POPUP_IMAGE,
      [
        // YES: 닉네임 입력부터 다시 시작
        () => {
          if (activePopup) {
            activePopup.close();
          }

          restartWichuGame();
        },

        // NO: 진화 완료 화면 유지
        () => {
          if (activePopup) {
            activePopup.close();
          }
        }
      ],
      {
        fullscreen: false,
        stage: document.body,
        popupWidth: "min(700px, 92vw, 144vh)",
        alt: "TRY AGAIN?"
      }
    );
  };

})();



/* ==========================================
   WICHU WISH WATCH - HELP POPUP
   기존 script.js 맨 아래에 추가
========================================== */

(() => {
  "use strict";

  function initWichuHelp() {
    const device = document.getElementById("device");

    if (!device) return;
    if (document.getElementById("wichuHelpButton")) return;

    /* ======================================
       HELP 버튼 생성
    ====================================== */

    const helpButton = document.createElement("button");

    helpButton.id = "wichuHelpButton";
    helpButton.type = "button";
    helpButton.setAttribute("aria-label", "도움말 열기");
    helpButton.setAttribute("aria-expanded", "false");

    const helpIcon = document.createElement("img");

    // HELP 아이콘 경로
    helpIcon.src = "assets/ui/ui-help.png";

    // 기존 이미지 폴더에 들어 있는 경우
    helpIcon.onerror = () => {
      if (!helpIcon.dataset.fallback) {
        helpIcon.dataset.fallback = "1";
        helpIcon.src = "assets/images/ui/ui-help.png";
      }
    };

    helpIcon.alt = "";
    helpIcon.draggable = false;

    helpButton.appendChild(helpIcon);
    device.appendChild(helpButton);

    /* ======================================
       HELP 팝업 내용
    ====================================== */

    const overlay = document.createElement("div");

    overlay.id = "wichuHelpOverlay";
    overlay.style.display = "none";

    overlay.innerHTML = `
      <div class="wichu-help-panel"
           role="dialog"
           aria-modal="true"
           aria-labelledby="wichuHelpTitle">

        <button type="button"
                class="wichu-help-close"
                aria-label="도움말 닫기">×</button>

        <h2 id="wichuHelpTitle">HOW TO PLAY</h2>
        <p class="wichu-help-subtitle">추천 게임 방식</p>

        <div class="wichu-help-step">
          <strong>01. MENU(B버튼) → GAME</strong>
          <span>게임을 하고 별을 모은다!</span>
        </div>

        <div class="wichu-help-step">
          <strong>02. GARDEN</strong>
          <span>문을 클릭해 GARDEN으로 가서
          SHOP에서 구매한 빗자루로
          하트똥을 청소한다!</span>
        </div>

        <div class="wichu-help-step">
          <strong>03. ROOM</strong>
          <span>GAME을 하고 SHOP에서
          가구를 구매해 ROOM을 꾸민다!</span>
        </div>

        <div class="wichu-help-step">
          <strong>04. COLLECT STARS</strong>
          <span>GAME으로 누적 별 200개를 모은다!</span>
        </div>

        <div class="wichu-help-step">
          <strong>05. EVOLVE</strong>
          <span>방꾸미기, 청소, 게임을 완료하고
          MENU에 생긴 EVOLVE를 클릭!</span>
        </div>

        <div class="wichu-help-step">
          <strong>06. WISH COME TRUE!</strong>
          <span>나의 캐릭터를 다운로드하고
          친구들과 공유하자!</span>
        </div>

      </div>
    `;

    document.body.appendChild(overlay);

    const closeButton =
      overlay.querySelector(".wichu-help-close");

    /* ======================================
       열기 / 닫기
    ====================================== */

    function openHelp() {
      overlay.style.display = "flex";
      helpButton.setAttribute("aria-expanded", "true");
      closeButton.focus();
    }

    function closeHelp() {
      overlay.style.display = "none";
      helpButton.setAttribute("aria-expanded", "false");
      helpButton.focus();
    }

    helpButton.addEventListener("click", openHelp);

    closeButton.addEventListener("click", closeHelp);

    overlay.addEventListener("click", event => {
      if (event.target === overlay) {
        closeHelp();
      }
    });

    document.addEventListener("keydown", event => {
      if (overlay.style.display === "none") return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeHelp();
      } else if (event.key !== "Tab") {
        event.stopImmediatePropagation();
      }
    }, true);

    /* ======================================
       디자인 CSS 자동 추가
    ====================================== */

    const style = document.createElement("style");

    style.textContent = `
      #wichuHelpButton {
        position: absolute;
        left: 19%;
        top: 27%;
        width: 5.8%;
        aspect-ratio: 1 / 1;
        z-index: 200;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
      }

      #wichuHelpButton img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        image-rendering: pixelated;
      }

      #wichuHelpButton:hover {
        transform: scale(1.1);
      }

      #wichuHelpOverlay {
        position: fixed;
        inset: 0;
        z-index: 999999;
        justify-content: center;
        align-items: center;
        padding: 18px;
        background: rgba(33, 24, 21, 0.4);
      }

      .wichu-help-panel {
        position: relative;
        width: min(520px, 100%);
        max-height: 85vh;
        overflow-y: auto;
        box-sizing: border-box;
        padding: 26px 22px;
        background: #fff9fc;
        border: 3px solid #eeacc7;
        border-radius: 16px;
        box-shadow: 5px 5px 0 #f4d3e2;
        color: #211815;
        font-family: "WichuKorean",
                     "WichuPixel", monospace;
      }

      .wichu-help-panel h2 {
        margin: 0;
        text-align: center;
        font-family: "WichuPixel", monospace;
        font-size: 27px;
        color: #d992b1;
      }

      .wichu-help-subtitle {
        margin: 8px 0 20px;
        text-align: center;
        font-size: 14px;
        color: #b47d98;
      }

      .wichu-help-close {
        position: absolute;
        top: 10px;
        right: 13px;
        padding: 4px;
        border: none;
        background: transparent;
        font-family: "WichuPixel", monospace;
        font-size: 23px;
        color: #d992b1;
        cursor: pointer;
      }

      .wichu-help-step {
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding: 11px 13px;
        margin-bottom: 9px;
        background: #ffffff;
        border: 1px solid #f4d4e3;
        border-radius: 8px;
        line-height: 1.65;
      }

      .wichu-help-step strong {
        font-family: "WichuPixel",
                     "WichuKorean", monospace;
        font-size: 14px;
        color: #d992b1;
      }

      .wichu-help-step span {
        font-family: "WichuKorean",
                     "WichuPixel", monospace;
        font-size: 13px;
        color: #33282d;
        white-space: normal;
        word-break: keep-all;
      }

      @media (max-width: 500px) {
        .wichu-help-panel {
          padding: 25px 14px 16px;
        }

        .wichu-help-panel h2 {
          font-size: 22px;
        }

        .wichu-help-step strong {
          font-size: 12px;
        }

        .wichu-help-step span {
          font-size: 12px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initWichuHelp,
      { once: true }
    );
  } else {
    initWichuHelp();
  }
})();
