const setup = document.querySelector("#setup");
const promptText = setup.querySelector("textarea");
const copyHint = setup.querySelector('[role="status"]');
const instructions = document.querySelector("#instructions");
const initialHint = instructions.textContent;
const copyButtons = document.querySelectorAll("[data-copy]");
let resetTimer;

// A fixed walkthrough of one possible policy. No user input or model calls.
const requests = document.querySelectorAll(".path-options button");
const checks = document.querySelectorAll(".path-result li span");
const guidance = document.querySelector(".path-result p");
const examples = [
  { outcomes: ["Match", "Match", "Match"], guidance: guidance.textContent },
  { outcomes: ["Match", "Match", "No match"], guidance: "Check the deployment target." },
  { outcomes: ["Match", "No match", "Skipped"], guidance: "No deployment instructions. The user asked for an explanation. The graph skips the target check." }
];
requests.forEach((request, index) => {
  request.addEventListener("click", () => {
    const example = examples[index];
    for (const button of requests) button.setAttribute("aria-pressed", String(button === request));
    checks.forEach((check, i) => {
      check.textContent = example.outcomes[i];
      check.classList.toggle("negative", check.textContent === "No match");
      check.classList.toggle("skipped", check.textContent === "Skipped");
    });
    guidance.textContent = example.guidance;
  });
});

for (const close of document.querySelectorAll(".close")) {
  close.addEventListener("click", () => close.closest("dialog").close());
}

document.querySelector(".preview").addEventListener("click", () => {
  copyHint.textContent = "";
  setup.showModal();
});

function showCopyState(copied) {
  for (const button of copyButtons) {
    button.classList.toggle("copied", copied);
    button.querySelector("span").textContent = copied ? "Prompt copied" : "Copy setup prompt";
  }
  instructions.textContent = copied ? "Now paste it into Codex, Claude Code or Antigravity in your project." : initialHint;
  copyHint.textContent = copied ? "Paste into Codex, Claude Code or Antigravity in your project." : "";
}

// Preview, clipboard, and manual selection always use the same text.
for (const button of copyButtons) {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(promptText.value);
    } catch {
      clearTimeout(resetTimer);
      showCopyState(false);
      if (!setup.open) setup.showModal();
      promptText.focus();
      promptText.select();
      copyHint.textContent = "Clipboard unavailable. Copy the selected text manually.";
      return;
    }
    clearTimeout(resetTimer);
    showCopyState(true);
    resetTimer = setTimeout(() => showCopyState(false), 4500);
  });
}

// The demo only runs while open. Each step can also be read at its own pace.
const demo = document.querySelector("#replay");
const steps = [...demo.querySelectorAll("[aria-pressed]")];
const frames = [...demo.querySelectorAll(".lesson-frame")];
const cues = frames.map((frame) => frame.querySelectorAll("[data-at]"));
const transport = demo.querySelector(".transport");
const timeline = demo.querySelector(".lesson-timeline div");
const scene = 10000;
const duration = scene * frames.length;
let elapsed = 0;
let timer = 0;

function show(time, playing = false) {
  elapsed = Math.min(time, duration);
  timeline.style.transform = `scaleX(${elapsed / duration})`;
  const index = Math.min(Math.floor(elapsed / scene), frames.length - 1);
  if (frames[index].hidden) {
    frames.forEach((frame, i) => {
      frame.hidden = i !== index;
      steps[i].setAttribute("aria-pressed", String(i === index));
    });
  }
  for (const cue of cues[index]) {
    cue.classList.toggle("waiting", playing && elapsed - index * scene < Number(cue.dataset.at) * 1000);
  }
}

function pause() {
  cancelAnimationFrame(timer);
  timer = 0;
  transport.textContent = "▶";
  transport.setAttribute("aria-label", elapsed >= duration ? "Replay demo" : elapsed ? "Resume demo" : "Play demo");
}

function play() {
  if (elapsed >= duration) show(0, true);
  const start = performance.now() - elapsed;
  transport.textContent = "Ⅱ";
  transport.setAttribute("aria-label", "Pause demo");
  const tick = (now) => {
    show(Math.max(0, now - start), true);
    if (elapsed >= duration) return pause();
    timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
}

document.querySelector(".watch").addEventListener("click", () => {
  const manual = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  show(0, !manual);
  demo.showModal();
  if (manual) pause();
  else play();
});

steps.forEach((step, index) => {
  step.addEventListener("click", () => {
    show(index * scene);
    pause();
  });
});
transport.addEventListener("click", () => timer ? pause() : play());
demo.addEventListener("close", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && demo.open) pause();
});
