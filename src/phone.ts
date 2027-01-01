/** A phone or tablet (index.html decides, before anything is drawn): it gets the light version of every effect, so
 *  scrolling and opening a page always come first. */
export const PHONE = document.documentElement.classList.contains('phone');

/** The weakest devices (2 GB of memory or less, one or two processor cores, or four of each)
 *  and visitors saving data: the sky stays a
 *  picture, so the 3D code is never fetched or run. ?quality=low|mid|high in the address overrules it, to compare. */
const hints = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
export const FEEBLE = !/[?&]quality=/.test(window.location.search) &&
  ((hints.deviceMemory ?? 8) <= 2 || (hints.hardwareConcurrency || 8) <= 2 || !!hints.connection?.saveData ||
    ((hints.deviceMemory ?? 8) <= 4 && (hints.hardwareConcurrency || 8) <= 4));

/** The admin panel and the attendance portal open on laptops and desktops only. A touch laptop still counts as a laptop
 *  (its main pointer is the touchpad); every phone and tablet, whatever its size, does not. */
export const LAPTOP = !PHONE && !window.matchMedia('(pointer: coarse)').matches && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
