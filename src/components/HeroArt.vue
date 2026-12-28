<template>
  <div class="hero-art" aria-hidden="true">
    <div class="hero-art__halo"></div>
    <svg class="hero-art__svg" viewBox="0 0 660 660" fill="none">
      <defs>
        <radialGradient id="haloEmerald" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(330 320) rotate(90) scale(280)">
          <stop stop-color="#1e9d75" stop-opacity="0.36" />
          <stop offset="0.55" stop-color="#0b4f3c" stop-opacity="0.16" />
          <stop offset="1" stop-color="#06150f" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="goldStroke" x1="100" y1="110" x2="560" y2="570" gradientUnits="userSpaceOnUse">
          <stop stop-color="#f6e0b5" />
          <stop offset="0.38" stop-color="#b78b4e" />
          <stop offset="0.7" stop-color="#e3bd7d" />
          <stop offset="1" stop-color="#84602e" />
        </linearGradient>
        <linearGradient id="gemBody" x1="230" y1="180" x2="425" y2="470" gradientUnits="userSpaceOnUse">
          <stop stop-color="#2bc090" />
          <stop offset="0.42" stop-color="#0f8565" />
          <stop offset="1" stop-color="#073e2f" />
        </linearGradient>
        <linearGradient id="gemLight" x1="240" y1="170" x2="400" y2="340" gradientUnits="userSpaceOnUse">
          <stop stop-color="#c5ffe9" stop-opacity="0.95" />
          <stop offset="0.55" stop-color="#67ddb5" stop-opacity="0.65" />
          <stop offset="1" stop-color="#148b69" stop-opacity="0.2" />
        </linearGradient>
        <linearGradient id="gemDeep" x1="270" y1="250" x2="340" y2="480" gradientUnits="userSpaceOnUse">
          <stop stop-color="#0a5c45" />
          <stop offset="1" stop-color="#021b13" />
        </linearGradient>
        <linearGradient id="gemSide" x1="180" y1="240" x2="290" y2="360" gradientUnits="userSpaceOnUse">
          <stop stop-color="#24ad83" stop-opacity="0.9" />
          <stop offset="1" stop-color="#07523d" stop-opacity="0.9" />
        </linearGradient>
        <filter id="softBlur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="30" />
        </filter>
        <filter id="gemShadow" x="-40%" y="-40%" width="180%" height="200%">
          <feDropShadow dx="0" dy="28" stdDeviation="22" flood-color="#010a07" flood-opacity="0.65" />
        </filter>
      </defs>

      <circle cx="330" cy="326" r="304" fill="url(#haloEmerald)" />
      <g class="hero-art__orbit hero-art__orbit--slow">
        <circle cx="330" cy="326" r="286" stroke="url(#goldStroke)" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="1 11" />
        <circle cx="330" cy="326" r="264" stroke="url(#goldStroke)" stroke-opacity="0.24" stroke-width="0.8" />
        <path d="M330 36v34M330 582v34M40 326h34M586 326h34" stroke="url(#goldStroke)" stroke-opacity="0.5" stroke-width="1" />
      </g>
      <g class="hero-art__orbit hero-art__orbit--reverse">
        <circle cx="330" cy="326" r="236" stroke="url(#goldStroke)" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="28 14 4 14" />
        <circle cx="330" cy="90" r="4.5" fill="#ecd194" />
        <circle cx="566" cy="326" r="3" fill="#ecd194" />
      </g>
      <g opacity="0.55">
        <path d="M330 78 374 244 500 198 424 326 500 454 374 408 330 574 286 408 160 454 236 326 160 198 286 244Z" stroke="url(#goldStroke)" stroke-opacity="0.15" stroke-width="0.8" />
      </g>
      <ellipse cx="330" cy="506" rx="152" ry="26" fill="#000" opacity="0.35" filter="url(#softBlur)" />

      <g class="hero-art__gem-float" filter="url(#gemShadow)">
        <path d="M244 182h172l72 85L330 500 172 267Z" fill="url(#gemBody)" />
        <path d="M244 182h172l-43 85H287Z" fill="url(#gemLight)" />
        <path d="M244 182 172 267h115Z" fill="#3bd0a2" fill-opacity="0.55" />
        <path d="m416 182 72 85H373Z" fill="#0b6048" fill-opacity="0.85" />
        <path d="M172 267 330 500 287 267Z" fill="url(#gemSide)" />
        <path d="M488 267 330 500 373 267Z" fill="url(#gemDeep)" />
        <path d="M287 267h86L330 500Z" fill="#0a6d52" fill-opacity="0.9" />
        <path d="M287 267h43l-20 130Z" fill="#92f2cd" fill-opacity="0.33" />
        <path d="M373 267h-43l20 130Z" fill="#c8ffea" fill-opacity="0.15" />
        <path d="M373 267 330 500 445 363Z" fill="#021f16" fill-opacity="0.37" />
        <path d="M244 182h172l72 85L330 500 172 267Z" stroke="#d4ffe9" stroke-opacity="0.5" stroke-width="1.2" />
        <path d="M244 182 287 267h86l43-85M172 267h115m86 0h115M330 500l-43-233m43 233 43-233" stroke="#eafff6" stroke-opacity="0.28" stroke-width="1" />
        <path d="m245 185 40 79" stroke="#fff" stroke-opacity="0.7" stroke-width="2" stroke-linecap="round" />
      </g>

      <g class="hero-art__crown" stroke="url(#goldStroke)" stroke-width="1.4" stroke-linejoin="round">
        <path d="M282 134 294 166l26-42 26 42 14-34 4 51h-92Z" fill="#c99e5d" fill-opacity="0.1" />
        <circle cx="282" cy="132" r="2.6" fill="#ecd194" />
        <circle cx="320" cy="121" r="2.6" fill="#ecd194" />
        <circle cx="361" cy="131" r="2.6" fill="#ecd194" />
      </g>

      <g class="hero-art__sparkles" fill="#f4dca9">
        <path class="twinkle twinkle--1" d="m124 196 3.5 12.5L140 212l-12.5 3.5L124 228l-3.5-12.5L108 212l12.5-3.5Z" />
        <path class="twinkle twinkle--2" d="m518 148 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" opacity="0.75" />
        <path class="twinkle twinkle--3" d="m555 404 2.5 8.5 8.5 2.5-8.5 2.5-2.5 8.5-2.5-8.5-8.5-2.5 8.5-2.5Z" opacity="0.6" />
        <circle cx="146" cy="442" r="2.2" opacity="0.5" />
        <circle cx="492" cy="244" r="2" opacity="0.65" />
        <circle cx="190" cy="126" r="1.6" opacity="0.55" />
      </g>
    </svg>

    <div class="hero-art__token hero-art__token--white">
      <span class="token-disc token-disc--white"><span>钻</span></span>
    </div>
    <div class="hero-art__token hero-art__token--ruby">
      <span class="token-disc token-disc--red"><span>红</span></span>
    </div>
    <div class="hero-art__token hero-art__token--sapphire">
      <span class="token-disc token-disc--blue"><span>蓝</span></span>
    </div>
    <div class="hero-art__token hero-art__token--gold">
      <span class="token-disc token-disc--gold"><span>金</span></span>
    </div>
    <div class="hero-art__caption">
      <span class="hero-art__caption-line"></span>
      <span>Est. 2026 · 为知己而设的牌桌</span>
      <span class="hero-art__caption-line"></span>
    </div>
  </div>
</template>

<style scoped>
.hero-art {
  position: relative;
  width: min(100%, 660px);
  aspect-ratio: 1;
  margin-inline: auto;
  isolation: isolate;
}

.hero-art__halo {
  position: absolute;
  inset: 13%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(65, 196, 151, 0.25), rgba(12, 66, 49, 0.08) 48%, transparent 70%);
  filter: blur(22px);
  z-index: -1;
}

.hero-art__svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.hero-art__orbit--slow {
  transform-origin: 330px 326px;
  animation: orbit-spin 80s linear infinite;
}

.hero-art__orbit--reverse {
  transform-origin: 330px 326px;
  animation: orbit-spin 54s linear infinite reverse;
}

.hero-art__gem-float {
  animation: gem-float 7s ease-in-out infinite;
}

.hero-art__crown {
  animation: crown-float 5.6s ease-in-out infinite;
}

.twinkle {
  transform-box: fill-box;
  transform-origin: center;
  animation: twinkle 3.4s ease-in-out infinite;
}

.twinkle--2 {
  animation-delay: -1.2s;
}

.twinkle--3 {
  animation-delay: -2.1s;
}

.hero-art__token {
  position: absolute;
  filter: drop-shadow(0 14px 20px rgba(0, 0, 0, 0.4));
  animation: token-float 8s ease-in-out infinite;
}

.hero-art__token--white {
  left: 2%;
  top: 32%;
  animation-delay: -0.5s;
}

.hero-art__token--ruby {
  right: 3%;
  top: 26%;
  animation-delay: -2.2s;
}

.hero-art__token--sapphire {
  left: 10%;
  bottom: 22%;
  animation-delay: -3.8s;
}

.hero-art__token--gold {
  right: 12%;
  bottom: 18%;
  animation-delay: -1.4s;
}

.token-disc {
  --disc: #ece5d8;
  display: grid;
  width: clamp(44px, 5.3vw, 68px);
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.34);
  border-radius: 50%;
  color: #ecdfc4;
  font-family: "Songti SC", "STSong", serif;
  font-size: clamp(15px, 1.8vw, 24px);
  background:
    radial-gradient(circle at 34% 27%, rgba(255, 255, 255, 0.52), transparent 26%),
    radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--disc) 100%, #000 0%), color-mix(in srgb, var(--disc) 55%, #000 45%));
  box-shadow:
    inset 0 0 0 5px rgba(4, 17, 13, 0.24),
    inset 0 0 0 6px rgba(255, 255, 255, 0.18),
    0 14px 26px rgba(0, 0, 0, 0.35);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

.token-disc span {
  display: grid;
  width: 68%;
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 50%;
}

.token-disc--white {
  --disc: #d9d1c2;
  color: #3e423c;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.55);
}

.token-disc--red {
  --disc: #b7283f;
}

.token-disc--blue {
  --disc: #2256a8;
}

.token-disc--gold {
  --disc: #c4943f;
}

.hero-art__caption {
  position: absolute;
  bottom: 1.5%;
  left: 50%;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 84%;
  transform: translateX(-50%);
  color: rgba(232, 211, 173, 0.64);
  font-size: 10px;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  white-space: nowrap;
}

.hero-art__caption-line {
  height: 1px;
  flex: 1;
  background: linear-gradient(90deg, transparent, rgba(214, 177, 112, 0.45));
}

.hero-art__caption-line:last-child {
  transform: scaleX(-1);
}

@keyframes orbit-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes gem-float {
  0%,
  100% {
    transform: translateY(0) rotate(-1.2deg);
  }
  50% {
    transform: translateY(-12px) rotate(1.2deg);
  }
}

@keyframes crown-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-7px);
  }
}

@keyframes token-float {
  0%,
  100% {
    transform: translateY(0) rotate(-3deg);
  }
  50% {
    transform: translateY(-14px) rotate(4deg);
  }
}

@keyframes twinkle {
  0%,
  100% {
    opacity: 0.25;
    transform: scale(0.75) rotate(0deg);
  }
  50% {
    opacity: 1;
    transform: scale(1.08) rotate(15deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-art__orbit,
  .hero-art__gem-float,
  .hero-art__crown,
  .twinkle,
  .hero-art__token {
    animation: none;
  }
}

@media (max-width: 760px) {
  .hero-art__caption {
    font-size: 8px;
    letter-spacing: 0.17em;
  }
}
</style>
