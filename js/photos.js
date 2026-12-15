// Maps categories and portfolio works to freely licensed illustrative photographs in assets/photos.
// Credits: data/photo-credits.json (shown on photo-credits.html). These are scene/equipment photos —
// never portraits of the fictional professionals, and never presented as their actual work.

export const CATEGORY_PHOTO = {
  cameraman: 'studio-camera', cinematographer: 'camera-lens', videographer: 'crane-shoot', photographer: 'lens-closeup',
  'drone-operator': 'drone', 'lighting-technician': 'stage-lights', gaffer: 'set-night',
  'video-editor': 'edit-suite', 'film-editor': 'film-can', colourist: 'control-room', 'vfx-artist': 'design-tablet',
  'motion-designer': 'design-tablet', '3d-artist': 'design-tablet', animator: 'pen-tablet',
  scriptwriter: 'typewriter', screenwriter: 'typewriter', copywriter: 'laptop', 'content-writer': 'laptop',
  director: 'clapperboard', 'assistant-director': 'clapper-board-2', 'creative-director': 'set-night', producer: 'press-cameras',
  'production-manager': 'crane-shoot', 'production-assistant': 'clapper-board-2',
  influencer: 'ring-light', celebrity: 'stage-lights', 'content-creator': 'kerala-curry', youtuber: 'ring-light',
  'instagram-creator': 'smartphone', actor: 'set-night', model: 'runway', anchor: 'news-set',
  'voice-over': 'microphone', 'dubbing-artist': 'microphone', 'sound-engineer': 'console-dark', 'audio-editor': 'mixing-desk',
  'music-composer': 'concert-band', 'music-producer': 'mixing-desk',
  'graphic-designer': 'pen-tablet', 'art-director': 'wedding-stage', 'set-designer': 'wedding-stage',
  'makeup-artist': 'makeup', hairstylist: 'makeup-brushes', 'costume-designer': 'runway',
  'social-media-manager': 'smartphone', 'digital-marketer': 'laptop', 'media-planner': 'laptop', 'event-manager': 'concert-red',
  other: 'tv-studio',
};

const SECONDARY = ['tv-studio', 'stage-lights', 'mixing-desk', 'set-night', 'control-room', 'press-cameras', 'concert-band', 'news-set'];

const THEMES = [
  [/food|restaurant|kitchen|chai|menu|flavour|bites|street/i, ['kerala-food', 'kerala-curry']],
  [/wedding/i, ['wedding-stage', 'concert-red']],
  [/backwater|aerial|tourism|coast|monsoon|ferry|tide|getaway|travel|resort/i, ['backwaters', 'backwaters-house']],
  [/concert|live|event|summit|hosting|music video/i, ['concert-band', 'concert-red', 'stage-lights']],
  [/fashion|editorial|period|costume|styling|makeup/i, ['runway', 'makeup', 'makeup-brushes']],
  [/podcast|voice|narration|jingle|score|track|mix|dub|sound/i, ['microphone', 'mixing-desk', 'console-dark']],
  [/script|story|copy|article|draft/i, ['typewriter', 'laptop']],
];

/** Photo key for a category. */
export const categoryPhoto = (category) => CATEGORY_PHOTO[category] || 'tv-studio';

/** Photo key for a portfolio work; `k` varies the frame for multi-item galleries. */
export function workPhoto(work, k = 0) {
  const text = `${work.title} ${work.type}`;
  const theme = THEMES.find(([re]) => re.test(text));
  const pool = [...(theme ? theme[1] : []), categoryPhoto(work.category), SECONDARY[(Number(String(work.id).replace(/\D/g, '')) || 0) % SECONDARY.length]];
  const unique = [...new Set(pool)];
  const seed = Number(String(work.id).replace(/\D/g, '')) || 0;
  return unique[(k + seed) % unique.length];
}

/** Relative URL (from the site root) for a photo key. */
// small: true → 720px, 'md' → 1200px, false → 1600px.
export const photoPath = (key, small = true) => `assets/photos/${key}${small === 'md' ? '-md' : small ? '-sm' : ''}.jpg`;
