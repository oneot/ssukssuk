import { initDemos } from './ai-demos';
import { initMascots } from './ai-mascots';
import { initReveal } from './reveal';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

initReveal(reduceMotion);
initMascots(reduceMotion);
initDemos(reduceMotion);
