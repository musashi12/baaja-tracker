import type { Transition } from 'motion/react';

/**
 * Shared spring presets inspired by cause-and-effect physical motion.
 * - snappy: micro-interactions, button presses, icon morphs, copy checks
 * - morph: shared layoutId transitions (tab underlines, pill highlights, sort bars)
 * - smooth: drawers, modals, popovers, command palette
 * - gentle: subtle reveals and metric entrances
 */
export const MOTION = {
  snappy: {
    type: 'spring',
    stiffness: 520,
    damping: 34,
    mass: 0.7,
  } satisfies Transition,

  morph: {
    type: 'spring',
    stiffness: 440,
    damping: 36,
    mass: 0.85,
  } satisfies Transition,

  smooth: {
    type: 'spring',
    stiffness: 360,
    damping: 36,
    mass: 0.9,
  } satisfies Transition,

  gentle: {
    duration: 0.24,
    ease: [0.22, 1, 0.36, 1],
  } satisfies Transition,
} as const;
