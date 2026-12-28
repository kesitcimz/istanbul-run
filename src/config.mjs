// Only the public API origin belongs here. No administrator or database credentials.
export const API_BASE =
  location.hostname === 'kesitcimz.github.io'
    ? 'https://kesitcimz-istanbul-run-skor.lastname4.chatgpt.site/api'
    : './api';
