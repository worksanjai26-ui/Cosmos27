/** A phone or tablet (index.html decides, before anything is drawn): it gets the light version of every effect, so
 *  scrolling and opening a page always come first. */
export const PHONE = document.documentElement.classList.contains('phone');

/** The weakest devices (2 GB of memory or less, one or two processor cores, or four of each)
 *  and visitors saving data. Their live sky comes late and light, after the page is up; a picture stands there until then. ?quality=low|mid|high in the address overrules it, to compare. */
const hints = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
/** Visitors saving data get the pictures only: the 3D code is never fetched. */
export const SAVING = !!hints.connection?.saveData;
export const FEEBLE = !/[?&]quality=/.test(window.location.search) &&
  ((hints.deviceMemory ?? 8) <= 2 || (hints.hardwareConcurrency || 8) <= 2 || !!hints.connection?.saveData ||
    ((hints.deviceMemory ?? 8) <= 4 && (hints.hardwareConcurrency || 8) <= 4));

/** Low-end devices, phones too: their 3D is drawn in threads of its own, with fewer pixels, rests while the page scrolls, and
 *  only plays. Turning it by hand is for devices with power to spare. (Safari does not tell the memory of an iPhone; those
 *  are quick enough.) */
const cores = hints.hardwareConcurrency || 8, memory = hints.deviceMemory ?? 8;
export const LITE = !/[?&]quality=/.test(window.location.search) && (FEEBLE || cores <= 4 || memory <= 4 || (PHONE && cores < 8)) && !/iPhone/.test(navigator.userAgent);

/** The admin panel and the attendance portal open on laptops and desktops only. A touch laptop still counts as a laptop
 *  (its main pointer is the touchpad); every phone and tablet, whatever its size, does not. */
export const LAPTOP = !PHONE && !window.matchMedia('(pointer: coarse)').matches && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
