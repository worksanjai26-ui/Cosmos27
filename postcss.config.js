import unfoldIs from './postcss-unfold.js';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

export default {
  plugins: [tailwindcss, autoprefixer, unfoldIs]
};
