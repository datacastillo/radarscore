// Dibuja los avatares de RadarScore como SVG (personajes 100 % originales).
// Cada avatar = personaje + estilo + fondo. Se sirve desde /api/avatar/[código].
import { isValidParts } from './avatarCatalog';

type Ch = {
  skin: string;
  skinDark: string;
  hair: string;
  back?: (h: string) => string;
  front: (h: string) => string;
  beard?: boolean;
  freckles?: boolean;
  eyes: 'normal' | 'wink' | 'cool';
  mouth: 'grin' | 'smirk' | 'laugh' | 'tongue' | 'calm' | 'serious';
  brows: 'raisedL' | 'raisedR' | 'arch' | 'flat' | 'angry' | 'excited';
};

const SHORT = (h: string) => `<path d="M41 58 Q39 30 64 30 Q89 30 87 58 Q81 43 64 42 Q47 43 41 58Z" fill="${h}"/>`;
const PARTED = (h: string) => `<path d="M41 60 Q37 29 64 29 Q91 29 87 60 Q85 44 71 40 Q52 44 41 60Z" fill="${h}"/>`;
const LINE = (h: string) => `<path d="M42 54 Q64 32 86 54 Q80 43 64 41 Q48 43 42 54Z" fill="${h}"/>`;
const BANGS = (h: string) => `<path d="M40 54 Q41 31 64 31 Q87 31 88 54 Q76 45 64 47 Q52 45 40 54Z" fill="${h}"/>`;
const MESSY = (h: string) => `<path d="M40 56 Q34 32 50 31 Q56 23 66 29 Q84 26 88 56 Q78 41 64 43 Q50 41 40 56Z" fill="${h}"/>`;

const CHARS: Record<string, Ch> = {
  leo: { skin: '#E8B796', skinDark: '#D49E7C', hair: '#25252C', front: SHORT, eyes: 'normal', mouth: 'smirk', brows: 'raisedL' },
  ana: {
    skin: '#B9825E', skinDark: '#9C6A48', hair: '#3B2418',
    back: (h) => `<path d="M38 58 Q36 28 64 28 Q92 28 90 58 L92 100 Q64 106 36 100Z" fill="${h}"/>`,
    front: PARTED, eyes: 'normal', mouth: 'grin', brows: 'arch',
  },
  max: {
    skin: '#8D5A3B', skinDark: '#76492F', hair: '#17120F',
    back: (h) => `<circle cx="64" cy="42" r="31" fill="${h}"/>`,
    front: LINE, eyes: 'cool', mouth: 'grin', brows: 'flat',
  },
  sofi: {
    skin: '#F0C9A4', skinDark: '#DDB088', hair: '#E3B24A',
    back: (h) => `<ellipse cx="93" cy="52" rx="8" ry="18" transform="rotate(-15 93 52)" fill="${h}"/>`,
    front: SHORT, eyes: 'wink', mouth: 'tongue', brows: 'arch',
  },
  beto: { skin: '#D49E7C', skinDark: '#BA8662', hair: '#2A1A12', front: SHORT, beard: true, eyes: 'normal', mouth: 'laugh', brows: 'angry' },
  lupe: {
    skin: '#76492F', skinDark: '#5F3A25', hair: '#101015',
    back: (h) => `<path d="M37 58 Q35 27 64 27 Q93 27 91 58 L91 84 Q64 90 37 84Z" fill="${h}"/>`,
    front: BANGS, eyes: 'cool', mouth: 'serious', brows: 'angry',
  },
  tito: { skin: '#F3D2B4', skinDark: '#E0B896', hair: '#C2571A', front: MESSY, freckles: true, eyes: 'normal', mouth: 'grin', brows: 'excited' },
  yaz: {
    skin: '#A56B47', skinDark: '#8B583A', hair: '#2B1B2E',
    back: (h) => `<circle cx="64" cy="24" r="11" fill="${h}"/>`,
    front: SHORT, eyes: 'normal', mouth: 'calm', brows: 'raisedR',
  },
};

const BODY = 'M12 128 Q12 92 64 90 Q116 92 116 128Z';

const BROAD = 'M4 128 Q6 90 64 88 Q122 90 124 128Z';

type Out = { fill: string; detail?: string; over?: string; hat?: string; behind?: string; body?: string; face?: string };

const EYE = (x: number) =>
  `<ellipse cx="${x}" cy="59" rx="5" ry="4.6" fill="#fff" stroke="#00000033" stroke-width=".8"/><circle cx="${x + 0.6}" cy="59.3" r="3" fill="#1A1A1A"/><circle cx="${x + 1.6}" cy="58.1" r="1.1" fill="#fff"/>`;

const STYLE_FN: Record<string, (c: Ch) => Out> = {
  hincha: () => ({
    fill: '#D62839',
    detail: [24, 48, 72, 96].map((x) => `<rect x="${x}" y="88" width="9" height="42" fill="#fff" opacity=".92"/>`).join(''),
    over:
      '<path d="M44 84 Q64 98 84 84 L88 94 Q64 108 40 94Z" fill="#F2C230"/>' +
      '<path d="M50 90 L48 99 M60 94 L59 103 M70 94 L71 103 M78 90 L80 99" stroke="#17171C" stroke-width="3" fill="none"/>' +
      '<path d="M74 96 L86 94 L90 120 L78 122Z" fill="#F2C230"/>' +
      '<path d="M44 62 h7 M44 66 h7" stroke="#D62839" stroke-width="2.4"/><path d="M77 62 h7 M77 66 h7" stroke="#1C7A46" stroke-width="2.4"/>',
  }),
  portero: () => ({
    fill: '#F2C230',
    detail: '<path d="M52 91 L64 106 L76 91" fill="none" stroke="#1B1B25" stroke-width="3"/>',
    over:
      '<ellipse cx="22" cy="112" rx="13" ry="15" fill="#F5F5F5" stroke="#1B1B25" stroke-width="2"/>' +
      '<ellipse cx="106" cy="112" rx="13" ry="15" fill="#F5F5F5" stroke="#1B1B25" stroke-width="2"/>' +
      '<path d="M14 106 H30 M14 112 H30 M98 106 H114 M98 112 H114" stroke="#2F6FDB" stroke-width="2.5"/>',
  }),
  arbitro: () => ({
    fill: '#17171C',
    detail:
      '<path d="M50 91 L64 103 L78 91 L72 89 L64 95 L56 89Z" fill="#fff"/>' +
      '<rect x="28" y="108" width="18" height="13" fill="none" stroke="#4A4A55" stroke-width="2"/>' +
      '<rect x="82" y="108" width="18" height="13" fill="none" stroke="#4A4A55" stroke-width="2"/>',
    over:
      '<rect x="32" y="103" width="10" height="14" rx="1.5" fill="#E5383B"/><rect x="86" y="103" width="10" height="14" rx="1.5" fill="#FFD400"/>' +
      '<path d="M58 92 Q64 112 70 92" fill="none" stroke="#F2C230" stroke-width="2"/>' +
      '<rect x="60" y="108" width="12" height="7" rx="3" fill="#F2C230"/><circle cx="62" cy="111.5" r="3" fill="#F2C230" stroke="#17171C"/>',
  }),
  narrador: () => ({
    fill: '#1D2B4F',
    detail:
      '<path d="M52 91 L64 122 L76 91Z" fill="#F4F4F4"/>' +
      '<path d="M61 96 L67 96 L69 118 L64 124 L59 118Z" fill="#D62839"/>' +
      '<path d="M52 91 L60 124 M76 91 L68 124" stroke="#0F1830" stroke-width="3" fill="none"/>',
    hat:
      '<path d="M42 56 Q42 28 64 28 Q86 28 86 56" fill="none" stroke="#1B1B25" stroke-width="4.5"/>' +
      '<rect x="36" y="52" width="9" height="16" rx="4" fill="#1B1B25"/><rect x="83" y="52" width="9" height="16" rx="4" fill="#1B1B25"/>' +
      '<path d="M40 66 Q44 80 58 76" fill="none" stroke="#1B1B25" stroke-width="2.5"/><circle cx="59" cy="76" r="3.5" fill="#D62839"/>',
  }),
  luchador: (c) => ({
    body: BROAD,
    fill: '#6A1B9A',
    detail:
      '<path d="M38 90 L54 130 M90 90 L74 130" stroke="#F2C230" stroke-width="7"/>' +
      '<path d="M16 98 Q64 80 112 98 Q112 110 100 110 Q64 94 28 110 Q16 110 16 98Z" fill="#F4F0E8"/>' +
      '<circle cx="34" cy="100" r="1.6" fill="#2B2B33"/><circle cx="52" cy="96" r="1.6" fill="#2B2B33"/><circle cx="78" cy="96" r="1.6" fill="#2B2B33"/><circle cx="94" cy="100" r="1.6" fill="#2B2B33"/>' +
      '<rect x="0" y="118" width="128" height="14" fill="#F2C230"/><ellipse cx="64" cy="122" rx="14" ry="9" fill="#FFD866" stroke="#B8860B" stroke-width="2"/><circle cx="64" cy="122" r="4" fill="#D62839"/>',
    hat:
      '<path d="M41 50 L28 42 L38 60Z" fill="#F2C230"/><path d="M87 50 L100 42 L90 60Z" fill="#F2C230"/>' +
      '<path d="M41 58 Q40 28 64 28 Q88 28 87 58 Q86 82 64 88 Q42 82 41 58Z" fill="#D62839" stroke="#F2C230" stroke-width="2.5"/>' +
      '<path d="M50 40 L56 52 L64 36 L72 52 L78 40" fill="none" stroke="#F2C230" stroke-width="3" stroke-linejoin="round"/>' +
      `<path d="M45 57 Q54 47 63 58 Q54 67 45 57Z" fill="${c.skin}"/><path d="M83 57 Q74 47 65 58 Q74 67 83 57Z" fill="${c.skin}"/>` +
      `<ellipse cx="64" cy="75" rx="10" ry="5.5" fill="${c.skin}"/>` +
      EYE(54) + EYE(74) +
      '<path d="M44 49 L60 53 M84 49 L68 53" stroke="#1B1B25" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M57 74 Q64 80 71 74" fill="none" stroke="#7A3F2A" stroke-width="2.4" stroke-linecap="round"/>',
  }),
  jugador: () => ({
    fill: '#0A5CFF',
    detail:
      '<path d="M50 90 L64 101 L78 90 L74 88 L64 94 L54 88Z" fill="#fff"/>' +
      '<path d="M18 98 L10 130 M110 98 L118 130" stroke="#fff" stroke-width="5"/>' +
      '<text x="64" y="126" text-anchor="middle" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="28" fill="#fff">10</text>',
    over:
      '<rect x="12" y="102" width="14" height="9" fill="#F2C230" transform="rotate(-10 19 106)"/>' +
      '<circle cx="104" cy="112" r="13" fill="#fff" stroke="#1B1B25" stroke-width="2"/><polygon points="104,105 110,110 108,117 100,117 98,110" fill="#1B1B25"/>' +
      '<path d="M104 105 V99 M110 110 L116 107 M108 117 L112 122 M100 117 L96 122 M98 110 L92 107" stroke="#1B1B25" stroke-width="1.6"/>',
    hat: '<path d="M40 46 Q64 36 88 46 L88 53 Q64 43 40 53Z" fill="#fff"/><path d="M40 49.5 Q64 39.5 88 49.5" fill="none" stroke="#0A5CFF" stroke-width="2"/>',
  }),
  superheroe: () => ({
    body: BROAD,
    fill: '#1F4FD6',
    behind:
      '<path d="M22 94 Q-8 114 0 150 L128 150 Q136 114 106 94Z" fill="#D62839"/><path d="M22 94 Q-8 114 0 150 L38 150 Q28 114 40 96Z" fill="#A81E2C"/>',
    detail:
      '<path d="M40 90 Q64 102 88 90 L88 96 Q64 108 40 96Z" fill="#D62839"/>' +
      '<circle cx="64" cy="110" r="14" fill="#F2C230" stroke="#B8860B" stroke-width="2"/><circle cx="64" cy="110" r="9" fill="none" stroke="#1F4FD6" stroke-width="2"/><circle cx="64" cy="110" r="4" fill="none" stroke="#1F4FD6" stroke-width="2"/><path d="M64 110 L75 99" stroke="#D62839" stroke-width="2.6" stroke-linecap="round"/>' +
      '<rect x="0" y="122" width="128" height="8" fill="#F2C230"/>',
    hat:
      '<path d="M41 54 Q52 45 64 53 Q76 45 87 54 Q86 67 73 65 Q64 61 55 65 Q42 67 41 54Z" fill="#14141C"/>' +
      '<path d="M46 57 Q53 51 61 58 Q53 63 46 57Z" fill="#fff"/><path d="M82 57 Q75 51 67 58 Q75 63 82 57Z" fill="#fff"/>' +
      '<circle cx="54" cy="57.6" r="2.4" fill="#14141C"/><circle cx="74" cy="57.6" r="2.4" fill="#14141C"/>' +
      '<path d="M44 48 L60 52 M84 48 L68 52" stroke="#14141C" stroke-width="3.4" stroke-linecap="round"/>',
  }),
  var: () => ({
    fill: '#1A2433',
    detail:
      '<path d="M12 100 H116 M12 112 H116" stroke="#2BD9FE" stroke-width="1" opacity=".4"/><path d="M30 90 V130 M98 90 V130" stroke="#2BD9FE" stroke-width="1" opacity=".4"/>' +
      '<rect x="44" y="104" width="40" height="16" rx="3" fill="#0B1F2E" stroke="#2BD9FE" stroke-width="1.5"/>' +
      '<text x="64" y="117" text-anchor="middle" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="12" fill="#2BD9FE">VAR</text>',
    over: '<line x1="88" y1="52" x2="98" y2="32" stroke="#9FB2CC" stroke-width="2.5"/><circle cx="98" cy="31" r="4" fill="#FF3CAC"/>',
    hat:
      '<rect x="39" y="50" width="50" height="17" rx="8.5" fill="#0B1F2E" stroke="#2BD9FE" stroke-width="2"/>' +
      '<rect x="43" y="54" width="42" height="9" rx="4.5" fill="#2BD9FE" opacity=".9"/><path d="M48 58.5 H80" stroke="#fff" stroke-width="1.2" opacity=".8"/>',
  }),
  astronauta: () => ({
    fill: '#EEF2F8',
    detail:
      '<rect x="28" y="104" width="18" height="10" rx="2" fill="#E8590C"/><circle cx="92" cy="109" r="7" fill="#2F6FDB"/>' +
      '<ellipse cx="64" cy="90" rx="26" ry="7" fill="none" stroke="#9FB2CC" stroke-width="4"/>',
    hat:
      '<ellipse cx="64" cy="58" rx="31" ry="33" fill="#9AD1FF" opacity=".16"/>' +
      '<ellipse cx="64" cy="58" rx="31" ry="33" fill="none" stroke="#E8EDF5" stroke-width="6"/>' +
      '<path d="M44 40 Q50 32 60 30" fill="none" stroke="#fff" stroke-width="3" opacity=".75" stroke-linecap="round"/>',
  }),
  detective: () => ({
    fill: '#B79A6A',
    detail:
      '<path d="M50 90 L64 112 L78 90 L84 98 L64 128 L44 98Z" fill="#8E7348"/>' +
      '<circle cx="64" cy="114" r="2" fill="#4A3A22"/><circle cx="64" cy="122" r="2" fill="#4A3A22"/>',
    over:
      '<circle cx="100" cy="108" r="9" fill="#BFE3FF" fill-opacity=".35" stroke="#2B2B33" stroke-width="3"/>' +
      '<line x1="106" y1="115" x2="115" y2="125" stroke="#2B2B33" stroke-width="4" stroke-linecap="round"/>',
    hat:
      '<ellipse cx="64" cy="42" rx="36" ry="9" fill="#5C4126"/><path d="M45 42 Q45 18 64 18 Q83 18 83 42Z" fill="#6B4A2B"/><rect x="45" y="34" width="38" height="7" fill="#1B1B25"/>',
  }),
  vaquero: () => ({
    fill: '#A33B2B',
    detail: '<g stroke="#5E1D14" stroke-width="3" opacity=".7"><path d="M30 90 V128 M50 90 V128 M70 90 V128 M90 90 V128 M12 104 H116 M12 118 H116"/></g>',
    over:
      '<path d="M44 84 Q64 98 84 84 L84 90 L64 112 L44 90Z" fill="#1F4E9E"/>' +
      '<circle cx="56" cy="90" r="1.5" fill="#fff"/><circle cx="64" cy="96" r="1.5" fill="#fff"/><circle cx="72" cy="90" r="1.5" fill="#fff"/><circle cx="64" cy="105" r="1.5" fill="#fff"/>',
    hat:
      '<path d="M24 44 Q64 60 104 44 Q94 38 86 38 Q86 16 64 16 Q42 16 42 38 Q34 38 24 44Z" fill="#B5833A"/>' +
      '<path d="M43 34 Q64 42 85 34 L85 38 Q64 46 43 38Z" fill="#5C3A12"/>',
  }),
  campeon: () => ({
    body: BROAD,
    fill: '#14141A',
    detail:
      '<rect x="8" y="104" width="112" height="16" fill="#F2C230"/>' +
      '<ellipse cx="64" cy="112" rx="16" ry="12" fill="#FFD866" stroke="#B8860B" stroke-width="2"/><circle cx="64" cy="112" r="5" fill="#D62839"/>',
    hat:
      '<polygon points="46,38 50,20 58,30 64,16 70,30 78,20 82,38" fill="#F2C230" stroke="#B8860B" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="50" cy="20" r="2.4" fill="#D62839"/><circle cx="64" cy="16" r="2.4" fill="#D62839"/><circle cx="78" cy="20" r="2.4" fill="#D62839"/>',
  }),
  analista: () => ({
    fill: '#22385E',
    detail:
      '<path d="M52 91 L64 104 L76 91 L70 89 L64 95 L58 89Z" fill="#fff"/>' +
      '<rect x="76" y="102" width="26" height="20" rx="3" fill="#0F1830" stroke="#7FD1B9" stroke-width="1.5"/>' +
      '<rect x="80" y="112" width="4" height="7" fill="#7FD1B9"/><rect x="87" y="108" width="4" height="11" fill="#7FD1B9"/><rect x="94" y="105" width="4" height="14" fill="#7FD1B9"/>',
    hat:
      '<circle cx="54" cy="58" r="9" fill="none" stroke="#1A1A1A" stroke-width="2.5"/><circle cx="74" cy="58" r="9" fill="none" stroke="#1A1A1A" stroke-width="2.5"/>' +
      '<line x1="63" y1="58" x2="65" y2="58" stroke="#1A1A1A" stroke-width="2.5"/><line x1="45" y1="57" x2="41" y2="55" stroke="#1A1A1A" stroke-width="2.5"/><line x1="83" y1="57" x2="87" y2="55" stroke="#1A1A1A" stroke-width="2.5"/>',
  }),
  retro: () => ({
    fill: '#19B5A5',
    detail: '<polygon points="8,130 40,98 72,130" fill="#FF4FA3"/><polygon points="60,130 90,92 124,130" fill="#FFD400"/>',
    hat:
      '<path d="M42 44 Q42 22 64 22 Q86 22 86 44Z" fill="#7B3CFF"/><rect x="42" y="42" width="44" height="5" fill="#FF4FA3"/><rect x="82" y="38" width="22" height="6" rx="3" fill="#5A2BD0"/>' +
      '<rect x="44" y="53" width="18" height="9" rx="3" fill="#1B1B25"/><rect x="66" y="53" width="18" height="9" rx="3" fill="#1B1B25"/><line x1="62" y1="57" x2="66" y2="57" stroke="#1B1B25" stroke-width="2"/>' +
      '<path d="M47 55 L53 55 M69 55 L75 55" stroke="#2BD9FE" stroke-width="1.5"/>',
  }),
  entrenador: () => ({
    fill: '#1F7A4D',
    detail:
      '<path d="M64 90 V130" stroke="#fff" stroke-width="3"/><path d="M48 92 L64 100 L80 92 L76 86 L64 94 L52 86Z" fill="#17603B"/>' +
      '<path d="M24 96 L18 130 M104 96 L110 130" stroke="#fff" stroke-width="4"/>',
    over:
      '<path d="M56 90 Q64 108 72 90" fill="none" stroke="#F2C230" stroke-width="2"/><rect x="60" y="106" width="12" height="7" rx="3" fill="#F2C230"/>' +
      '<rect x="88" y="100" width="20" height="26" rx="2" fill="#C9A06B"/><rect x="92" y="106" width="12" height="2" fill="#fff"/><rect x="92" y="111" width="12" height="2" fill="#fff"/><rect x="92" y="116" width="8" height="2" fill="#fff"/>',
    hat:
      '<path d="M42 44 Q42 20 64 20 Q86 20 86 44Z" fill="#1B1B25"/><path d="M40 44 Q64 40 88 44 Q92 52 64 54 Q36 52 40 44Z" fill="#0F0F16"/><circle cx="64" cy="33" r="4" fill="#F2C230"/>',
  }),
};

function rays() {
  let s = '';
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 * Math.PI) / 180;
    const b = ((i * 30 + 15) * Math.PI) / 180;
    const p = (t: number) => `${(64 + 120 * Math.cos(t)).toFixed(1)},${(64 + 120 * Math.sin(t)).toFixed(1)}`;
    s += `<polygon points="64,64 ${p(a)} ${p(b)}" fill="#fff" opacity=".2"/>`;
  }
  return s;
}

const BG: Record<string, () => string> = {
  noche: () =>
    '<rect width="128" height="128" fill="#0E1B33"/><polygon points="0,0 40,0 78,128 0,128" fill="#fff" opacity=".06"/><polygon points="88,0 128,0 128,128 50,128" fill="#fff" opacity=".05"/>' +
    '<circle cx="20" cy="18" r="1.6" fill="#fff"/><circle cx="104" cy="14" r="1.2" fill="#fff"/><circle cx="112" cy="40" r="1.4" fill="#fff"/><circle cx="14" cy="50" r="1.1" fill="#fff"/>',
  neon: () =>
    '<rect width="128" height="128" fill="#2A0F4A"/><circle cx="64" cy="60" r="52" fill="none" stroke="#FF3CAC" stroke-width="3" opacity=".7"/>' +
    '<circle cx="64" cy="60" r="40" fill="none" stroke="#2BD9FE" stroke-width="2" opacity=".7"/><circle cx="64" cy="60" r="64" fill="none" stroke="#7B3CFF" stroke-width="3" opacity=".5"/>',
  atardecer: () =>
    '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B2A86"/><stop offset=".6" stop-color="#F0603A"/><stop offset="1" stop-color="#FFC857"/></linearGradient></defs>' +
    '<rect width="128" height="128" fill="url(#g)"/><circle cx="64" cy="96" r="26" fill="#FFE29A" opacity=".55"/>',
  cesped: () =>
    '<rect width="128" height="128" fill="#1E7A46"/>' +
    [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${i * 22}" y="0" width="11" height="128" fill="#fff" opacity=".07"/>`).join('') +
    '<circle cx="64" cy="112" r="32" fill="none" stroke="#fff" stroke-width="2" opacity=".25"/>',
  hielo: () =>
    '<rect width="128" height="128" fill="#2F6FDB"/><g opacity=".14" fill="#fff"><polygon points="0,30 30,0 50,0 0,50"/><polygon points="0,80 80,0 100,0 0,100"/><polygon points="40,128 128,40 128,60 60,128"/></g>',
  oro: () => `<rect width="128" height="128" fill="#F2B632"/>${rays()}`,
};

const BROWS: Record<string, (h: string) => string> = {
  raisedL: (h) => `<path d="M47 48 Q54 43 61 48 M68 51 L80 52" stroke="${h}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  raisedR: (h) => `<path d="M48 52 L60 51 M67 48 Q74 43 81 48" stroke="${h}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  arch: (h) => `<path d="M47 50 Q54 45 61 50 M67 50 Q74 45 81 50" stroke="${h}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
  flat: (h) => `<path d="M47 51 L61 51 M67 51 L81 51" stroke="${h}" stroke-width="3.6" stroke-linecap="round"/>`,
  angry: (h) => `<path d="M46 49 L61 53 M82 49 L67 53" stroke="${h}" stroke-width="3.6" stroke-linecap="round"/>`,
  excited: (h) => `<path d="M47 46 Q54 41 61 46 M67 46 Q74 41 81 46" stroke="${h}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
};

function mouthSvg(c: Ch) {
  const line = c.beard ? '#F1D9C8' : '#7A3F2A';
  switch (c.mouth) {
    case 'grin':
      return '<path d="M52 69 Q64 83 76 69Z" fill="#fff" stroke="#7A3F2A" stroke-width="2.2" stroke-linejoin="round"/><path d="M53 72.5 H75" stroke="#7A3F2A" stroke-width="1.2" opacity=".6"/>';
    case 'smirk':
      return '<path d="M55 72 Q65 77 75 68" fill="none" stroke="#7A3F2A" stroke-width="2.8" stroke-linecap="round"/>';
    case 'laugh':
      return `<path d="M52 69 Q64 86 76 69Z" fill="#5A1E1E" stroke="${line}" stroke-width="2"/><ellipse cx="64" cy="78" rx="5" ry="3" fill="#E8607A"/><path d="M54 70.5 H74" stroke="#fff" stroke-width="3"/>`;
    case 'tongue':
      return '<ellipse cx="66" cy="77" rx="3.8" ry="4.6" fill="#E8607A"/><path d="M55 71 Q64 78 73 71" fill="none" stroke="#7A3F2A" stroke-width="2.6" stroke-linecap="round"/>';
    case 'serious':
      return '<path d="M57 73 L71 73" stroke="#4A2A1A" stroke-width="2.8" stroke-linecap="round"/>';
    default:
      return '<path d="M56 71 Q64 77 72 71" fill="none" stroke="#7A3F2A" stroke-width="2.6" stroke-linecap="round"/>';
  }
}

function eyesSvg(c: Ch) {
  if (c.eyes === 'wink')
    return '<path d="M48.5 60.5 Q54 53.5 59.5 60.5" fill="none" stroke="#1A1A1A" stroke-width="3.2" stroke-linecap="round"/>' + EYE(74);
  if (c.eyes === 'cool')
    return (
      EYE(54) + EYE(74) +
      `<path d="M48 53.8 Q54 50.5 60 53.8 L60 58.6 L48 58.6Z" fill="${c.skin}"/><path d="M68 53.8 Q74 50.5 80 53.8 L80 58.6 L68 58.6Z" fill="${c.skin}"/>` +
      '<path d="M48 58.6 H60 M68 58.6 H80" stroke="#1A1A1A" stroke-width="2.4"/>'
    );
  return EYE(54) + EYE(74);
}

function compose(c: Ch, st: Out): string {
  const h = c.hair;
  const bodyPath = st.body || BODY;
  const face =
    st.face ??
    (eyesSvg(c) +
      BROWS[c.brows](h) +
      `<path d="M64 60 Q60 67 66.5 68" fill="none" stroke="${c.skinDark}" stroke-width="2.6" stroke-linecap="round"/>` +
      mouthSvg(c) +
      '<circle cx="47" cy="67" r="4" fill="#FF6B81" opacity=".22"/><circle cx="81" cy="67" r="4" fill="#FF6B81" opacity=".22"/>' +
      (c.freckles
        ? '<circle cx="50" cy="66" r="1.1" fill="#B5651D"/><circle cx="54" cy="68" r="1.1" fill="#B5651D"/><circle cx="78" cy="66" r="1.1" fill="#B5651D"/><circle cx="74" cy="68" r="1.1" fill="#B5651D"/>'
        : ''));
  const beard = c.beard
    ? `<path d="M42 62 Q44 87 64 89 Q84 87 86 62 Q81 77 64 77 Q47 77 42 62Z" fill="${h}"/>`
    : '';
  return (
    `<defs><clipPath id="bc"><path d="${bodyPath}"/></clipPath></defs>` +
    (st.behind || '') +
    (c.back ? c.back(h) : '') +
    `<rect x="56" y="74" width="16" height="20" fill="${c.skinDark}"/>` +
    `<path d="${bodyPath}" fill="${st.fill}"/>` +
    (st.detail ? `<g clip-path="url(#bc)">${st.detail}</g>` : '') +
    `<ellipse cx="64" cy="85" rx="17" ry="4.5" fill="#000" opacity=".14"/>` +
    `<circle cx="42" cy="60" r="4.5" fill="${c.skin}"/><circle cx="86" cy="60" r="4.5" fill="${c.skin}"/>` +
    `<ellipse cx="64" cy="58" rx="22" ry="25" fill="${c.skin}" stroke="#00000024" stroke-width="1"/>` +
    beard +
    c.front(h) +
    face +
    (st.over || '') +
    (st.hat || '')
  );
}

// ---------------------------------------------------------------------------
// Personajes únicos (héroes, villanos, fantasía, mascotas y oficios)
// ---------------------------------------------------------------------------
const mk = (o: Partial<Ch> & { skin: string; skinDark: string; hair: string }): Ch => ({
  front: SHORT, eyes: 'normal', mouth: 'grin', brows: 'arch', ...o,
});
const torso = (fill: string, detail = '', path = BODY) =>
  `<defs><clipPath id="bc"><path d="${path}"/></clipPath></defs><path d="${path}" fill="${fill}"/>` + (detail ? `<g clip-path="url(#bc)">${detail}</g>` : '');
const bigEye = (x: number, y: number, r = 6.5, col = '#1A1A1A') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#00000033" stroke-width=".8"/><circle cx="${x + 0.8}" cy="${y + 0.6}" r="${r * 0.58}" fill="${col}"/><circle cx="${x + 2}" cy="${y - 1}" r="${r * 0.22}" fill="#fff"/>`;
const maskHero = (col: string) =>
  `<path d="M41 54 Q52 45 64 53 Q76 45 87 54 Q86 67 73 65 Q64 61 55 65 Q42 67 41 54Z" fill="${col}"/>` +
  '<path d="M46 57 Q53 51 61 58 Q53 63 46 57Z" fill="#fff"/><path d="M82 57 Q75 51 67 58 Q75 63 82 57Z" fill="#fff"/>' +
  '<circle cx="54" cy="57.6" r="2.6" fill="#14141C"/><circle cx="74" cy="57.6" r="2.6" fill="#14141C"/>';
const MUSTACHE = (col: string) => `<path d="M47 68 Q56 60 64 67 Q72 60 81 68 Q74 77 64 71 Q54 77 47 68Z" fill="${col}"/>`;

type Special = { human: [Ch, Out] } | { raw: () => string };

const SPECIAL: Record<string, Special> = {
  relampago: { human: [mk({ skin: '#E8B796', skinDark: '#D49E7C', hair: '#F2C230', front: LINE, brows: 'flat' }), {
    body: BROAD, fill: '#FFD400',
    detail: '<polygon points="70,92 50,114 62,114 55,130 80,106 67,106" fill="#D62839"/><path d="M4 100 H30 M98 100 H124" stroke="#D62839" stroke-width="5"/>',
    over: '<polygon points="28,38 20,56 29,56 22,72 40,52 31,52 38,38" fill="#2BD9FE"/><polygon points="100,38 108,56 99,56 106,72 88,52 97,52 90,38" fill="#2BD9FE"/>',
    hat: maskHero('#D62839'),
  }] },
  fenix: { human: [mk({ skin: '#B9825E', skinDark: '#9C6A48', hair: '#FF3D00',
    back: () => '<path d="M32 62 Q18 36 32 12 Q38 30 46 22 Q44 6 58 2 Q56 20 64 14 Q72 6 78 2 Q88 8 84 22 Q92 30 96 12 Q110 36 96 62Z" fill="#FF6A00"/><path d="M42 56 Q36 36 46 22 Q50 34 56 28 Q60 18 66 28 Q72 34 80 24 Q90 38 86 56Z" fill="#FFC800"/>',
    front: () => '<path d="M41 58 Q39 30 64 30 Q89 30 87 58 Q80 40 70 46 Q64 36 58 46 Q48 40 41 58Z" fill="#FF3D00"/>' }), {
    fill: '#B3261E',
    detail: '<path d="M64 96 L38 112 L47 112 L34 128 L64 108 L94 128 L81 112 L90 112Z" fill="#F2C230"/>',
    over: '<circle cx="24" cy="40" r="2.4" fill="#FFC800"/><circle cx="106" cy="34" r="2" fill="#FFC800"/><circle cx="18" cy="70" r="1.8" fill="#FF6A00"/><circle cx="112" cy="66" r="2.2" fill="#FF6A00"/>',
    hat: '<path d="M42 54 Q64 44 86 54 Q86 66 74 64 Q64 60 54 64 Q42 66 42 54Z" fill="#F2C230"/><path d="M47 57 Q54 51 61 58 Q54 63 47 57Z" fill="#B9825E"/><path d="M81 57 Q74 51 67 58 Q74 63 81 57Z" fill="#B9825E"/>' + EYE(54) + EYE(74),
  }] },
  guardian: { human: [mk({ skin: '#D49E7C', skinDark: '#BA8662', hair: '#2A1A12', mouth: 'smirk', brows: 'angry' }), {
    body: BROAD, fill: '#8E99A8',
    detail: '<path d="M4 106 H124 M64 90 V130" stroke="#5B6575" stroke-width="3"/><circle cx="34" cy="116" r="2.4" fill="#5B6575"/><circle cx="94" cy="116" r="2.4" fill="#5B6575"/>',
    over: '<ellipse cx="14" cy="98" rx="17" ry="11" fill="#F2C230" stroke="#B8860B" stroke-width="2"/><ellipse cx="114" cy="98" rx="17" ry="11" fill="#F2C230" stroke="#B8860B" stroke-width="2"/>',
    hat: '<path d="M64 12 Q84 8 92 26 Q78 22 64 30Z" fill="#D62839"/><path d="M38 56 Q36 20 64 20 Q92 20 90 56 L84 56 Q84 38 64 36 Q44 38 44 56Z" fill="#C9D3E0" stroke="#5B6575" stroke-width="2"/><path d="M38 56 L45 56 L47 82 L40 72Z" fill="#AEB9C9" stroke="#5B6575" stroke-width="1.5"/><path d="M90 56 L83 56 L81 82 L88 72Z" fill="#AEB9C9" stroke="#5B6575" stroke-width="1.5"/>',
  }] },
  caos: { human: [mk({ skin: '#F0C9A4', skinDark: '#DDB088', hair: '#F4F4F4', mouth: 'laugh', brows: 'excited',
    back: () => '<polygon points="30,60 20,40 34,44 28,24 44,34 46,12 58,28 70,10 76,30 92,18 90,36 108,32 98,50 110,62 90,62 40,62" fill="#F4F4F4"/>',
    front: () => '<path d="M40 56 L34 38 L46 42 L44 26 L56 36 L64 22 L72 36 L84 26 L82 42 L94 38 L88 56 Q76 40 64 42 Q52 40 40 56Z" fill="#F4F4F4"/>' }), {
    fill: '#F4F4F4',
    detail: '<path d="M50 91 L64 114 L78 91Z" fill="#2E7D32"/><circle cx="34" cy="108" r="6" fill="#7CFC00" opacity=".7"/><circle cx="96" cy="118" r="8" fill="#7CFC00" opacity=".6"/>',
    over: '<circle cx="14" cy="112" r="7" fill="#7CFC00" opacity=".85"/><circle cx="26" cy="100" r="4" fill="#7CFC00" opacity=".85"/><circle cx="112" cy="102" r="5" fill="#7CFC00" opacity=".85"/>',
    hat: '<path d="M42 41 Q64 33 86 41" fill="none" stroke="#333" stroke-width="7"/><circle cx="52" cy="38" r="10" fill="#7CFC00" fill-opacity=".85" stroke="#333" stroke-width="3"/><circle cx="76" cy="38" r="10" fill="#7CFC00" fill-opacity=".85" stroke="#333" stroke-width="3"/><circle cx="49" cy="35" r="3" fill="#fff" opacity=".8"/><circle cx="73" cy="35" r="3" fill="#fff" opacity=".8"/>',
  }] },
  vampiro: { human: [mk({ skin: '#ECE6F5', skinDark: '#D6CDE6', hair: '#14141C', mouth: 'smirk', brows: 'angry',
    front: () => '<path d="M41 58 Q39 30 64 30 Q89 30 87 58 Q80 44 70 42 L64 52 L58 42 Q48 44 41 58Z" fill="#14141C"/>' }), {
    fill: '#14141C',
    behind: '<path d="M18 94 Q-6 118 2 152 L126 152 Q134 118 110 94Z" fill="#8B0000"/>',
    detail: '<path d="M52 90 L64 114 L76 90Z" fill="#F4F0E8"/><path d="M42 86 L30 64 L58 92Z" fill="#14141C"/><path d="M86 86 L98 64 L70 92Z" fill="#14141C"/><path d="M58 92 L64 100 L70 92" fill="#D62839"/>',
    over: '<path d="M58 72.5 L60.5 82 L63.5 73Z" fill="#fff"/><path d="M67 73 L69.5 82 L72 72.5Z" fill="#fff"/>',
    hat: '<circle cx="54.6" cy="59.3" r="3.1" fill="#C1121F"/><circle cx="74.6" cy="59.3" r="3.1" fill="#C1121F"/><circle cx="55.6" cy="58.1" r="1.1" fill="#fff"/><circle cx="75.6" cy="58.1" r="1.1" fill="#fff"/>',
  }] },
  calavera: { human: [mk({ skin: '#F4F1E8', skinDark: '#D9D3C3', hair: '#1B1B25' }), {
    fill: '#1B1B25',
    detail: '<circle cx="46" cy="94" r="5" fill="#FF8C00"/><circle cx="56" cy="99" r="5" fill="#FFC400"/><circle cx="72" cy="99" r="5" fill="#FF8C00"/><circle cx="82" cy="94" r="5" fill="#FFC400"/><circle cx="64" cy="104" r="5" fill="#FF3CAC"/>',
    face:
      '<circle cx="52" cy="57" r="10" fill="#1B1B25"/><circle cx="52" cy="57" r="5" fill="#FF3CAC"/><circle cx="52" cy="57" r="2" fill="#FFD400"/>' +
      '<circle cx="76" cy="57" r="10" fill="#1B1B25"/><circle cx="76" cy="57" r="5" fill="#FF3CAC"/><circle cx="76" cy="57" r="2" fill="#FFD400"/>' +
      '<path d="M64 64 L59 73 H69Z" fill="#1B1B25"/><path d="M45 77 Q64 88 83 77" fill="none" stroke="#1B1B25" stroke-width="2.8"/>' +
      '<path d="M50 78 V84 M57 81 V87 M64 82 V88 M71 81 V87 M78 78 V84" stroke="#1B1B25" stroke-width="2.2"/>' +
      '<circle cx="45" cy="68" r="3.4" fill="#FF8C00"/><circle cx="83" cy="68" r="3.4" fill="#FF8C00"/><path d="M52 46 L52 42 M76 46 L76 42" stroke="#1B1B25" stroke-width="2"/>',
    hat: [44, 52, 60, 68, 76, 84].map((x, i) => `<circle cx="${x}" cy="${34 - (i % 2) * 2}" r="6.5" fill="${i % 2 ? '#FFC400' : '#FF8C00'}"/>`).join('') + '<path d="M40 40 Q64 28 88 40" fill="none" stroke="#2E7D32" stroke-width="3"/>',
  }] },
  zombi: { human: [mk({ skin: '#9DC183', skinDark: '#7FA467', hair: '#5B5B4E', front: MESSY }), {
    fill: '#6A7B8C',
    detail: '<polygon points="12,118 24,108 34,120 46,110 58,122 70,112 82,124 96,112 108,122 120,114 120,130 12,130" fill="#9DC183"/>',
    face:
      '<circle cx="54" cy="59" r="6.5" fill="#F4F4E0" stroke="#4F6B3A" stroke-width="1.2"/><circle cx="55" cy="61" r="2.6" fill="#1A1A1A"/><path d="M50 56 L53 59 M58 55 L56 58" stroke="#C1121F" stroke-width=".9"/>' +
      '<ellipse cx="75" cy="59" rx="5" ry="4.6" fill="#fff"/><circle cx="74" cy="60" r="2.8" fill="#1A1A1A"/>' +
      '<path d="M46 49 L61 52 M82 47 L68 51" stroke="#5B5B4E" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M64 60 Q60 67 66.5 68" fill="none" stroke="#7FA467" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M51 70 Q64 86 77 70Z" fill="#4A1A1A"/><rect x="55" y="70" width="4.5" height="6" fill="#E8E2C0"/><rect x="67" y="70" width="4.5" height="5" fill="#E8E2C0"/>' +
      '<path d="M80 62 L88 66 M82 60 L84 69 M86 62 L88 71" stroke="#3E5A2E" stroke-width="1.8"/>',
  }] },
  pirata: { human: [mk({ skin: '#C98B5E', skinDark: '#B0764A', hair: '#2A1A12', beard: true, mouth: 'laugh', brows: 'angry' }), {
    fill: '#B3261E',
    detail: '<path d="M52 91 L64 118 L76 91Z" fill="#F4F0E8"/><circle cx="40" cy="108" r="2.6" fill="#F2C230"/><circle cx="40" cy="118" r="2.6" fill="#F2C230"/><circle cx="88" cy="108" r="2.6" fill="#F2C230"/><circle cx="88" cy="118" r="2.6" fill="#F2C230"/><path d="M20 94 L108 128" stroke="#5C3A12" stroke-width="5"/>',
    over: '<ellipse cx="74" cy="59" rx="7.5" ry="7" fill="#14141C"/><path d="M42 49 L87 68" stroke="#14141C" stroke-width="2.4"/><circle cx="41" cy="72" r="3.8" fill="none" stroke="#F2C230" stroke-width="2.4"/>',
    hat: '<path d="M26 44 Q64 22 102 44 Q86 52 64 44 Q42 52 26 44Z" fill="#14141C"/><path d="M42 42 Q64 10 86 42Z" fill="#14141C"/><circle cx="64" cy="30" r="5" fill="#F4F4F4"/><path d="M58 38 L70 38 M60 36 L68 40 M68 36 L60 40" stroke="#14141C" stroke-width="1.4"/>',
  }] },
  ninja: { human: [mk({ skin: '#E8B796', skinDark: '#D49E7C', hair: '#14141C' }), {
    fill: '#14141C',
    detail: '<path d="M4 112 L124 100 L124 114 L4 126Z" fill="#D62839"/>',
    over: '<polygon points="100,96 105,108 118,112 105,116 100,128 95,116 82,112 95,108" fill="#C9D3E0" stroke="#5B6575" stroke-width="1.6"/><circle cx="100" cy="112" r="3" fill="#14141C"/>',
    hat:
      '<path d="M37 58 Q35 22 64 22 Q93 22 91 58 Q91 88 64 92 Q37 88 37 58Z" fill="#1B1B25"/>' +
      '<rect x="43" y="49" width="42" height="17" rx="8.5" fill="#E8B796"/>' + EYE(54) + EYE(74) +
      '<path d="M44 49 L60 55 M84 49 L68 55" stroke="#14141C" stroke-width="3.8" stroke-linecap="round"/>' +
      '<rect x="36" y="36" width="56" height="9" fill="#D62839"/><path d="M92 38 L108 30 L103 44Z M92 42 L110 50 L100 54Z" fill="#D62839"/>',
  }] },
  mago: { human: [mk({ skin: '#F0C9A4', skinDark: '#DDB088', hair: '#EDEDED', mouth: 'calm', brows: 'raisedL' }), {
    fill: '#3A2A8C',
    detail: '<polygon points="30,104 33,110 40,110 34,114 36,121 30,117 24,121 26,114 20,110 27,110" fill="#F2C230"/><polygon points="94,100 96,105 102,105 97,108 99,114 94,110 89,114 91,108 86,105 92,105" fill="#F2C230"/><rect x="0" y="120" width="128" height="6" fill="#F2C230"/>',
    over:
      '<path d="M38 62 Q42 92 64 116 Q86 92 90 62 Q82 80 64 80 Q46 80 38 62Z" fill="#EDEDED" stroke="#00000020" stroke-width="1"/>' +
      '<path d="M46 68 Q55 60 64 67 Q73 60 82 68 Q74 76 64 71 Q54 76 46 68Z" fill="#EDEDED" stroke="#00000020" stroke-width="1"/>' +
      '<line x1="108" y1="56" x2="108" y2="130" stroke="#7A4B2A" stroke-width="4"/><circle cx="108" cy="50" r="8" fill="#2BD9FE" fill-opacity=".85" stroke="#fff" stroke-width="2"/>',
    hat:
      '<ellipse cx="64" cy="44" rx="37" ry="8" fill="#2F3FA8"/><path d="M42 44 Q50 30 58 16 Q62 10 70 18 Q82 32 86 44Z" fill="#3A4FD0"/>' +
      '<rect x="44" y="37" width="40" height="5" fill="#F2C230"/><polygon points="62,28 64,33 69,33 65,36 67,41 62,38 57,41 59,36 55,33 60,33" fill="#F2C230"/>',
  }] },
  chef: { human: [mk({ skin: '#E8B796', skinDark: '#D49E7C', hair: '#3A2418' }), {
    fill: '#F4F4F4',
    detail: '<circle cx="56" cy="104" r="2.6" fill="#C9D3E0"/><circle cx="56" cy="114" r="2.6" fill="#C9D3E0"/><circle cx="72" cy="104" r="2.6" fill="#C9D3E0"/><circle cx="72" cy="114" r="2.6" fill="#C9D3E0"/><path d="M64 94 V130" stroke="#DDE2EA" stroke-width="2"/><path d="M46 88 Q64 102 82 88 L78 98 L64 106 L50 98Z" fill="#D62839"/>',
    over: MUSTACHE('#2A1A12'),
    hat: '<circle cx="46" cy="28" r="11" fill="#fff" stroke="#D5D9E0" stroke-width="1.5"/><circle cx="64" cy="24" r="13" fill="#fff" stroke="#D5D9E0" stroke-width="1.5"/><circle cx="82" cy="28" r="11" fill="#fff" stroke="#D5D9E0" stroke-width="1.5"/><rect x="46" y="30" width="36" height="14" fill="#fff" stroke="#D5D9E0" stroke-width="1.5"/><path d="M52 32 V42 M64 32 V42 M76 32 V42" stroke="#E6E9EF" stroke-width="2"/>',
  }] },
  doctor: { human: [mk({ skin: '#B9825E', skinDark: '#9C6A48', hair: '#1B1B25' }), {
    fill: '#F4F8FF',
    detail: '<path d="M52 91 L64 110 L76 91Z" fill="#1FB5A5"/><rect x="82" y="104" width="16" height="14" fill="none" stroke="#C9D3E0" stroke-width="2"/><rect x="87" y="100" width="3" height="10" fill="#2F6FDB"/>',
    over: '<path d="M46 90 Q40 116 58 116 Q74 116 78 92" fill="none" stroke="#2B2B33" stroke-width="3"/><circle cx="58" cy="116" r="6" fill="#C9D3E0" stroke="#2B2B33" stroke-width="2"/>',
    hat: '<path d="M41 40 Q64 26 87 40" fill="none" stroke="#2B2B33" stroke-width="3.5"/><circle cx="64" cy="36" r="9" fill="#C9D3E0" stroke="#8E9BB0" stroke-width="2.4"/><circle cx="64" cy="36" r="4" fill="#fff"/>',
  }] },
  bombero: { human: [mk({ skin: '#D49E7C', skinDark: '#BA8662', hair: '#2A1A12', mouth: 'smirk', brows: 'angry' }), {
    body: BROAD, fill: '#F2B632',
    detail: '<path d="M0 108 H128 M0 120 H128" stroke="#E8EDF5" stroke-width="6"/><path d="M0 108 H128 M0 120 H128" stroke="#9AA5B5" stroke-width="1" /><path d="M64 90 V130" stroke="#8C5A00" stroke-width="3"/>',
    over: '<ellipse cx="47" cy="66" rx="6" ry="3.4" fill="#2B2B33" opacity=".3"/><ellipse cx="82" cy="52" rx="4.5" ry="2.6" fill="#2B2B33" opacity=".3"/>',
    hat: '<path d="M32 50 Q64 60 96 50 L90 44 Q64 52 38 44Z" fill="#B0202F"/><path d="M38 48 Q38 18 64 18 Q90 18 90 48Z" fill="#D62839"/><rect x="59" y="14" width="10" height="12" rx="2" fill="#B0202F"/><path d="M54 28 H74 V40 Q64 48 54 40Z" fill="#F2C230" stroke="#B8860B" stroke-width="1.8"/>',
  }] },
  mecanico: { human: [mk({ skin: '#E8B796', skinDark: '#D49E7C', hair: '#3A2418' }), {
    fill: '#2F6FDB',
    detail: '<rect x="40" y="96" width="48" height="40" fill="#2358B0"/><path d="M46 90 V98 M82 90 V98" stroke="#2358B0" stroke-width="8"/><rect x="50" y="108" width="28" height="12" fill="none" stroke="#1B3F86" stroke-width="2"/><path d="M0 112 H40 M88 112 H128" stroke="#FF8C1A" stroke-width="5"/><path d="M48 91 L64 100 L80 91" fill="#E8EDF5"/>',
    over: '<path d="M44 66 L53 64 M76 52 L85 50" stroke="#2B2B33" stroke-width="3.2" opacity=".4" stroke-linecap="round"/><line x1="98" y1="128" x2="112" y2="100" stroke="#9AA5B5" stroke-width="5" stroke-linecap="round"/><circle cx="113" cy="98" r="7" fill="none" stroke="#9AA5B5" stroke-width="5"/>',
    hat: '<path d="M42 44 Q42 22 64 22 Q86 22 86 44Z" fill="#D62839"/><path d="M40 44 Q64 38 88 44 Q94 52 64 54 Q34 52 40 44Z" fill="#A81E2C"/><circle cx="64" cy="33" r="4" fill="#fff"/>',
  }] },
  piloto: { human: [mk({ skin: '#D49E7C', skinDark: '#BA8662', hair: '#2A1A12', mouth: 'smirk', brows: 'flat' }), {
    fill: '#7A4B2A',
    detail: '<path d="M44 88 Q64 100 84 88 L84 96 Q64 108 44 96Z" fill="#F4F0E8"/><path d="M26 112 Q40 104 54 112 Q42 113 26 120Z" fill="#F2C230"/><path d="M102 112 Q88 104 74 112 Q86 113 102 120Z" fill="#F2C230"/><circle cx="64" cy="114" r="5" fill="#E8EDF5"/>',
    hat: '<ellipse cx="38" cy="60" rx="7" ry="13" fill="#6B4A2B"/><ellipse cx="90" cy="60" rx="7" ry="13" fill="#6B4A2B"/><path d="M40 54 Q36 20 64 20 Q92 20 88 54 Q82 36 64 36 Q46 36 40 54Z" fill="#6B4A2B"/><circle cx="52" cy="34" r="9" fill="#9AD1FF" fill-opacity=".6" stroke="#C9A06B" stroke-width="3.2"/><circle cx="76" cy="34" r="9" fill="#9AD1FF" fill-opacity=".6" stroke="#C9A06B" stroke-width="3.2"/><line x1="61" y1="34" x2="67" y2="34" stroke="#C9A06B" stroke-width="3.2"/>',
  }] },
  mariachi: { human: [mk({ skin: '#C98B5E', skinDark: '#B0764A', hair: '#1B1B25', brows: 'arch' }), {
    fill: '#14141C',
    detail: [100, 108, 116, 124].map((y) => `<circle cx="64" cy="${y}" r="2.8" fill="#C9D3E0"/>`).join('') + '<path d="M50 92 L40 130 M78 92 L88 130" stroke="#C9D3E0" stroke-width="3" stroke-dasharray="3 3"/>',
    over: MUSTACHE('#1B1B25') + '<path d="M52 92 L64 96 L52 102Z M76 92 L64 96 L76 102Z" fill="#D62839"/>',
    hat: '<ellipse cx="64" cy="42" rx="46" ry="10" fill="#14141C" stroke="#C9D3E0" stroke-width="2.5"/><path d="M44 42 Q46 12 64 12 Q82 12 84 42Z" fill="#14141C"/><rect x="44" y="32" width="40" height="6" fill="#C9D3E0"/><circle cx="26" cy="43" r="2" fill="#C9D3E0"/><circle cx="40" cy="48" r="2" fill="#C9D3E0"/><circle cx="88" cy="48" r="2" fill="#C9D3E0"/><circle cx="102" cy="43" r="2" fill="#C9D3E0"/>',
  }] },
  dj: { human: [mk({ skin: '#8D5A3B', skinDark: '#76492F', hair: '#17120F', front: LINE, eyes: 'cool', brows: 'flat' }), {
    fill: '#7B3CFF',
    detail: '<path d="M0 100 L128 114" stroke="#2BD9FE" stroke-width="6"/><path d="M0 114 L128 126" stroke="#FF3CAC" stroke-width="6"/>',
    hat:
      '<path d="M38 58 Q38 18 64 18 Q90 18 90 58" fill="none" stroke="#1B1B25" stroke-width="6"/><rect x="31" y="46" width="13" height="28" rx="6" fill="#FF3CAC"/><rect x="84" y="46" width="13" height="28" rx="6" fill="#FF3CAC"/><rect x="35" y="52" width="5" height="16" rx="2.5" fill="#1B1B25"/><rect x="88" y="52" width="5" height="16" rx="2.5" fill="#1B1B25"/>' +
      '<rect x="44" y="51" width="18" height="11" rx="4" fill="#14141C"/><rect x="66" y="51" width="18" height="11" rx="4" fill="#14141C"/><line x1="62" y1="55" x2="66" y2="55" stroke="#14141C" stroke-width="2.4"/><path d="M48 54 L56 54 M70 54 L78 54" stroke="#2BD9FE" stroke-width="1.6"/>',
  }] },

  // ---- criaturas y robots
  robot: { raw: () =>
    '<line x1="64" y1="8" x2="64" y2="24" stroke="#8E9BB0" stroke-width="3"/><circle cx="64" cy="8" r="5" fill="#FF3CAC"/>' +
    torso('#3A4A63', '<circle cx="64" cy="108" r="8" fill="#F2C230"/><circle cx="64" cy="108" r="3" fill="#3A4A63"/><circle cx="30" cy="104" r="2.4" fill="#8E9BB0"/><circle cx="98" cy="104" r="2.4" fill="#8E9BB0"/>') +
    '<rect x="54" y="80" width="20" height="12" fill="#8E9BB0"/><rect x="26" y="44" width="7" height="22" rx="3" fill="#8E9BB0"/><rect x="95" y="44" width="7" height="22" rx="3" fill="#8E9BB0"/>' +
    '<rect x="32" y="24" width="64" height="58" rx="15" fill="#C9D3E0" stroke="#8E9BB0" stroke-width="3"/><rect x="40" y="33" width="48" height="38" rx="10" fill="#0B1F2E"/>' +
    '<rect x="45" y="40" width="15" height="15" rx="5" fill="#2BD9FE"/><rect x="68" y="40" width="15" height="15" rx="5" fill="#2BD9FE"/><circle cx="52" cy="45" r="2.4" fill="#fff"/><circle cx="75" cy="45" r="2.4" fill="#fff"/>' +
    '<rect x="48" y="60" width="32" height="7" rx="3.5" fill="#2BD9FE"/><path d="M56 60 V67 M64 60 V67 M72 60 V67" stroke="#0B1F2E" stroke-width="1.6"/>' },
  alien: { raw: () =>
    '<line x1="46" y1="24" x2="38" y2="6" stroke="#4DA832" stroke-width="3"/><circle cx="37" cy="5" r="4.5" fill="#FF3CAC"/><line x1="82" y1="24" x2="90" y2="6" stroke="#4DA832" stroke-width="3"/><circle cx="91" cy="5" r="4.5" fill="#FF3CAC"/>' +
    torso('#6C7A99', '<path d="M50 90 L64 104 L78 90" fill="none" stroke="#C9D3E0" stroke-width="3"/><circle cx="64" cy="116" r="5" fill="#2BD9FE"/>') +
    '<path d="M28 52 Q28 20 64 20 Q100 20 100 52 Q100 88 64 100 Q28 88 28 52Z" fill="#7BE05A" stroke="#4DA832" stroke-width="2"/>' +
    '<ellipse cx="47" cy="56" rx="12" ry="16" transform="rotate(-24 47 56)" fill="#14141C"/><ellipse cx="81" cy="56" rx="12" ry="16" transform="rotate(24 81 56)" fill="#14141C"/>' +
    '<ellipse cx="43" cy="50" rx="3.4" ry="5" transform="rotate(-24 43 50)" fill="#fff"/><ellipse cx="85" cy="50" rx="3.4" ry="5" transform="rotate(24 85 50)" fill="#fff"/>' +
    '<circle cx="62" cy="72" r="1.3" fill="#3C8A2A"/><circle cx="66" cy="72" r="1.3" fill="#3C8A2A"/><path d="M54 82 Q64 90 74 82" fill="none" stroke="#2F6B1F" stroke-width="2.8" stroke-linecap="round"/>' },

  // ---- mascotas
  perro: { raw: () =>
    torso('#D62839', '<path d="M50 90 L64 100 L78 90 L74 88 L64 94 L54 88Z" fill="#fff"/>') +
    '<ellipse cx="33" cy="58" rx="11" ry="21" fill="#A8642A" transform="rotate(12 33 58)"/><ellipse cx="95" cy="58" rx="11" ry="21" fill="#A8642A" transform="rotate(-12 95 58)"/>' +
    '<ellipse cx="64" cy="58" rx="29" ry="27" fill="#E0A458"/><ellipse cx="64" cy="73" rx="17" ry="13" fill="#F6DDB0"/>' +
    bigEye(51, 53) + bigEye(77, 53) +
    '<path d="M42 42 Q51 36 58 42 M70 42 Q77 36 86 42" stroke="#8A5220" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="64" cy="66" rx="7.5" ry="5.5" fill="#2B1B12"/><ellipse cx="62" cy="64.5" rx="2" ry="1.2" fill="#fff" opacity=".6"/>' +
    '<ellipse cx="64" cy="86" rx="6.5" ry="8" fill="#E8607A"/><path d="M64 71 V77 M64 77 Q56 84 50 77 M64 77 Q72 84 78 77" stroke="#2B1B12" stroke-width="2.8" fill="none" stroke-linecap="round"/>' },
  gato: { raw: () =>
    torso('#2F6FDB', '<path d="M52 90 Q64 100 76 90" stroke="#F2C230" stroke-width="4" fill="none"/>') +
    '<path d="M34 46 L38 14 L58 34Z" fill="#F08A3C"/><path d="M94 46 L90 14 L70 34Z" fill="#F08A3C"/><path d="M40 38 L42 24 L52 34Z" fill="#F4A6B0"/><path d="M88 38 L86 24 L76 34Z" fill="#F4A6B0"/>' +
    '<ellipse cx="64" cy="60" rx="31" ry="27" fill="#F59A4B"/><path d="M64 34 V46 M53 36 L56 47 M75 36 L72 47" stroke="#C25E12" stroke-width="3.2" stroke-linecap="round"/>' +
    '<ellipse cx="64" cy="73" rx="13" ry="9" fill="#FFE8CC"/>' +
    '<ellipse cx="50" cy="57" rx="7" ry="7.5" fill="#B7F34A" stroke="#00000033"/><ellipse cx="78" cy="57" rx="7" ry="7.5" fill="#B7F34A" stroke="#00000033"/>' +
    '<ellipse cx="50" cy="57" rx="2.2" ry="6" fill="#1B1B25"/><ellipse cx="78" cy="57" rx="2.2" ry="6" fill="#1B1B25"/><circle cx="52.5" cy="54" r="1.6" fill="#fff"/><circle cx="80.5" cy="54" r="1.6" fill="#fff"/>' +
    '<path d="M60 67 H68 L64 72Z" fill="#E8607A"/><path d="M64 72 Q60 79 54 75 M64 72 Q68 79 74 75" stroke="#6B3A1B" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '<path d="M30 68 L48 70 M30 76 L48 74 M98 68 L80 70 M98 76 L80 74" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>' },
  panda: { raw: () =>
    torso('#2B2B33', '<path d="M50 90 L64 100 L78 90" fill="none" stroke="#fff" stroke-width="3"/>') +
    '<circle cx="38" cy="34" r="11" fill="#1B1B25"/><circle cx="90" cy="34" r="11" fill="#1B1B25"/>' +
    '<ellipse cx="64" cy="60" rx="31" ry="28" fill="#fff" stroke="#00000022"/>' +
    '<ellipse cx="50" cy="56" rx="9" ry="11.5" transform="rotate(22 50 56)" fill="#1B1B25"/><ellipse cx="78" cy="56" rx="9" ry="11.5" transform="rotate(-22 78 56)" fill="#1B1B25"/>' +
    '<circle cx="51" cy="55" r="4" fill="#fff"/><circle cx="77" cy="55" r="4" fill="#fff"/><circle cx="52" cy="56" r="2.4" fill="#1B1B25"/><circle cx="76" cy="56" r="2.4" fill="#1B1B25"/>' +
    '<ellipse cx="64" cy="69" rx="7" ry="5" fill="#1B1B25"/><path d="M64 74 V78 M64 78 Q58 84 52 79 M64 78 Q70 84 76 79" stroke="#1B1B25" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
    '<circle cx="42" cy="72" r="4" fill="#FF8FA3" opacity=".5"/><circle cx="86" cy="72" r="4" fill="#FF8FA3" opacity=".5"/>' +
    '<rect x="100" y="86" width="7" height="44" rx="3" fill="#7BC043"/><path d="M107 98 Q120 92 122 82 Q110 86 107 98Z" fill="#5FA02E"/><path d="M100 108 Q88 104 86 94 Q98 96 100 108Z" fill="#5FA02E"/>' },
  zorro: { raw: () =>
    torso('#1F7A4D', '<path d="M52 90 Q64 100 76 90" stroke="#fff" stroke-width="4" fill="none"/>') +
    '<path d="M32 52 L28 12 L58 36Z" fill="#E8661C"/><path d="M96 52 L100 12 L70 36Z" fill="#E8661C"/><path d="M36 44 L34 24 L50 38Z" fill="#2B1B12"/><path d="M92 44 L94 24 L78 38Z" fill="#2B1B12"/>' +
    '<path d="M26 54 Q64 36 102 54 Q96 92 64 102 Q32 92 26 54Z" fill="#F07F2E"/><path d="M28 62 Q46 80 64 78 Q82 80 100 62 Q94 92 64 102 Q34 92 28 62Z" fill="#FFF3E6"/>' +
    '<path d="M42 58 Q51 50 60 60 Q51 66 42 58Z" fill="#fff" stroke="#00000033"/><path d="M86 58 Q77 50 68 60 Q77 66 86 58Z" fill="#fff" stroke="#00000033"/><circle cx="52" cy="59" r="3" fill="#1B1B25"/><circle cx="76" cy="59" r="3" fill="#1B1B25"/>' +
    '<path d="M42 50 L60 55 M86 50 L68 55" stroke="#8A3A0E" stroke-width="3.2" stroke-linecap="round"/><circle cx="64" cy="90" r="5" fill="#1B1B25"/><path d="M52 94 Q64 100 76 90" fill="none" stroke="#6B3A1B" stroke-width="2.6" stroke-linecap="round"/>' },
  buho: { raw: () =>
    torso('#8B5E3C', [0, 1, 2].map((r) => [30, 46, 62, 78, 94].map((x) => `<path d="M${x} ${104 + r * 9} q8 8 16 0" fill="none" stroke="#6B4528" stroke-width="2"/>`).join('')).join('')) +
    '<path d="M36 38 L40 12 L56 30Z" fill="#8B5E3C"/><path d="M92 38 L88 12 L72 30Z" fill="#8B5E3C"/>' +
    '<circle cx="64" cy="56" r="31" fill="#A9754A"/><circle cx="49" cy="56" r="16" fill="#F3E2C3"/><circle cx="79" cy="56" r="16" fill="#F3E2C3"/>' +
    '<circle cx="49" cy="56" r="10" fill="#FFC72C" stroke="#1B1B25" stroke-width="2"/><circle cx="79" cy="56" r="10" fill="#FFC72C" stroke="#1B1B25" stroke-width="2"/><circle cx="49" cy="56" r="5" fill="#1B1B25"/><circle cx="79" cy="56" r="5" fill="#1B1B25"/><circle cx="51" cy="54" r="1.8" fill="#fff"/><circle cx="81" cy="54" r="1.8" fill="#fff"/>' +
    '<path d="M36 42 Q46 48 58 45 M92 42 Q82 48 70 45" stroke="#5C3A1B" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M64 62 L57 72 L64 82 L71 72Z" fill="#F28C1B" stroke="#B35F00" stroke-width="1.4"/>' },
  toro: { raw: () =>
    torso('#D62839', '<path d="M50 90 L64 100 L78 90" fill="none" stroke="#fff" stroke-width="3"/>') +
    '<path d="M38 48 Q10 46 6 14 Q30 20 48 38Z" fill="#F3E7C9" stroke="#C9B88A" stroke-width="2"/><path d="M90 48 Q118 46 122 14 Q98 20 80 38Z" fill="#F3E7C9" stroke="#C9B88A" stroke-width="2"/>' +
    '<ellipse cx="28" cy="58" rx="12" ry="7" fill="#4A2E1E" transform="rotate(20 28 58)"/><ellipse cx="100" cy="58" rx="12" ry="7" fill="#4A2E1E" transform="rotate(-20 100 58)"/>' +
    '<path d="M34 40 Q64 30 94 40 Q102 70 86 92 Q64 102 42 92 Q26 70 34 40Z" fill="#5A3A26"/><ellipse cx="64" cy="48" rx="6" ry="17" fill="#F3EBDD"/>' +
    '<ellipse cx="64" cy="82" rx="18" ry="12" fill="#E9B7A5"/><ellipse cx="57" cy="82" rx="3.2" ry="4.4" fill="#5A2E2E"/><ellipse cx="71" cy="82" rx="3.2" ry="4.4" fill="#5A2E2E"/><circle cx="64" cy="92" r="5.5" fill="none" stroke="#F2C230" stroke-width="2.6"/>' +
    '<ellipse cx="50" cy="60" rx="6.5" ry="5.5" fill="#fff"/><ellipse cx="78" cy="60" rx="6.5" ry="5.5" fill="#fff"/><circle cx="51" cy="61" r="3" fill="#1B1B25"/><circle cx="77" cy="61" r="3" fill="#1B1B25"/><path d="M40 50 L58 57 M88 50 L70 57" stroke="#1B1B25" stroke-width="4" stroke-linecap="round"/>' },
  tiburon: { raw: () =>
    torso('#1F4FD6', '<path d="M50 90 L64 100 L78 90" fill="none" stroke="#fff" stroke-width="3"/>') +
    '<path d="M64 6 L50 40 L78 40Z" fill="#5C7A95"/>' +
    '<path d="M20 66 Q28 32 64 32 Q100 32 108 66 Q100 100 64 100 Q28 100 20 66Z" fill="#6F8FAE"/><path d="M26 74 Q64 112 102 74 Q100 100 64 100 Q28 100 26 74Z" fill="#E8F0F7"/>' +
    '<path d="M34 72 Q64 98 94 72 Q64 82 34 72Z" fill="#3A0E14"/>' +
    [40, 48, 56, 64, 72, 80, 88].map((x) => `<path d="M${x - 3} ${74 + Math.abs(x - 64) * -0.05} l3 7 l3 -7Z" fill="#fff"/>`).join('') +
    '<circle cx="44" cy="56" r="6.5" fill="#fff"/><circle cx="84" cy="56" r="6.5" fill="#fff"/><circle cx="45" cy="57" r="3.6" fill="#14141C"/><circle cx="83" cy="57" r="3.6" fill="#14141C"/><circle cx="46" cy="55.5" r="1.2" fill="#fff"/><circle cx="84" cy="55.5" r="1.2" fill="#fff"/>' +
    '<path d="M34 46 L52 52 M94 46 L76 52" stroke="#3E566E" stroke-width="3.4" stroke-linecap="round"/><path d="M24 68 l7 0 M24 73 l7 0 M104 68 l-7 0 M104 73 l-7 0" stroke="#3E566E" stroke-width="1.8"/>' },
  gorila: { raw: () =>
    torso('#3B3B44', '<ellipse cx="64" cy="110" rx="30" ry="20" fill="#5A4E4A"/>', 'M4 128 Q6 90 64 88 Q122 90 124 128Z') +
    '<circle cx="32" cy="60" r="8" fill="#2E2E36"/><circle cx="96" cy="60" r="8" fill="#2E2E36"/>' +
    '<ellipse cx="64" cy="56" rx="31" ry="31" fill="#3B3B44"/><ellipse cx="64" cy="44" rx="25" ry="9" fill="#2E2E36"/>' +
    '<path d="M40 56 Q64 44 88 56 Q94 82 64 88 Q34 82 40 56Z" fill="#6B5D58"/>' +
    '<ellipse cx="52" cy="56" rx="5.4" ry="4.6" fill="#fff"/><ellipse cx="76" cy="56" rx="5.4" ry="4.6" fill="#fff"/><circle cx="53" cy="57" r="3" fill="#1B1B25"/><circle cx="75" cy="57" r="3" fill="#1B1B25"/>' +
    '<path d="M42 50 L60 53 M86 50 L68 53" stroke="#1B1B25" stroke-width="4" stroke-linecap="round"/>' +
    '<ellipse cx="58" cy="68" rx="2.6" ry="3.4" fill="#2B1B12"/><ellipse cx="70" cy="68" rx="2.6" ry="3.4" fill="#2B1B12"/><path d="M52 77 Q64 86 76 77" fill="none" stroke="#2B1B12" stroke-width="3" stroke-linecap="round"/><path d="M57 78 H71" stroke="#fff" stroke-width="2.4"/>' },
};

export function renderAvatar(character: string, style: string, background: string): string | null {
  if (!isValidParts(character, style, background)) return null;
  let inner: string;
  if (style === 'unico') {
    const sp = SPECIAL[character];
    if (!sp) return null;
    inner = 'human' in sp ? compose(sp.human[0], sp.human[1]) : `<defs><clipPath id="bc"><path d="${BODY}"/></clipPath></defs>` + sp.raw();
  } else {
    inner = compose(CHARS[character], STYLE_FN[style](CHARS[character]));
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img">' +
    `<title>Avatar ${character} ${style}</title>` +
    BG[background]() +
    '<g transform="translate(64 106) scale(1.1) translate(-64 -106)">' +
    inner +
    '</g></svg>'
  );
}
