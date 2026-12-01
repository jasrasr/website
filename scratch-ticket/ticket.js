"use strict";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const mask = document.createElement("canvas");
mask.width = 96;
mask.height = 44;
const coverage = mask.getContext("2d", { willReadFrequently: true });
const message = document.querySelector(".message");
const messageTitle = message.querySelector("h2");
const messageBody = message.querySelector("p");
// Each message has a title, body, and optional link for the title.
const messages = [
  ["Follow the white rabbit.", "Stay curious. There’s more beneath the surface."],
  ["Signal found.", "One small clue can change the whole picture."],
  ["You found the glitch.", "Sometimes the unexpected route is the right one."],
  ["Exit unlocked.", "Explore more projects.", "../projects/"],
  ["Look closer.", "The ordinary is full of hidden doors."],
  ["Message decoded.", "Question the pattern. Then make your own."],
];
let currentMessage = -1;
const titleLink = document.createElement("a");
const overallRevealThreshold = 62;
const textRevealThreshold = 0.8;
const progress = document.querySelector("progress");
const percentLabel = document.querySelector("#percent");
const resetButton = document.querySelector("#reset");
const revealButton = document.querySelector("#reveal");
const announcement = document.querySelector("#announcement");
const glyphs = "01ABCDEFGHIJKLMNOPQRSTUVWXYZ<>[]{}#*+=?!";
let pointerId = null;
let previousPoint = null;
let progressFrame = 0;

function setProgress(percent) {
  progress.value = percent;
  percentLabel.textContent = percent + "% cleared";
}

function paintCover() {
  const columns = window.innerWidth < 600 ? 25 : 38;
  const rows = 17;
  const width = canvas.width / columns;
  const height = canvas.height / rows;
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#021008";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = "16px monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = column * width;
      const y = row * height;
      context.fillStyle = ["#082713", "#0a3316", "#061f0e"][(row + column * 7) % 3];
      context.fillRect(x, y, width - 1.5, height - 1.5);
      context.fillStyle = (row * 7 + column) % 5 ? "#27ae3f" : "#61f973";
      context.fillText(glyphs[(row * 13 + column * 7 + row * column) % glyphs.length], x + width / 2, y + height / 2);
    }
  }
  context.fillStyle = "#031109";
  context.fillRect(296, 181, 368, 80);
  context.font = columns === 25 ? "bold 52px monospace" : "bold 42px monospace";
  context.fillStyle = "#f3f7f2";
  context.fillText("SCRATCH HERE", 480, 221);
}

function reset() {
  cancelAnimationFrame(progressFrame);
  progressFrame = 0;
  pointerId = null;
  previousPoint = null;
  coverage.clearRect(0, 0, mask.width, mask.height);
  paintCover();
  // Draw from the other messages so a reset always changes the ticket.
  const hasPrevious = currentMessage >= 0;
  const choice = Math.floor(Math.random() * (messages.length - Number(hasPrevious)));
  currentMessage = hasPrevious && choice >= currentMessage ? choice + 1 : choice;
  const [title, body, url] = messages[currentMessage];
  titleLink.removeAttribute("href");
  titleLink.textContent = title;
  messageTitle.replaceChildren(url ? titleLink : title);
  messageBody.textContent = body;
  message.setAttribute("aria-hidden", "true");
  canvas.hidden = false;
  revealButton.disabled = false;
  setProgress(0);
}

function reveal() {
  cancelAnimationFrame(progressFrame);
  progressFrame = 0;
  pointerId = null;
  previousPoint = null;
  canvas.hidden = true;
  message.removeAttribute("aria-hidden");
  const url = messages[currentMessage][2];
  if (url) titleLink.href = url;
  if (document.activeElement === revealButton) {
    (url ? titleLink : resetButton).focus();
  }
  revealButton.disabled = true;
  setProgress(100);
  announcement.textContent = message.innerText;
}

function clearedFraction(x, y, width, height) {
  const pixels = coverage.getImageData(x, y, width, height).data;
  let cleared = 0;
  for (let index = 3; index < pixels.length; index += 4) {
    cleared += pixels[index] / 255;
  }
  return cleared / (width * height);
}

function textCleared(element, bounds) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const text = range.getBoundingClientRect();
  const x = Math.max(0, Math.floor((text.left - bounds.left) * mask.width / bounds.width));
  const y = Math.max(0, Math.floor((text.top - bounds.top) * mask.height / bounds.height));
  const right = Math.min(mask.width, Math.ceil((text.right - bounds.left) * mask.width / bounds.width));
  const bottom = Math.min(mask.height, Math.ceil((text.bottom - bounds.top) * mask.height / bounds.height));
  return clearedFraction(x, y, right - x, bottom - y) >= textRevealThreshold;
}

function updateProgress() {
  progressFrame = 0;
  const percent = Math.floor(clearedFraction(0, 0, mask.width, mask.height) * 100);
  if (percent >= overallRevealThreshold) {
    const bounds = canvas.getBoundingClientRect();
    if (textCleared(messageTitle, bounds) && textCleared(messageBody, bounds)) {
      reveal();
      return;
    }
  }
  setProgress(percent);
}

function brush(target, from, to, radius) {
  target.lineWidth = radius * 2;
  target.lineCap = "round";
  target.beginPath();
  target.moveTo(from.x, from.y);
  target.lineTo(to.x, to.y);
  target.stroke();
  target.beginPath();
  target.arc(to.x, to.y, radius, 0, Math.PI * 2);
  target.fill();
}

function scratch(event) {
  const bounds = canvas.getBoundingClientRect();
  const point = {
    x: (event.clientX - bounds.left) / bounds.width,
    y: (event.clientY - bounds.top) / bounds.height,
  };
  const from = previousPoint || point;
  const radius = event.pointerType === "touch" ? 57 : 48;
  context.globalCompositeOperation = "destination-out";
  brush(context, { x: from.x * canvas.width, y: from.y * canvas.height },
    { x: point.x * canvas.width, y: point.y * canvas.height }, radius);
  brush(coverage, { x: from.x * mask.width, y: from.y * mask.height },
    { x: point.x * mask.width, y: point.y * mask.height }, radius / 10);
  previousPoint = point;
  if (!progressFrame) progressFrame = requestAnimationFrame(updateProgress);
}

canvas.addEventListener("pointerdown", event => {
  if (pointerId !== null || event.button !== 0) return;
  pointerId = event.pointerId;
  canvas.setPointerCapture(pointerId);
  scratch(event);
});
canvas.addEventListener("pointermove", event => {
  if (pointerId === event.pointerId) scratch(event);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, event => {
    if (pointerId !== event.pointerId) return;
    pointerId = null;
    previousPoint = null;
  });
}
resetButton.addEventListener("click", () => {
  reset();
  announcement.textContent = "Ticket reset.";
});
revealButton.addEventListener("click", reveal);

const rain = document.querySelector(".code-rain");
for (let column = 0; column < 14; column++) {
  const stream = document.createElement("span");
  stream.style[column < 7 ? "left" : "right"] = (0.8 + (column % 7) * 1.32) + "%";
  stream.style.top = (-column * 17) + "px";
  stream.style.opacity = 0.27 + (column % 4) * 0.10;
  stream.textContent = Array.from({ length: 120 }, (_, row) =>
    glyphs[(column * 19 + row * 13 + row * column) % glyphs.length]).join("");
  rain.append(stream);
}
reset();
