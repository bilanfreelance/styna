// Ілюстрації для демо-даних замість справжніх фото: стилізовані стіни, кабелі, труби, план квартири.
const enc = (svg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
const wrap = (w, h, body, bg) => enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`);

function noise(seed, n, w, h, color, op = 0.08) {
  let s = seed, out = '';
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) out += `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(r() * 2.2 + 0.4).toFixed(1)}" fill="${color}" opacity="${op}"/>`;
  return out;
}

export const ill = {
  tiles(seed = 1) {
    let g = '';
    for (let y = 0; y <= 600; y += 150) g += `<path d="M0 ${y}H600" stroke="#26282B" stroke-width="5"/>`;
    for (let y = 0, row = 0; y < 600; y += 150, row++) for (let x = row % 2 ? -150 : 0; x <= 600; x += 300) g += `<path d="M${x} ${y}V${y + 150}" stroke="#26282B" stroke-width="5"/>`;
    return wrap(600, 600, g + `<rect x="420" y="450" width="180" height="150" fill="#2A2C30"/><path d="M40 560H400" stroke="#FFC83D" stroke-width="6" stroke-dasharray="18 12"/>` + noise(seed, 120, 600, 600, '#fff', 0.05), '#3A3C40');
  },
  cables(seed = 2) {
    const g = `<g fill="none" stroke="#FFC83D" stroke-width="10" stroke-linecap="round"><path d="M50 70H550M150 70V360M300 70V360M450 70V360"/></g>
      <g fill="#4A4C50" stroke="#FFFFFF" stroke-width="7"><circle cx="150" cy="390" r="30"/><circle cx="300" cy="390" r="30"/><circle cx="450" cy="390" r="30"/></g>
      <path d="M0 520H600" stroke="#2F3237" stroke-width="30"/>`;
    return wrap(600, 600, g + noise(seed, 220, 600, 600, '#fff', 0.06), '#4A4C50');
  },
  pipes(seed = 3) {
    const g = `<g fill="none" stroke-linecap="round"><path d="M80 520H460M80 545H460" stroke="#5AA9E6" stroke-width="12"/><path d="M300 520V230M330 545V230" stroke="#FF7A59" stroke-width="12" stroke-dasharray="1 0"/><path d="M520 600V420" stroke="#8E9196" stroke-width="40"/></g>
      <rect x="280" y="190" width="70" height="44" rx="8" fill="#26282B" stroke="#fff" stroke-width="5"/>`;
    return wrap(600, 600, g + noise(seed, 220, 600, 600, '#fff', 0.06), '#55575B');
  },
  crack(seed = 4) {
    const g = `<path d="M190 60 210 150 175 225 225 310 200 410 240 520" fill="none" stroke="#FF7A59" stroke-width="7" stroke-linecap="round"/><rect x="360" y="70" width="200" height="260" rx="6" fill="#3A3C40" stroke="#26282B" stroke-width="8"/>`;
    return wrap(600, 600, g + noise(seed, 260, 600, 600, '#fff', 0.07), '#6A6C70');
  },
  plaster(seed = 5) {
    const g = `<path d="M0 470H600" stroke="#2F3237" stroke-width="10"/><path d="M60 120h480v300H60z" fill="none" stroke="#55585E" stroke-width="6"/>`;
    return wrap(600, 600, g + noise(seed, 300, 600, 600, '#fff', 0.08), '#2F3237');
  },
  screed(seed = 6) {
    let p = 'M60 80';
    for (let i = 0; i < 7; i++) p += i % 2 ? ` H60 v60` : ` H540 v60`;
    const g = `<path d="${p}" fill="none" stroke="#F2994A" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><rect x="20" y="40" width="40" height="40" rx="6" fill="#26282B" stroke="#fff" stroke-width="4"/>`;
    return wrap(600, 600, g + noise(seed, 260, 600, 600, '#000', 0.12), '#8A8C90');
  },
  kitchen(seed = 7) {
    const g = `<rect x="0" y="360" width="600" height="240" fill="#2A2C30"/><rect x="40" y="380" width="520" height="16" fill="#9A9A9A"/>
      <g stroke="#26282B" stroke-width="4">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${40 + i * 100} 220V360"/>`).join('')}<path d="M40 220H560M40 290H560"/></g>
      <rect x="40" y="220" width="520" height="140" fill="none" stroke="#FFC83D" stroke-width="4" stroke-dasharray="14 10"/>`;
    return wrap(600, 600, g + noise(seed, 160, 600, 600, '#fff', 0.05), '#4A4C50');
  },
  finished(seed = 8, accent = '#FFC83D') {
    const g = `<rect x="0" y="420" width="600" height="180" fill="#C9B79C"/><g stroke="#B5A285" stroke-width="3">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${i * 100} 420V600"/>`).join('')}</g>
      <rect x="70" y="110" width="200" height="240" rx="6" fill="#DDE6EE" stroke="#FFFFFF" stroke-width="10"/><path d="M170 110v240M70 230h200" stroke="#FFFFFF" stroke-width="6"/>
      <rect x="340" y="300" width="200" height="120" rx="16" fill="${accent}"/><rect x="360" y="270" width="60" height="40" rx="10" fill="#2F3237"/>`;
    return wrap(600, 600, g, '#F2F1EC');
  },
  before(seed = 9) {
    const g = `<rect x="0" y="420" width="600" height="180" fill="#3A3836"/><rect x="70" y="110" width="200" height="240" fill="#55524E" stroke="#2A2826" stroke-width="10"/>
      <path d="M380 140 420 210 395 280" fill="none" stroke="#1E1C1A" stroke-width="6"/><path d="M300 470l80-30 60 40" fill="none" stroke="#6B6760" stroke-width="18"/>`;
    return wrap(600, 600, g + noise(seed, 300, 600, 600, '#000', 0.2), '#6E6A64');
  },
  // Схема стіни для паспорта (світла, як креслення поверх фото)
  wall({ cable = '', pipe = '', boxes = [], opening = '', label = '', lx = 0, ly = 0, zone = '' }) {
    const b = boxes.map((q) => `<rect x="${q[0]}" y="${q[1]}" width="20" height="20" fill="#FFFFFF" stroke="#2F3237" stroke-width="3"/>`).join('');
    const body = `<rect x="14" y="14" width="572" height="352" rx="10" fill="#F7F6F3" stroke="#C9C8C3" stroke-width="3"/>
      ${opening ? `<path d="${opening}" fill="#E4E2DC" stroke="#9A9A9A" stroke-width="3"/>` : ''}
      ${zone ? `<path d="${zone}" fill="none" stroke="rgba(255,122,89,.28)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${cable ? `<path d="${cable}" fill="none" stroke="#D9A400" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${pipe ? `<path d="${pipe}" fill="none" stroke="#2F3237" stroke-width="6" stroke-dasharray="14 9" stroke-linecap="round"/>` : ''}
      ${b}<path d="M14 352H586" stroke="#9A9A9A" stroke-width="3"/>
      <text x="26" y="345" font-family="Inter,Arial" font-size="16" fill="#5E5E5E">підлога</text>
      ${label ? `<text x="${lx}" y="${ly}" font-family="Inter,Arial" font-size="18" font-weight="600" fill="#2F3237">${label}</text>` : ''}`;
    return wrap(600, 380, body, '#ECEBE7');
  },
  // План квартири 64 м², 2 кімнати
  plan() {
    const t = (x, y, s, sz = 18) => `<text x="${x}" y="${y}" font-family="Inter,Arial" font-size="${sz}" font-weight="600" fill="#2F3237" text-anchor="middle">${s}</text>`;
    const body = `<g fill="none" stroke="#2F3237" stroke-width="10" stroke-linejoin="round">
        <path d="M40 40H760V560H40Z"/></g>
      <g fill="none" stroke="#2F3237" stroke-width="6">
        <path d="M330 40V250M330 330V560"/><path d="M40 330H180M250 330H330"/><path d="M520 40V200M520 270V400"/><path d="M330 400H460M520 400H760"/><path d="M180 250H330"/></g>
      <g stroke="#FFFFFF" stroke-width="10"><path d="M180 330H250"/><path d="M520 200V270"/><path d="M460 400H520"/><path d="M330 250V330"/></g>
      <g stroke="#9A9A9A" stroke-width="3"><path d="M120 40h120M600 40h100M760 120v120M40 420v90"/></g>
      ${t(185, 160, 'Кухня')}${t(185, 185, '11,8 м²', 14)}
      ${t(110, 290, 'Санвузол', 15)}${t(110, 310, '4,2 м²', 13)}
      ${t(185, 450, 'Вітальня')}${t(185, 475, '18,6 м²', 14)}
      ${t(425, 160, 'Коридор')}${t(425, 185, '9,4 м²', 14)}
      ${t(640, 160, 'Спальня')}${t(640, 185, '14,1 м²', 14)}
      ${t(640, 480, 'Балкон')}${t(640, 505, '3,9 м²', 14)}
      ${t(425, 480, 'Гардероб', 15)}${t(425, 500, '2,0 м²', 13)}`;
    return wrap(800, 600, body, '#F7F6F3');
  },
};

// Голосове: короткий звуковий сигнал замість справжнього запису (демо). Повертає null — програвач покаже хвилю.
export const DEMO_VOICE = null;
