<script setup lang="ts">
import { useId } from 'vue'

/**
 * Inline copy of the Sora app icon (`docs/icon.svg`, the source for `npm run icons`)
 * so its branches and nodes can animate on the startup screens. Keep the
 * geometry in sync with that file.
 */
const props = withDefaults(
  defineProps<{ animated?: boolean; syncToPageLoad?: boolean }>(),
  { animated: false, syncToPageLoad: false },
)

const shift = props.syncToPageLoad && typeof performance !== 'undefined' ? performance.now() : 0
const markStyle = shift > 0 ? { '--mark-shift': `-${Math.round(shift)}ms` } : undefined

const uid = useId()
const id = (name: string): string => `${uid}-${name}`
</script>

<template>
  <svg
    :class="['brand-mark', { 'is-animated': animated }]"
    :style="markStyle"
    viewBox="0 0 1024 1024"
    aria-hidden="true"
  >
    <defs>
      <linearGradient :id="id('sky')" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3B9EFF" />
        <stop offset="100%" stop-color="#007AFF" />
      </linearGradient>
      <radialGradient :id="id('sheen')" cx="50%" cy="0%" r="85%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.22" />
        <stop offset="60%" stop-color="#FFFFFF" stop-opacity="0" />
      </radialGradient>
      <linearGradient :id="id('sweep')" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.2" />
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
      </linearGradient>
      <filter :id="id('shadow')" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#003E8A" flood-opacity="0.22" />
      </filter>
      <clipPath :id="id('clip')">
        <rect x="8" y="8" width="1008" height="1008" rx="230" />
      </clipPath>
    </defs>

    <rect x="8" y="8" width="1008" height="1008" rx="230" :fill="`url(#${id('sky')})`" />
    <rect x="8" y="8" width="1008" height="1008" rx="230" :fill="`url(#${id('sheen')})`" />
    <rect
      x="9.5"
      y="9.5"
      width="1005"
      height="1005"
      rx="228"
      fill="none"
      stroke="#FFFFFF"
      stroke-opacity="0.2"
      stroke-width="3"
    />

    <g :filter="`url(#${id('shadow')})`">
      <g fill="none" stroke="#FFFFFF" stroke-width="64" stroke-linecap="round" stroke-linejoin="round">
        <path
          class="branch branch-a"
          pathLength="1"
          d="M 356 736 L 356 288"
        />
        <path
          class="branch branch-b"
          pathLength="1"
          d="M 356 596 C 356 460, 668 496, 668 352"
        />
      </g>

      <g class="node node-top">
        <circle cx="356" cy="288" r="78" fill="#FFFFFF" />
        <circle cx="356" cy="288" r="28" fill="#2A94FF" />
      </g>

      <g class="node node-fork">
        <circle cx="668" cy="352" r="78" fill="#FFFFFF" />
        <circle cx="668" cy="352" r="28" fill="#2792FF" />
      </g>

      <g class="node node-base">
        <circle cx="356" cy="736" r="78" fill="#FFFFFF" />
        <circle cx="356" cy="736" r="28" fill="#1183FF" />
      </g>
    </g>

    <g :clip-path="`url(#${id('clip')})`" transform="rotate(18 512 512)">
      <rect
        class="mark-sheen"
        x="-520"
        y="8"
        width="260"
        height="1008"
        :fill="`url(#${id('sweep')})`"
      />
    </g>
  </svg>
</template>

<style scoped>
.brand-mark {
  display: block;
  overflow: visible;
}

.mark-sheen {
  display: none;
}

.brand-mark.is-animated .mark-sheen {
  display: block;
  animation: mark-sheen 1.1s cubic-bezier(0.3, 0.7, 0.3, 1)
    calc(0.55s + var(--mark-shift, 0ms)) both;
}

.brand-mark.is-animated .branch {
  stroke-dasharray: 1;
  animation: mark-draw 0.6s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.brand-mark.is-animated .branch-a {
  animation-delay: calc(0.08s + var(--mark-shift, 0ms));
}

.brand-mark.is-animated .branch-b {
  animation-delay: calc(0.22s + var(--mark-shift, 0ms));
}

.node {
  transform-box: fill-box;
  transform-origin: center;
}

.brand-mark.is-animated .node {
  --pop-delay: 0.32s;
  animation:
    mark-pop 0.52s cubic-bezier(0.22, 1, 0.36, 1)
      calc(var(--pop-delay) + var(--mark-shift, 0ms)) both,
    mark-pulse 2.8s ease-in-out calc(var(--pop-delay) + 1.4s + var(--mark-shift, 0ms)) infinite;
}

.brand-mark.is-animated .node-top {
  --pop-delay: 0.42s;
}

.brand-mark.is-animated .node-fork {
  --pop-delay: 0.54s;
}

@keyframes mark-draw {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes mark-pop {
  from {
    opacity: 0;
    transform: scale(0.55);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes mark-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.88;
    transform: scale(1.04);
  }
}

@keyframes mark-sheen {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(1900px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .brand-mark.is-animated .branch,
  .brand-mark.is-animated .node {
    animation: none;
  }
  .brand-mark.is-animated .mark-sheen {
    display: none;
  }
}
</style>
