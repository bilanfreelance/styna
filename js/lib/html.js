// Preact + htm без збірки: html`<div>…</div>`
import { h, render, Fragment } from '../../vendor/preact.mjs';
import htm from '../../vendor/htm.mjs';
export { useState, useEffect, useMemo, useRef, useCallback, useLayoutEffect } from '../../vendor/preact-hooks.mjs';
export const html = htm.bind(h);
export { h, render, Fragment };
