/** A phone or tablet (index.html decides, before anything is drawn): it gets the light version of every effect, so
 *  scrolling and opening a page always come first. */
export const PHONE = document.documentElement.classList.contains('phone');

/** The admin panel and the attendance portal open on laptops and desktops only. A touch laptop still counts as a laptop
 *  (its main pointer is the touchpad); every phone and tablet, whatever its size, does not. */
export const LAPTOP = !PHONE && !window.matchMedia('(pointer: coarse)').matches && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
