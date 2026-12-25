/** A phone or tablet (index.html decides, before anything is drawn): it gets the light version of every effect, so
 *  scrolling and opening a page always come first. */
export const PHONE = document.documentElement.classList.contains('phone');
