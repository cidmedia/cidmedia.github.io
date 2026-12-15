// Generates the synthetic demonstration dataset in /data.
// Run: node tools/generate-data.mjs   (output is committed; the site never needs this at runtime)
// Every person, employer, job and application produced here is FICTIONAL.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Real-world content files are maintained by hand once created; pass --force to regenerate them.
const HAND_MAINTAINED = new Set(['company', 'founders', 'brands', 'services']);
const force = process.argv.includes('--force');
const out = (name, data) => {
  mkdirSync(join(root, 'data'), { recursive: true });
  if (HAND_MAINTAINED.has(name) && !force && existsSync(join(root, 'data', `${name}.json`))) return;
  writeFileSync(join(root, 'data', `${name}.json`), (HAND_MAINTAINED.has(name) ? JSON.stringify(data, null, 2) : JSON.stringify(data)) + '\n'); // generated data is minified
};

// Deterministic PRNG so the dataset is stable between runs.
let seed = 20261214;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const pickN = (arr, n) => { const c = [...arr]; const r = []; while (r.length < n && c.length) r.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return r; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pad = (n, w = 3) => String(n).padStart(w, '0');
const day = (iso, add) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + add); return d.toISOString().slice(0, 10); };
const DEMO_VERSION = 4;

// ---------------------------------------------------------------- company
out('company', {
  name: 'CID',
  fullName: 'Celebrities Influencers Direct You',
  platform: 'CID – Media Talent Network',
  tagline: 'Where Talent Meets Opportunity.',
  secondaryTagline: 'Discover. Showcase. Connect. Hire.',
  headline: 'Your Talent. Your Portfolio. Your Next Opportunity.',
  description: 'A dedicated professional network connecting media professionals, creative talent, influencers, celebrities, production houses, agencies and businesses.',
  market: 'Kerala and India, with future international expansion.',
  // Official channels are intentionally empty until CID confirms them. Empty channels stay hidden.
  contact: { whatsappNumber: '', email: '', enquiryFormUrl: '', officeAddress: '' },
  social: { instagram: '' },
});

// ---------------------------------------------------------------- founders & brands
out('founders', [
  {
    id: 'madly-yummy', slug: 'madly-yummy', name: 'Madly Yummy', initials: 'MY',
    designation: 'Co-Founder & Owner, CID',
    profession: 'Food Explorer, Influencer and Digital Content Creator',
    personalBrand: 'Madly Yummy',
    links: [{ label: 'Instagram', handle: '@madly_yummy', url: 'https://www.instagram.com/madly_yummy/', type: 'instagram' }],
    photo: null, approvedBio: null, instagramPosts: [], milestones: [],
  },
  {
    id: 'yadhil-m-iqbal', slug: 'yadhil-m-iqbal', name: 'Yadhil M Iqbal', initials: 'YI',
    designation: 'Co-Founder & Owner, CID',
    profession: 'Entrepreneur, Influencer and Content Creator',
    business: 'K-Town Kitchen', businessGroup: "Ikku Bhai's Group",
    links: [
      { label: 'Instagram', handle: '@yadil_m_iqbal', url: 'https://www.instagram.com/yadil_m_iqbal/', type: 'instagram' },
      { label: 'K-Town Kitchen', handle: '@ktown_kitchen', url: 'https://www.instagram.com/ktown_kitchen/', type: 'instagram' },
      { label: "Ikku Bhai's Group", handle: 'ikkubhaisgroup.com', url: 'https://ikkubhaisgroup.com/', type: 'web' },
    ],
    photo: null, approvedBio: null, instagramPosts: [], milestones: [],
  },
]);

out('brands', [
  { id: 'madly-yummy', name: 'Madly Yummy', initials: 'MY', kind: 'Personal brand · Food exploration & content', founderId: 'madly-yummy', url: 'https://www.instagram.com/madly_yummy/', urlLabel: 'Instagram @madly_yummy', description: 'The personal brand of co-founder Madly Yummy: food exploration, influencer content and digital storytelling.' },
  { id: 'ktown-kitchen', name: 'K-Town Kitchen', initials: 'KT', kind: 'Hospitality business', founderId: 'yadhil-m-iqbal', url: 'https://www.instagram.com/ktown_kitchen/', urlLabel: 'Instagram @ktown_kitchen', description: 'The official business of co-founder Yadhil M Iqbal.' },
  { id: 'ikku-bhais-group', name: "Ikku Bhai's Group", initials: 'IB', kind: 'Business group', founderId: 'yadhil-m-iqbal', url: 'https://ikkubhaisgroup.com/', urlLabel: 'ikkubhaisgroup.com', description: 'The business group associated with co-founder Yadhil M Iqbal.' },
]);

// ---------------------------------------------------------------- categories
const CAT = [
  // [id, name, group, icon]
  ['cameraman', 'Cameraman / Camera Operator', 'Camera & Visuals', 'camera'],
  ['cinematographer', 'Cinematographer', 'Camera & Visuals', 'film'],
  ['videographer', 'Videographer', 'Camera & Visuals', 'video'],
  ['photographer', 'Photographer', 'Camera & Visuals', 'image'],
  ['drone-operator', 'Drone Operator', 'Camera & Visuals', 'drone'],
  ['lighting-technician', 'Lighting Technician', 'Camera & Visuals', 'lightbulb'],
  ['gaffer', 'Gaffer', 'Camera & Visuals', 'zap'],
  ['video-editor', 'Video Editor', 'Post-Production', 'scissors'],
  ['film-editor', 'Film Editor', 'Post-Production', 'clapperboard'],
  ['colourist', 'Colourist', 'Post-Production', 'palette'],
  ['vfx-artist', 'VFX Artist', 'Post-Production', 'sparkles'],
  ['motion-designer', 'Motion Graphics Designer', 'Post-Production', 'layers'],
  ['3d-artist', '3D Artist', 'Post-Production', 'box'],
  ['animator', 'Animator', 'Post-Production', 'wand'],
  ['scriptwriter', 'Scriptwriter', 'Writing', 'pen'],
  ['screenwriter', 'Screenwriter', 'Writing', 'file-text'],
  ['copywriter', 'Copywriter', 'Writing', 'pen-tool'],
  ['content-writer', 'Content Writer', 'Writing', 'file-text'],
  ['director', 'Director', 'Direction & Production', 'clapperboard'],
  ['assistant-director', 'Assistant Director', 'Direction & Production', 'clapperboard'],
  ['creative-director', 'Creative Director', 'Direction & Production', 'target'],
  ['producer', 'Producer', 'Direction & Production', 'briefcase'],
  ['production-manager', 'Production Manager', 'Direction & Production', 'calendar'],
  ['production-assistant', 'Production Assistant', 'Direction & Production', 'users'],
  ['influencer', 'Influencer', 'Creators & On-Screen', 'sparkles'],
  ['celebrity', 'Celebrity', 'Creators & On-Screen', 'star'],
  ['content-creator', 'Content Creator', 'Creators & On-Screen', 'smartphone'],
  ['youtuber', 'YouTuber', 'Creators & On-Screen', 'play'],
  ['instagram-creator', 'Instagram Creator', 'Creators & On-Screen', 'instagram'],
  ['actor', 'Actor', 'Creators & On-Screen', 'user'],
  ['model', 'Model', 'Creators & On-Screen', 'user'],
  ['anchor', 'Anchor / Presenter', 'Creators & On-Screen', 'mic'],
  ['voice-over', 'Voice-over Artist', 'Audio & Music', 'mic'],
  ['dubbing-artist', 'Dubbing Artist', 'Audio & Music', 'mic'],
  ['sound-engineer', 'Sound Engineer', 'Audio & Music', 'headphones'],
  ['audio-editor', 'Audio Editor', 'Audio & Music', 'headphones'],
  ['music-composer', 'Music Composer', 'Audio & Music', 'music'],
  ['music-producer', 'Music Producer', 'Audio & Music', 'music'],
  ['graphic-designer', 'Graphic Designer', 'Design & Art', 'pen-tool'],
  ['art-director', 'Art Director', 'Design & Art', 'palette'],
  ['set-designer', 'Set Designer', 'Design & Art', 'building'],
  ['makeup-artist', 'Makeup Artist', 'Styling', 'brush'],
  ['hairstylist', 'Hairstylist', 'Styling', 'scissors'],
  ['costume-designer', 'Costume Designer', 'Styling', 'shirt'],
  ['social-media-manager', 'Social Media Manager', 'Marketing & Events', 'megaphone'],
  ['digital-marketer', 'Digital Marketer', 'Marketing & Events', 'trending-up'],
  ['media-planner', 'Media Planner', 'Marketing & Events', 'bar-chart'],
  ['event-manager', 'Event Manager', 'Marketing & Events', 'calendar'],
  ['other', 'Other Media Professional', 'Marketing & Events', 'award'],
];
out('categories', CAT.map(([id, name, group, icon], i) => ({ id, name, group, icon, order: i + 1, active: true })));
const catName = Object.fromEntries(CAT.map(([id, name]) => [id, name]));
const catGroup = Object.fromEntries(CAT.map(([id, , group]) => [id, group]));

// ---------------------------------------------------------------- skills
const SKILLS = {
  creative: ['Storytelling', 'Visual composition', 'Lighting design', 'Colour theory', 'Shot planning', 'Script analysis', 'Brand storytelling', 'Concept development', 'Food styling', 'Documentary style', 'Commercial production', 'Live coverage', 'Talent direction', 'Audience engagement', 'Trend research', 'Campaign strategy'],
  technical: ['Multi-camera setup', 'Gimbal operation', 'Focus pulling', 'Colour grading', 'Sound mixing', 'Motion tracking', 'Rotoscoping', '3D modelling', 'Aerial cinematography', 'Studio lighting', 'Location sound', 'Rigging', 'Retouching', 'Typography', 'Analytics reporting', 'SEO writing'],
  software: ['Adobe Premiere Pro', 'DaVinci Resolve', 'Final Cut Pro', 'After Effects', 'Photoshop', 'Lightroom', 'Illustrator', 'Blender', 'Cinema 4D', 'Nuke', 'Pro Tools', 'Logic Pro', 'Ableton Live', 'Final Draft', 'Celtx', 'Figma', 'Canva', 'Meta Business Suite'],
  equipment: ['Sony FX3', 'Sony A7S III', 'RED Komodo', 'ARRI Alexa Mini', 'Blackmagic Pocket 6K', 'Canon C70', 'DJI Ronin RS3', 'DJI Mavic 3 Pro', 'Aputure 600d', 'Sennheiser MKH 416', 'Zoom F6', 'Godox lighting kit', 'Prime lens set', 'Teleprompter rig'],
  languages: ['Malayalam', 'English', 'Hindi', 'Tamil', 'Arabic', 'Kannada'],
};
out('skills', SKILLS);

// ---------------------------------------------------------------- talent
const PEOPLE = [
  ['Aarav Menon', 'cinematographer', 'Kochi'], ['Diya Nair', 'video-editor', 'Thiruvananthapuram'],
  ['Rohan Pillai', 'cameraman', 'Kozhikode'], ['Meera Thomas', 'scriptwriter', 'Kochi'],
  ['Fathima Rahman', 'content-creator', 'Malappuram'], ['Kiran Joseph', 'photographer', 'Thrissur'],
  ['Anjali Varma', 'graphic-designer', 'Bengaluru'], ['Nikhil Das', 'motion-designer', 'Kochi'],
  ['Sneha Krishnan', 'influencer', 'Kochi'], ['Arjun Raghav', 'director', 'Chennai'],
  ['Lakshmi Iyer', 'voice-over', 'Thiruvananthapuram'], ['Sameer Ali', 'sound-engineer', 'Kozhikode'],
  ['Neha Mathew', 'makeup-artist', 'Kottayam'], ['Vishnu Prasad', 'drone-operator', 'Alappuzha'],
  ['Ayesha Kareem', 'social-media-manager', 'Kochi'], ['Gautham Suresh', 'colourist', 'Kochi'],
  ['Riya George', 'anchor', 'Thrissur'], ['Adil Hussain', 'music-composer', 'Kannur'],
  ['Parvathy Unni', 'costume-designer', 'Palakkad'], ['Joel Antony', 'vfx-artist', 'Hyderabad'],
  ['Hari Shankar', 'production-manager', 'Kochi'], ['Nila Babu', 'copywriter', 'Mumbai'],
  ['Sanjay Kurup', 'lighting-technician', 'Kollam'], ['Zara Sheikh', 'youtuber', 'Kozhikode'],
  ['Abhishek Nambiar', 'videographer', 'Kannur'], ['Shreya Menon', 'photographer', 'Kochi'],
  ['Midhun Raj', 'gaffer', 'Kochi'], ['Ananya Pillai', 'film-editor', 'Thiruvananthapuram'],
  ['Rahul Varghese', '3d-artist', 'Bengaluru'], ['Devika Suresh', 'animator', 'Kochi'],
  ['Akhil Mohan', 'screenwriter', 'Kozhikode'], ['Sana Fathima', 'content-writer', 'Malappuram'],
  ['Vivek Chandran', 'assistant-director', 'Kochi'], ['Tara Kurian', 'creative-director', 'Bengaluru'],
  ['Faisal Abdul', 'producer', 'Kozhikode'], ['Ammu Sebastian', 'production-assistant', 'Kottayam'],
  ['Nandana Ravi', 'instagram-creator', 'Kochi'], ['Siddharth Menon', 'actor', 'Kochi'],
  ['Elena Joseph', 'model', 'Thrissur'], ['Ashwin Kumar', 'dubbing-artist', 'Chennai'],
  ['Basil Thomas', 'audio-editor', 'Kochi'], ['Irfan Ahmed', 'music-producer', 'Kozhikode'],
  ['Maya Raghunath', 'art-director', 'Mumbai'], ['Jithin Paul', 'set-designer', 'Thrissur'],
  ['Reshma Nair', 'hairstylist', 'Kochi'], ['Kavya Prakash', 'digital-marketer', 'Kochi'],
  ['Arun Gopal', 'media-planner', 'Bengaluru'], ['Liya Mariam', 'event-manager', 'Kozhikode'],
  ['Hrithik Babu', 'cameraman', 'Palakkad'], ['Gopika Das', 'cinematographer', 'Kochi'],
  ['Naveen Philip', 'video-editor', 'Kollam'], ['Shahana Basheer', 'content-creator', 'Kozhikode'],
  ['Manu Thampi', 'drone-operator', 'Idukki'], ['Divya Unnikrishnan', 'makeup-artist', 'Thiruvananthapuram'],
  ['Alan Jacob', 'motion-designer', 'Kochi'], ['Pooja Rao', 'graphic-designer', 'Mangaluru'],
  ['Yusuf Kareem', 'sound-engineer', 'Kochi'], ['Krishna Priya', 'voice-over', 'Thrissur'],
  ['Sharon Mathews', 'social-media-manager', 'Kochi'], ['Ajmal Hassan', 'youtuber', 'Malappuram'],
  ['Neethu Francis', 'influencer', 'Kottayam'], ['Rejin Thomas', 'director', 'Kochi'],
  ['Athira Mohan', 'scriptwriter', 'Thiruvananthapuram'], ['Bilal Rasheed', 'colourist', 'Kochi'],
  ['Sreelakshmi K', 'anchor', 'Kochi'], ['Tony Augustine', 'vfx-artist', 'Kochi'],
  ['Meenakshi Varma', 'costume-designer', 'Thrissur'], ['Deepak Menon', 'production-manager', 'Bengaluru'],
  ['Hiba Noushad', 'copywriter', 'Kozhikode'], ['Roshan K', 'lighting-technician', 'Kochi'],
  ['Varun Iyer', 'music-composer', 'Chennai'], ['Aleena Shaji', 'photographer', 'Alappuzha'],
];
// Fallback profiles by discipline group for categories without a bespoke profile.
const GROUP_PROFILE = {
  'Camera & Visuals': { soft: ['DaVinci Resolve', 'Lightroom'], eq: ['Sony FX3', 'Aputure 600d', 'DJI Ronin RS3'], tech: ['Shot planning', 'Studio lighting', 'Visual composition'] },
  'Post-Production': { soft: ['Adobe Premiere Pro', 'After Effects', 'Blender'], eq: [], tech: ['Storytelling', 'Motion tracking', 'Colour grading'] },
  Writing: { soft: ['Final Draft', 'Celtx', 'Canva'], eq: [], tech: ['Storytelling', 'Script analysis', 'Concept development'] },
  'Direction & Production': { soft: ['Final Draft', 'Figma'], eq: [], tech: ['Shot planning', 'Commercial production', 'Talent direction'] },
  'Creators & On-Screen': { soft: ['Canva', 'Meta Business Suite'], eq: ['Teleprompter rig'], tech: ['Audience engagement', 'Brand storytelling', 'Live coverage'] },
  'Audio & Music': { soft: ['Pro Tools', 'Logic Pro'], eq: ['Sennheiser MKH 416', 'Zoom F6'], tech: ['Sound mixing', 'Location sound'] },
  'Design & Art': { soft: ['Illustrator', 'Photoshop', 'Figma'], eq: [], tech: ['Concept development', 'Colour theory', 'Typography'] },
  Styling: { soft: [], eq: [], tech: ['Colour theory', 'Talent direction', 'Concept development'] },
  'Marketing & Events': { soft: ['Meta Business Suite', 'Canva', 'Figma'], eq: [], tech: ['Campaign strategy', 'Analytics reporting', 'Trend research'] },
};
const FOCUS = ['ad films and brand campaigns', 'web series and digital content', 'events and live productions', 'films and music videos', 'hospitality and lifestyle brands'];
const profileFor = (category, i) => CAT_PROFILE[category] || { headline: `${catName[category]} for ${FOCUS[i % FOCUS.length]}`, ...GROUP_PROFILE[catGroup[category]] };
const AVAIL = [
  { status: 'available', label: 'Available now' },
  { status: 'soon', label: 'Available from 5 Jan 2027' },
  { status: 'available', label: 'Available now' },
  { status: 'busy', label: 'On assignment until Feb 2027' },
];
const EMPLOY = ['freelance', 'full-time', 'part-time', 'project'];
const MODES = ['onsite', 'remote', 'hybrid'];
const CAT_PROFILE = {
  cinematographer: { headline: 'Cinematographer for commercials, short films and music videos', soft: ['DaVinci Resolve', 'Adobe Premiere Pro'], eq: ['ARRI Alexa Mini', 'Sony FX3', 'Prime lens set', 'Aputure 600d'], tech: ['Lighting design', 'Shot planning', 'Focus pulling', 'Colour grading'] },
  'video-editor': { headline: 'Video editor for YouTube, reels and brand films', soft: ['Adobe Premiere Pro', 'After Effects', 'DaVinci Resolve'], eq: [], tech: ['Storytelling', 'Colour grading', 'Sound mixing', 'Motion tracking'] },
  cameraman: { headline: 'Camera operator for events, live shows and studio shoots', soft: ['Adobe Premiere Pro'], eq: ['Sony A7S III', 'Canon C70', 'DJI Ronin RS3'], tech: ['Multi-camera setup', 'Gimbal operation', 'Live coverage'] },
  scriptwriter: { headline: 'Scriptwriter for YouTube series, ads and short films', soft: ['Final Draft', 'Celtx'], eq: [], tech: ['Storytelling', 'Script analysis', 'Concept development', 'SEO writing'] },
  'content-creator': { headline: 'Food and lifestyle content creator', soft: ['Canva', 'Adobe Premiere Pro', 'Meta Business Suite'], eq: ['Sony FX3'], tech: ['Food styling', 'Audience engagement', 'Trend research'] },
  photographer: { headline: 'Commercial, product and event photographer', soft: ['Lightroom', 'Photoshop'], eq: ['Sony A7S III', 'Godox lighting kit', 'Prime lens set'], tech: ['Studio lighting', 'Retouching', 'Visual composition'] },
  'graphic-designer': { headline: 'Graphic designer for brand identities and campaigns', soft: ['Illustrator', 'Photoshop', 'Figma'], eq: [], tech: ['Typography', 'Brand storytelling', 'Concept development'] },
  'motion-designer': { headline: 'Motion graphics designer for ads and explainers', soft: ['After Effects', 'Cinema 4D', 'Illustrator'], eq: [], tech: ['Motion tracking', 'Typography', 'Storytelling'] },
  influencer: { headline: 'Lifestyle influencer and brand collaborator', soft: ['Canva', 'Meta Business Suite'], eq: [], tech: ['Audience engagement', 'Brand storytelling', 'Campaign strategy'] },
  director: { headline: 'Director for commercials and branded content', soft: ['Final Draft', 'Adobe Premiere Pro'], eq: [], tech: ['Talent direction', 'Shot planning', 'Commercial production'] },
  'voice-over': { headline: 'Bilingual voice-over artist (Malayalam / English)', soft: ['Pro Tools'], eq: ['Sennheiser MKH 416'], tech: ['Script analysis', 'Location sound'] },
  'sound-engineer': { headline: 'Sound engineer for film, ads and podcasts', soft: ['Pro Tools', 'Logic Pro'], eq: ['Zoom F6', 'Sennheiser MKH 416'], tech: ['Location sound', 'Sound mixing'] },
  'makeup-artist': { headline: 'Makeup artist for film, ads and weddings', soft: [], eq: [], tech: ['Talent direction', 'Colour theory'] },
  'drone-operator': { headline: 'Licensed-style drone operator for aerial cinematography', soft: ['DaVinci Resolve'], eq: ['DJI Mavic 3 Pro'], tech: ['Aerial cinematography', 'Shot planning'] },
  'social-media-manager': { headline: 'Social media manager for hospitality and lifestyle brands', soft: ['Meta Business Suite', 'Canva', 'Figma'], eq: [], tech: ['Campaign strategy', 'Analytics reporting', 'Trend research'] },
  colourist: { headline: 'Colourist for films, commercials and music videos', soft: ['DaVinci Resolve', 'Nuke'], eq: [], tech: ['Colour grading', 'Colour theory'] },
  anchor: { headline: 'Bilingual anchor and event presenter', soft: [], eq: ['Teleprompter rig'], tech: ['Live coverage', 'Audience engagement'] },
  'music-composer': { headline: 'Music composer for ads, films and reels', soft: ['Logic Pro', 'Ableton Live'], eq: [], tech: ['Sound mixing', 'Storytelling'] },
  'costume-designer': { headline: 'Costume designer for films and period ads', soft: ['Illustrator'], eq: [], tech: ['Concept development', 'Colour theory'] },
  'vfx-artist': { headline: 'VFX compositor and 3D generalist', soft: ['Nuke', 'Blender', 'After Effects'], eq: [], tech: ['Rotoscoping', '3D modelling', 'Motion tracking'] },
  'production-manager': { headline: 'Production manager for ad films and events', soft: ['Figma'], eq: [], tech: ['Commercial production', 'Shot planning'] },
  copywriter: { headline: 'Bilingual copywriter for brands and campaigns', soft: ['Figma', 'Canva'], eq: [], tech: ['Brand storytelling', 'SEO writing', 'Campaign strategy'] },
  'lighting-technician': { headline: 'Lighting technician for studio and location shoots', soft: [], eq: ['Aputure 600d', 'Godox lighting kit'], tech: ['Studio lighting', 'Rigging', 'Lighting design'] },
  youtuber: { headline: 'YouTuber covering food trails and travel', soft: ['Final Cut Pro', 'Canva'], eq: ['Sony FX3', 'DJI Ronin RS3'], tech: ['Audience engagement', 'Storytelling', 'Trend research'] },
};
const ORGS = ['Silverline Studios (demo)', 'Monsoon Frames (demo)', 'Backwater Digital (demo)', 'Lumen Ad Agency (demo)', 'Spice Route Media (demo)', 'Independent / Freelance'];
const SCHOOLS = ['Demo Institute of Film & Media, Kochi', 'Sample School of Visual Arts', 'Demo College of Communication', 'Example Academy of Sound & Music'];
const PALETTES = [
  ['#3b2a12', '#0b0b0b', 'rgba(243,215,122,0.55)'], ['#13243b', '#060a12', 'rgba(125,211,252,0.45)'],
  ['#3b1220', '#0b0507', 'rgba(251,113,133,0.45)'], ['#12342a', '#050c0a', 'rgba(74,222,128,0.4)'],
  ['#2a1a3b', '#08050c', 'rgba(192,132,252,0.45)'], ['#3b3012', '#0c0905', 'rgba(251,191,36,0.5)'],
  ['#1f2933', '#050607', 'rgba(192,192,192,0.45)'], ['#3b1d12', '#0c0604', 'rgba(251,146,60,0.45)'],
];

const talent = PEOPLE.map(([name, category, location], i) => {
  const p = profileFor(category, i);
  const exp = int(2, 14);
  const avail = AVAIL[i % AVAIL.length];
  const employment = pickN(EMPLOY, int(1, 3));
  if (i % 3 === 0 && !employment.includes('freelance')) employment.push('freelance');
  const workModes = pickN(MODES, int(1, 2));
  const languages = ['Malayalam', 'English', ...pickN(['Hindi', 'Tamil', 'Arabic', 'Kannada'], int(0, 2))];
  const creative = pickN(SKILLS.creative.filter((s) => !p.tech.includes(s)), 3);
  const startYear = 2026 - exp;
  const experience = [
    { title: catName[category], org: pick(ORGS), from: `${2026 - Math.min(exp, 3)}`, to: 'Present', summary: `Leads ${catName[category].toLowerCase()} work on branded content and campaigns (sample entry).` },
    { title: `Junior ${catName[category]}`, org: pick(ORGS), from: `${startYear}`, to: `${2026 - Math.min(exp, 3)}`, summary: 'Supported senior crew across commercial and digital productions (sample entry).' },
  ];
  const id = `t${pad(i + 1)}`;
  return {
    id, demo: true, name, initials: name.split(' ').map((w) => w[0]).join(''),
    headline: p.headline, category, extraCategories: category === 'cinematographer' ? ['cameraman'] : category === 'youtuber' ? ['content-creator'] : category === 'influencer' ? ['content-creator'] : [],
    location: `${location}, ${['Bengaluru', 'Chennai', 'Hyderabad', 'Mumbai'].includes(location) ? 'India' : 'Kerala'}`,
    city: location, languages,
    summary: `${name.split(' ')[0]} is a fictional ${catName[category].toLowerCase()} profile created to demonstrate how CID presents media professionals: ${p.headline.toLowerCase()}, with ${exp} years of sample experience.`,
    experienceYears: exp,
    availability: avail,
    employment, workModes,
    skills: [...p.tech, ...creative],
    technicalSkills: p.tech, creativeSkills: creative,
    software: p.soft, equipment: p.eq,
    experience,
    education: [{ course: pick(['Diploma in Film Production', 'BA Visual Communication', 'Certificate in Digital Media', 'BSc Multimedia']), school: pick(SCHOOLS), year: `${startYear - 1}` }],
    certifications: i % 2 === 0 ? [`${p.soft[0] || 'Production'} certification (sample)`] : [],
    achievements: i % 3 === 0 ? ['Featured in a sample showcase reel'] : [],
    links: { instagram: '', youtube: '', vimeo: '', website: '' },
    hasCV: i % 7 !== 6, hasPortfolio: true,
    cvUpdated: day('2026-09-01', int(0, 100)),
    featured: i < 10 || i % 5 === 0,
    createdAt: day('2026-06-01', i * 7),
    verification: ['approved', 'approved', 'approved', 'pending', 'approved', 'under-review'][i % 6],
    active: i !== 22,
    palette: i % PALETTES.length,
  };
});
out('talent', talent);

// ---------------------------------------------------------------- portfolios
const WORK_TYPES = {
  cinematographer: [['Cinematography', 'Monsoon Coastline — Commercial Film', 'video'], ['Showreel', 'Cinematography Showreel 2026', 'video'], ['Short Film', 'The Last Ferry — Short Film', 'video']],
  'video-editor': [['Video Editing', 'Food Trail Series — Edit', 'video'], ['Before & After', 'Colour & Cut — Before/After Reel', 'video'], ['Motion Graphics', 'Channel Intro Package', 'video']],
  cameraman: [['Cinematography', 'Live Concert Multi-cam Coverage', 'video'], ['Event Coverage', 'Corporate Summit Highlights', 'video']],
  scriptwriter: [['Scriptwriting', 'Kitchen Tales — Web Series Script', 'script'], ['Scriptwriting', '30s Ad Script: Morning Chai', 'script'], ['Short Film', 'Story Concept: Night Market', 'script']],
  'content-creator': [['Social Media Reels', 'Street Food Reel Series', 'video'], ['Influencer Campaign', 'Restaurant Launch Campaign', 'image']],
  photographer: [['Photography', 'Spice Market Portraits', 'image'], ['Commercial Advertisement', 'Product Photography Set', 'image'], ['Photography', 'Wedding Story Gallery', 'image']],
  'graphic-designer': [['Graphic Design', 'Café Brand Identity', 'image'], ['Graphic Design', 'Festival Poster Series', 'image']],
  'motion-designer': [['Motion Graphics', 'Explainer: How UPI Works (sample)', 'video'], ['Motion Graphics', 'Logo Reveal Collection', 'video']],
  influencer: [['Influencer Campaign', 'Lifestyle Brand Collaboration', 'image'], ['Social Media Reels', 'Weekend Getaway Reels', 'video']],
  director: [['Creative Direction', 'Spec Ad: Hometown Flavours', 'video'], ['Short Film', 'Short Film: Tide', 'video']],
  'voice-over': [['Voice-over', 'Malayalam Ad Voice Samples', 'audio'], ['Voice-over', 'Documentary Narration Sample', 'audio']],
  'sound-engineer': [['Music Production', 'Podcast Mix & Master', 'audio'], ['Sound Design', 'Short Film Sound Design', 'audio']],
  'makeup-artist': [['Makeup', 'Editorial Makeup Looks', 'image'], ['Makeup', 'Period Film Character Looks', 'image']],
  'drone-operator': [['Cinematography', 'Aerial Backwaters Reel', 'video']],
  'social-media-manager': [['Influencer Campaign', 'Hospitality Brand Growth Campaign', 'image'], ['Social Media Reels', 'Content Calendar Showcase', 'doc']],
  colourist: [['Colour Grading', 'Music Video Grade', 'video'], ['Before & After', 'Grade Breakdown Reel', 'video']],
  anchor: [['Presenting', 'Event Hosting Reel', 'video']],
  'music-composer': [['Music Production', 'Ad Jingle Collection', 'audio'], ['Music Production', 'Short Film Score', 'audio']],
  'costume-designer': [['Costume Design', 'Period Drama Costume Board', 'image']],
  'vfx-artist': [['VFX', 'Compositing Breakdown Reel', 'video'], ['3D', 'Product Render Series', 'image']],
  'production-manager': [['Production', 'Ad Film Production Schedule (sample)', 'doc']],
  copywriter: [['Copywriting', 'Campaign Copy Deck', 'doc'], ['Commercial Advertisement', 'Radio Spot Scripts', 'script']],
  'lighting-technician': [['Lighting', 'Studio Lighting Setups', 'image']],
  youtuber: [['Social Media Reels', 'Food Trail Vlog Episode', 'video'], ['Influencer Campaign', 'Brand Integration Sample', 'video']],
};
const TYPE_ICON = { video: 'film', image: 'image', script: 'file-text', audio: 'headphones', doc: 'file-text' };
const portfolios = [];
let w = 0;
for (const t of talent) {
  const GROUP_WORKS = {
    'Camera & Visuals': [['Cinematography', 'Brand Film Frames', 'video'], ['Photography', 'Location Lighting Study', 'image']],
    'Post-Production': [['Video Editing', 'Promo Cut Breakdown', 'video'], ['Animation', 'Character Animation Reel', 'video']],
    Writing: [['Scriptwriting', 'Pilot Episode Draft', 'script'], ['Copywriting', 'Long-form Article Samples', 'doc']],
    'Direction & Production': [['Production', 'Shoot Plan & Call Sheets (sample)', 'doc'], ['Creative Direction', 'Campaign Concept Board', 'image']],
    'Creators & On-Screen': [['Social Media Reels', 'Reel Series Highlights', 'video'], ['Presenting', 'On-camera Showreel', 'video']],
    'Audio & Music': [['Music Production', 'Original Track Samples', 'audio'], ['Sound Design', 'Dub & Mix Samples', 'audio']],
    'Design & Art': [['Art Direction', 'Set Design Moodboard', 'image'], ['Graphic Design', 'Campaign Key Visuals', 'image']],
    Styling: [['Styling', 'Editorial Hair & Styling Looks', 'image']],
    'Marketing & Events': [['Campaign', 'Launch Campaign Report (sample)', 'doc'], ['Event Coverage', 'Event Production Highlights', 'video']],
  };
  const list = WORK_TYPES[t.category] || GROUP_WORKS[catGroup[t.category]] || [['Creative Direction', 'Sample Project', 'image']];
  list.forEach(([type, title, media], idx) => {
    w += 1;
    const n = int(3, 6);
    portfolios.push({
      id: `w${pad(w)}`, demo: true, talentId: t.id, title, type, mediaKind: media,
      category: t.category, role: catName[t.category],
      client: idx === 0 ? 'Fictional client (demo)' : 'Personal project',
      date: day('2025-10-01', int(0, 400)),
      tools: [...t.software, ...t.equipment].slice(0, 4),
      skills: t.skills.slice(0, 3),
      description: `A demonstration portfolio entry showing how a ${t.role || catName[t.category].toLowerCase()} can present ${type.toLowerCase()} work on CID. No real client work or media is shown.`,
      media: Array.from({ length: n }, (_, k) => ({ kind: media, icon: TYPE_ICON[media], caption: `${title} — ${media === 'script' ? 'page' : media === 'audio' ? 'track' : 'frame'} ${k + 1}`, palette: (t.palette + k) % PALETTES.length })),
      links: [],
      featured: idx === 0,
      order: idx + 1,
      status: w % 9 === 0 ? 'pending' : 'approved',
      palette: (t.palette + idx) % PALETTES.length,
    });
  });
}
out('portfolios', portfolios);

// ---------------------------------------------------------------- employers
const employers = [
  ['e001', 'Silverline Studios', 'Film production house', 'Kochi'],
  ['e002', 'Monsoon Frames Productions', 'Advertising & ad films', 'Kochi'],
  ['e003', 'Backwater Digital', 'Digital media company', 'Alappuzha'],
  ['e004', 'Lumen Ad Agency', 'Creative agency', 'Bengaluru'],
  ['e005', 'Spice Route Media', 'YouTube channel network', 'Kozhikode'],
  ['e006', 'Coastal Weddings Co.', 'Wedding production company', 'Thrissur'],
  ['e007', 'Malabar Bites Restaurants', 'Restaurant & hospitality brand', 'Kozhikode'],
  ['e008', 'Kochi Creators Collective', 'Influencer marketing agency', 'Kochi'],
  ['e009', 'Periyar Pictures', 'Film production house', 'Kochi'],
  ['e010', 'Arabian Sea Broadcasting', 'Regional TV channel', 'Thiruvananthapuram'],
  ['e011', 'Greenleaf Ayurveda Resorts', 'Hospitality & wellness brand', 'Munnar'],
  ['e012', 'Pixel Kerala Animation', 'Animation & VFX studio', 'Kochi'],
  ['e013', 'Malayalam Beats Records', 'Music label', 'Kozhikode'],
  ['e014', 'Trivandrum Tech Park Events', 'Corporate events company', 'Thiruvananthapuram'],
  ['e015', 'Coconut Grove Fashion', 'Fashion & apparel brand', 'Kochi'],
  ['e016', 'Nila Streaming', 'OTT streaming platform', 'Bengaluru'],
].map(([id, name, industry, city], i) => ({ id, demo: true, name: `${name}`, displayName: `${name} (demo)`, initials: name.split(' ').map((s) => s[0]).join('').slice(0, 2), industry, city, verified: i % 3 !== 2, since: day('2026-05-01', i * 11), contactPerson: 'Demo contact', activeJobs: 0 }));
out('employers', employers);

// ---------------------------------------------------------------- jobs
const JOBS = [
  ['Freelance Cameraman', 'cameraman', 'e006', 'freelance', 'Thrissur, Kerala', 'onsite', [2, 5], ['Multi-camera setup', 'Gimbal operation', 'Live coverage'], 'Per-day rate on request', 3, '3 weekends'],
  ['Full-Time Video Editor', 'video-editor', 'e005', 'full-time', 'Kozhikode, Kerala', 'hybrid', [2, 6], ['Adobe Premiere Pro', 'Colour grading', 'Storytelling'], 'Not disclosed (demo)', 2, 'Permanent'],
  ['Scriptwriter for YouTube Channel', 'scriptwriter', 'e005', 'part-time', 'Remote', 'remote', [1, 4], ['Storytelling', 'Script analysis', 'SEO writing'], 'Per-episode fee (demo)', 1, '6 months'],
  ['Food Content Creator', 'content-creator', 'e007', 'project', 'Kozhikode, Kerala', 'onsite', [1, 5], ['Food styling', 'Audience engagement', 'Trend research'], 'Project fee on request', 2, '8 weeks'],
  ['Cinematographer for Commercial Shoot', 'cinematographer', 'e002', 'contract', 'Kochi, Kerala', 'onsite', [5, 12], ['Lighting design', 'Shot planning', 'Colour grading'], 'Not disclosed (demo)', 1, '5 shoot days'],
  ['Social Media Manager', 'social-media-manager', 'e008', 'full-time', 'Kochi, Kerala', 'hybrid', [3, 7], ['Campaign strategy', 'Analytics reporting', 'Meta Business Suite'], 'Not disclosed (demo)', 1, 'Permanent'],
  ['Motion Graphics Designer', 'motion-designer', 'e004', 'freelance', 'Bengaluru, India', 'remote', [2, 6], ['After Effects', 'Motion tracking', 'Typography'], 'Per-project (demo)', 2, '3 months'],
  ['Production Assistant', 'production-assistant', 'e001', 'temporary', 'Kochi, Kerala', 'onsite', [0, 2], ['Shot planning', 'Commercial production'], 'Daily allowance (demo)', 4, '6 weeks'],
  ['Photographer — Restaurant Menu Shoot', 'photographer', 'e007', 'project', 'Kozhikode, Kerala', 'onsite', [2, 8], ['Studio lighting', 'Food styling', 'Retouching'], 'Project fee on request', 1, '4 days'],
  ['Colourist for Music Video', 'colourist', 'e002', 'freelance', 'Remote', 'remote', [3, 10], ['DaVinci Resolve', 'Colour grading'], 'Per-project (demo)', 1, '2 weeks'],
  ['Drone Operator — Tourism Film', 'drone-operator', 'e003', 'contract', 'Alappuzha, Kerala', 'onsite', [2, 6], ['Aerial cinematography', 'DJI Mavic 3 Pro'], 'Not disclosed (demo)', 1, '10 days'],
  ['Bilingual Anchor for Event Series', 'anchor', 'e008', 'project', 'Thrissur, Kerala', 'onsite', [2, 8], ['Live coverage', 'Audience engagement'], 'Per-event fee (demo)', 1, '4 events'],
  ['Makeup Artist — Ad Film', 'makeup-artist', 'e002', 'freelance', 'Kochi, Kerala', 'onsite', [2, 10], ['Colour theory', 'Talent direction'], 'Per-day rate on request', 2, '3 shoot days'],
  ['Graphic Designer (Internship)', 'graphic-designer', 'e004', 'internship', 'Bengaluru, India', 'hybrid', [0, 1], ['Illustrator', 'Typography', 'Figma'], 'Stipend (demo)', 2, '6 months'],
  ['Sound Engineer for Podcast Network', 'sound-engineer', 'e003', 'part-time', 'Remote', 'remote', [2, 6], ['Pro Tools', 'Sound mixing'], 'Not disclosed (demo)', 1, 'Ongoing'],
  ['VFX Artist — Feature Film', 'vfx-artist', 'e001', 'contract', 'Hyderabad, India', 'hybrid', [3, 9], ['Nuke', 'Rotoscoping', 'Motion tracking'], 'Not disclosed (demo)', 3, '4 months'],
  ['Voice-over Artist (Malayalam)', 'voice-over', 'e004', 'freelance', 'Remote', 'remote', [1, 8], ['Script analysis', 'Pro Tools'], 'Per-script fee (demo)', 1, '1 week'],
  ['Director of Photography — Web Series', 'cinematographer', 'e016', 'contract', 'Kochi, Kerala', 'onsite', [6, 15], ['Lighting design', 'Shot planning', 'ARRI Alexa Mini'], '₹25,000–40,000 / day (demo)', 1, '30 shoot days'],
  ['Studio Camera Operator', 'cameraman', 'e010', 'full-time', 'Thiruvananthapuram, Kerala', 'onsite', [2, 6], ['Multi-camera setup', 'Live coverage'], '₹35,000–50,000 / month (demo)', 3, 'Permanent'],
  ['Wedding Videographer', 'videographer', 'e006', 'freelance', 'Thrissur, Kerala', 'onsite', [1, 5], ['Gimbal operation', 'Storytelling', 'Shot planning'], 'Per-event fee (demo)', 4, 'Season (Dec–Mar)'],
  ['Film Editor — Feature Documentary', 'film-editor', 'e009', 'contract', 'Kochi, Kerala', 'hybrid', [5, 12], ['DaVinci Resolve', 'Storytelling'], 'Not disclosed (demo)', 1, '5 months'],
  ['2D Animator', 'animator', 'e012', 'full-time', 'Kochi, Kerala', 'onsite', [1, 5], ['After Effects', 'Storytelling'], '₹30,000–55,000 / month (demo)', 4, 'Permanent'],
  ['3D Generalist', '3d-artist', 'e012', 'full-time', 'Kochi, Kerala', 'hybrid', [2, 7], ['Blender', '3D modelling'], '₹45,000–80,000 / month (demo)', 2, 'Permanent'],
  ['Screenwriter — OTT Thriller', 'screenwriter', 'e016', 'contract', 'Remote', 'remote', [4, 12], ['Storytelling', 'Script analysis', 'Final Draft'], 'Per-episode fee (demo)', 2, '6 months'],
  ['Content Writer — Travel & Wellness', 'content-writer', 'e011', 'part-time', 'Remote', 'remote', [1, 4], ['SEO writing', 'Brand storytelling'], 'Per-word fee (demo)', 1, 'Ongoing'],
  ['Assistant Director — Feature Film', 'assistant-director', 'e009', 'contract', 'Kochi, Kerala', 'onsite', [2, 6], ['Shot planning', 'Talent direction'], 'Not disclosed (demo)', 2, '4 months'],
  ['Creative Director — Brand Studio', 'creative-director', 'e004', 'full-time', 'Bengaluru, India', 'hybrid', [8, 15], ['Concept development', 'Campaign strategy', 'Brand storytelling'], 'Not disclosed (demo)', 1, 'Permanent'],
  ['Line Producer', 'producer', 'e009', 'contract', 'Kochi, Kerala', 'onsite', [5, 12], ['Commercial production', 'Shot planning'], 'Not disclosed (demo)', 1, '6 months'],
  ['Production Assistants — Music Video', 'production-assistant', 'e013', 'temporary', 'Kozhikode, Kerala', 'onsite', [0, 2], ['Commercial production'], 'Daily allowance (demo)', 6, '5 days'],
  ['Instagram Creator — Resort Campaign', 'instagram-creator', 'e011', 'project', 'Munnar, Kerala', 'onsite', [1, 5], ['Audience engagement', 'Brand storytelling'], 'Stay + fee (demo)', 3, '2 weeks'],
  ['Actors — TV Commercial (Family)', 'actor', 'e002', 'project', 'Kochi, Kerala', 'onsite', [0, 10], ['Talent direction'], 'Per-day fee (demo)', 4, '2 shoot days'],
  ['Models — Festive Collection Shoot', 'model', 'e015', 'project', 'Kochi, Kerala', 'onsite', [0, 6], ['Visual composition'], 'Per-day fee (demo)', 5, '3 shoot days'],
  ['Dubbing Artist (Malayalam / Tamil)', 'dubbing-artist', 'e016', 'freelance', 'Chennai, India', 'onsite', [1, 8], ['Script analysis'], 'Per-reel fee (demo)', 3, '1 month'],
  ['Audio Editor — Podcasts', 'audio-editor', 'e003', 'part-time', 'Remote', 'remote', [1, 4], ['Pro Tools', 'Sound mixing'], 'Per-episode fee (demo)', 2, 'Ongoing'],
  ['Music Producer — Indie Album', 'music-producer', 'e013', 'project', 'Kozhikode, Kerala', 'hybrid', [3, 10], ['Ableton Live', 'Sound mixing'], 'Not disclosed (demo)', 1, '3 months'],
  ['Art Director — Ad Film', 'art-director', 'e002', 'freelance', 'Kochi, Kerala', 'onsite', [4, 10], ['Concept development', 'Colour theory'], 'Per-project (demo)', 1, '2 weeks'],
  ['Set Designer — Studio Show', 'set-designer', 'e010', 'contract', 'Thiruvananthapuram, Kerala', 'onsite', [3, 9], ['Concept development', 'Rigging'], 'Not disclosed (demo)', 1, '3 months'],
  ['Hairstylist — Fashion Week', 'hairstylist', 'e015', 'temporary', 'Kochi, Kerala', 'onsite', [2, 8], ['Colour theory', 'Talent direction'], 'Per-day fee (demo)', 3, '4 days'],
  ['Digital Marketing Executive', 'digital-marketer', 'e007', 'full-time', 'Kozhikode, Kerala', 'hybrid', [1, 4], ['Campaign strategy', 'Analytics reporting', 'Meta Business Suite'], '₹25,000–40,000 / month (demo)', 1, 'Permanent'],
  ['Media Planner', 'media-planner', 'e004', 'full-time', 'Bengaluru, India', 'hybrid', [3, 7], ['Campaign strategy', 'Analytics reporting'], 'Not disclosed (demo)', 1, 'Permanent'],
  ['Event Manager — Corporate Summit', 'event-manager', 'e014', 'contract', 'Thiruvananthapuram, Kerala', 'onsite', [3, 8], ['Live coverage', 'Commercial production'], 'Not disclosed (demo)', 2, '2 months'],
  ['Event Photographer', 'photographer', 'e014', 'freelance', 'Thiruvananthapuram, Kerala', 'onsite', [1, 5], ['Studio lighting', 'Retouching', 'Live coverage'], 'Per-event fee (demo)', 2, '6 events'],
  ['Fashion Photographer', 'photographer', 'e015', 'project', 'Kochi, Kerala', 'onsite', [3, 10], ['Studio lighting', 'Visual composition', 'Retouching'], 'Project fee on request', 1, '1 week'],
  ['Gaffer — Feature Film', 'gaffer', 'e009', 'contract', 'Kochi, Kerala', 'onsite', [5, 12], ['Lighting design', 'Rigging', 'Aputure 600d'], 'Not disclosed (demo)', 1, '45 shoot days'],
  ['Lighting Crew — Live Concert', 'lighting-technician', 'e013', 'temporary', 'Kozhikode, Kerala', 'onsite', [1, 5], ['Studio lighting', 'Rigging'], 'Daily allowance (demo)', 4, '3 days'],
  ['YouTube Host — Food Show', 'youtuber', 'e005', 'contract', 'Kozhikode, Kerala', 'onsite', [2, 8], ['Audience engagement', 'Storytelling'], 'Per-episode fee (demo)', 1, '12 episodes'],
  ['Influencers — Restaurant Opening', 'influencer', 'e007', 'project', 'Kozhikode, Kerala', 'onsite', [1, 6], ['Audience engagement', 'Campaign strategy'], 'Per-post fee (demo)', 6, '1 day'],
  ['News Anchor (Bilingual)', 'anchor', 'e010', 'full-time', 'Thiruvananthapuram, Kerala', 'onsite', [3, 10], ['Live coverage', 'Audience engagement'], 'Not disclosed (demo)', 1, 'Permanent'],
  ['Video Editor — Reels & Shorts', 'video-editor', 'e008', 'freelance', 'Remote', 'remote', [1, 4], ['Adobe Premiere Pro', 'Motion tracking'], 'Per-reel fee (demo)', 3, 'Ongoing'],
  ['Senior Video Editor — OTT Promos', 'video-editor', 'e016', 'full-time', 'Bengaluru, India', 'hybrid', [5, 10], ['Adobe Premiere Pro', 'After Effects', 'Storytelling'], '₹80,000–1,20,000 / month (demo)', 1, 'Permanent'],
  ['Colourist — Feature Film', 'colourist', 'e009', 'contract', 'Kochi, Kerala', 'onsite', [5, 12], ['DaVinci Resolve', 'Colour grading', 'Colour theory'], 'Not disclosed (demo)', 1, '6 weeks'],
  ['Drone Pilot — Resort Promo', 'drone-operator', 'e011', 'project', 'Munnar, Kerala', 'onsite', [2, 6], ['Aerial cinematography', 'DJI Mavic 3 Pro'], 'Project fee on request', 1, '3 days'],
  ['Makeup & Hair Team — Wedding Season', 'makeup-artist', 'e006', 'freelance', 'Thrissur, Kerala', 'onsite', [2, 8], ['Colour theory'], 'Per-event fee (demo)', 4, 'Season (Dec–Mar)'],
  ['Costume Designer — Period Web Series', 'costume-designer', 'e016', 'contract', 'Kochi, Kerala', 'onsite', [4, 12], ['Concept development', 'Colour theory'], 'Not disclosed (demo)', 1, '5 months'],
  ['Graphic Designer — Social Media', 'graphic-designer', 'e007', 'full-time', 'Kozhikode, Kerala', 'onsite', [1, 4], ['Photoshop', 'Typography', 'Canva'], '₹22,000–35,000 / month (demo)', 1, 'Permanent'],
  ['Motion Designer — Channel Branding', 'motion-designer', 'e010', 'contract', 'Thiruvananthapuram, Kerala', 'hybrid', [3, 8], ['After Effects', 'Cinema 4D', 'Typography'], 'Not disclosed (demo)', 1, '3 months'],
  ['Sound Recordist — Documentary', 'sound-engineer', 'e009', 'freelance', 'Idukki, Kerala', 'onsite', [3, 9], ['Location sound', 'Zoom F6'], 'Per-day rate on request', 1, '20 shoot days'],
  ['Composer — Short Film Score', 'music-composer', 'e009', 'project', 'Remote', 'remote', [2, 10], ['Logic Pro', 'Storytelling'], 'Per-project (demo)', 1, '6 weeks'],
  ['Copywriter — Bilingual Campaigns', 'copywriter', 'e008', 'full-time', 'Kochi, Kerala', 'hybrid', [2, 6], ['Brand storytelling', 'Campaign strategy'], '₹35,000–55,000 / month (demo)', 1, 'Permanent'],
  ['Social Media Manager — Resort Group', 'social-media-manager', 'e011', 'full-time', 'Kochi, Kerala', 'hybrid', [3, 7], ['Campaign strategy', 'Meta Business Suite', 'Analytics reporting'], 'Not disclosed (demo)', 1, 'Permanent'],
  ['VFX Compositor — OTT Series', 'vfx-artist', 'e012', 'contract', 'Kochi, Kerala', 'onsite', [2, 7], ['Nuke', 'Rotoscoping'], 'Not disclosed (demo)', 4, '6 months'],
  ['Scriptwriter — Brand Films', 'scriptwriter', 'e004', 'freelance', 'Remote', 'remote', [2, 6], ['Storytelling', 'Brand storytelling'], 'Per-script fee (demo)', 2, 'Ongoing'],
  ['Production Manager — Music Video', 'production-manager', 'e013', 'project', 'Kozhikode, Kerala', 'onsite', [3, 8], ['Commercial production', 'Shot planning'], 'Project fee on request', 1, '3 weeks'],
  ['Food Content Creators — Menu Launch', 'content-creator', 'e011', 'project', 'Munnar, Kerala', 'onsite', [1, 5], ['Food styling', 'Audience engagement'], 'Stay + fee (demo)', 3, '1 week'],
  ['Freelance Cameraman — Corporate Events', 'cameraman', 'e014', 'freelance', 'Thiruvananthapuram, Kerala', 'onsite', [2, 6], ['Multi-camera setup', 'Live coverage'], 'Per-event fee (demo)', 2, '8 events'],
];
const jobs = JOBS.map(([title, category, employerId, type, location, mode, [minE, maxE], skills, comp, positions, duration], i) => ({
  id: `j${pad(i + 1)}`, demo: true, title, category, employerId, employmentType: type, location, workMode: mode,
  experience: { min: minE, max: maxE }, skills, compensation: comp, positions, duration,
  description: `This is a SAMPLE listing created to demonstrate CID's job board. ${employers.find((e) => e.id === employerId).name}, a fictional ${employers.find((e) => e.id === employerId).industry.toLowerCase()}, is looking for ${positions > 1 ? `${positions} people` : 'one person'} for the role of ${title.toLowerCase()} on an upcoming ${['production', 'campaign', 'project', 'season of work'][i % 4]}.`,
  responsibilities: ['Collaborate with the production team on planning and delivery', `Deliver ${catName[category] ? catName[category].toLowerCase() : 'creative'} work to an agreed brief and schedule`, 'Share progress updates and incorporate feedback', 'Follow on-set safety and conduct guidelines'],
  qualifications: [`${minE}+ years of relevant experience`, 'A portfolio of comparable work', ...(skills.length ? [`Working knowledge of ${skills.slice(0, 2).join(' and ')}`] : [])],
  postedAt: day('2026-11-01', Math.min(i, 42)), deadline: day('2027-01-10', i % 30), status: i === 16 || i % 19 === 18 ? 'closed' : 'open',
}));
out('jobs', jobs);

// ---------------------------------------------------------------- applications
const STAGES = ['new', 'screening', 'shortlisted', 'interview', 'selected', 'hired', 'rejected'];
const applications = [];
let a = 0;
for (const job of jobs.slice(0, 16)) {
  const matches = talent.filter((t) => t.category === job.category || t.extraCategories.includes(job.category));
  const pool = matches.length ? matches : pickN(talent, 1);
  const extra = pickN(talent.filter((t) => !pool.includes(t)), job.id === 'j001' || job.id === 'j002' ? 2 : 1);
  for (const t of [...pool, ...extra].slice(0, 3)) {
    a += 1;
    const stage = STAGES[(a * 3) % STAGES.length];
    applications.push({
      id: `a${pad(a)}`, demo: true, jobId: job.id, talentId: t.id,
      stage, appliedAt: day(job.postedAt, int(1, 6)),
      coverLetter: `Sample cover letter: I would love to contribute my ${t.skills[0].toLowerCase()} experience to this production. (Synthetic text.)`,
      portfolioIds: portfolios.filter((p) => p.talentId === t.id).slice(0, 2).map((p) => p.id),
      notes: stage === 'interview' ? ['Strong reel; check availability for shoot dates. (demo note)'] : [],
      interview: stage === 'interview' ? { date: day('2026-12-18', a % 6), time: '11:00', mode: 'Video call (demo)' } : null,
    });
  }
}
for (const job of jobs.slice(17).filter((j) => j.status === 'open')) {
  const matches = talent.filter((t) => t.category === job.category || t.extraCategories.includes(job.category) || (catGroup[t.category] === catGroup[job.category] && rnd() < 0.25));
  for (const t of pickN(matches.length ? matches : talent, int(2, 5))) {
    a += 1;
    const stage = STAGES[(a * 5) % STAGES.length];
    applications.push({
      id: `a${pad(a)}`, demo: true, jobId: job.id, talentId: t.id, stage, appliedAt: day(job.postedAt, int(1, 9)),
      coverLetter: `Sample cover letter: my ${t.skills[0].toLowerCase()} background suits this brief, and my selected works show similar projects. (Synthetic text.)`,
      portfolioIds: portfolios.filter((p) => p.talentId === t.id).slice(0, 2).map((p) => p.id),
      notes: stage === 'interview' ? ['Good fit; confirm dates. (demo note)'] : [],
      interview: stage === 'interview' ? { date: day('2026-12-16', a % 9), time: ['10:00', '11:30', '15:00'][a % 3], mode: a % 2 ? 'Video call (demo)' : 'In person (demo)' } : null,
    });
  }
}
out('applications', applications);

// ---------------------------------------------------------------- projects / teams / assignments
const projects = [
  { id: 'p001', name: 'Hometown Flavours — TV Commercial', type: 'Commercial advertisement', clientId: 'e002', location: 'Kochi, Kerala', start: '2026-12-08', end: '2026-12-19', status: 'active' },
  { id: 'p002', name: 'Food Trail Season 2 — YouTube Series', type: 'YouTube content', clientId: 'e005', location: 'Kozhikode, Kerala', start: '2026-12-15', end: '2027-01-31', status: 'active' },
  { id: 'p003', name: 'Backwaters Tourism Film', type: 'Corporate video', clientId: 'e003', location: 'Alappuzha, Kerala', start: '2027-01-05', end: '2027-01-16', status: 'upcoming' },
  { id: 'p004', name: 'Winter Wedding Coverage', type: 'Wedding production', clientId: 'e006', location: 'Thrissur, Kerala', start: '2026-11-20', end: '2026-11-23', status: 'completed' },
  { id: 'p005', name: 'Restaurant Launch Campaign', type: 'Food promotion', clientId: 'e007', location: 'Kozhikode, Kerala', start: '2026-12-16', end: '2026-12-22', status: 'active' },
  { id: 'p006', name: 'Festive Collection Lookbook', type: 'Fashion shoot', clientId: 'e015', location: 'Kochi, Kerala', start: '2026-12-09', end: '2026-12-12', status: 'active' },
  { id: 'p007', name: 'Monsoon Retreats — Resort Film', type: 'Hospitality promotion', clientId: 'e011', location: 'Munnar, Kerala', start: '2027-01-12', end: '2027-01-18', status: 'upcoming' },
  { id: 'p008', name: 'Indie Album — Music Videos', type: 'Music video', clientId: 'e013', location: 'Kozhikode, Kerala', start: '2026-12-28', end: '2027-01-08', status: 'upcoming' },
];
const assignmentPlan = [
  ['p001', 't010', 'Director'], ['p001', 't001', 'Cinematographer'], ['p001', 't013', 'Makeup Artist'], ['p001', 't023', 'Lighting Technician'], ['p001', 't016', 'Colourist'],
  ['p002', 't024', 'Host / YouTuber'], ['p002', 't002', 'Video Editor'], ['p002', 't004', 'Scriptwriter'], ['p002', 't003', 'Cameraman'],
  ['p003', 't014', 'Drone Operator'], ['p003', 't001', 'Cinematographer'], ['p003', 't012', 'Sound Engineer'],
  ['p004', 't003', 'Cameraman'], ['p004', 't006', 'Photographer'],
  ['p005', 't005', 'Food Content Creator'], ['p005', 't015', 'Social Media Manager'], ['p005', 't006', 'Photographer'], ['p005', 't002', 'Video Editor'],
  ['p006', 't026', 'Photographer'], ['p006', 't039', 'Model'], ['p006', 't045', 'Hairstylist'], ['p006', 't043', 'Art Director'],
  ['p007', 't050', 'Cinematographer'], ['p007', 't053', 'Drone Operator'], ['p007', 't037', 'Instagram Creator'], ['p007', 't027', 'Gaffer'],
  ['p008', 't042', 'Music Producer'], ['p008', 't062', 'Director'], ['p008', 't025', 'Videographer'], ['p008', 't036', 'Production Assistant'], ['p008', 't051', 'Video Editor'],
];
const assignments = assignmentPlan.map(([projectId, talentId, role], i) => {
  const p = projects.find((x) => x.id === projectId);
  return { id: `as${pad(i + 1)}`, demo: true, projectId, talentId, role, start: p.start, end: p.end, status: p.status };
});
out('projects', { projects, assignments });

// ---------------------------------------------------------------- notifications
out('notifications', [
  { id: 'n001', role: 'professional', title: 'Your application moved to Shortlisted', body: 'Full-Time Video Editor · Spice Route Media (demo)', at: '2026-12-12T10:20:00Z', read: false },
  { id: 'n002', role: 'professional', title: 'New collaboration request', body: 'Kochi Creators Collective (demo) wants to discuss a campaign.', at: '2026-12-11T15:00:00Z', read: false },
  { id: 'n003', role: 'professional', title: '3 new jobs match your skills', body: 'Based on your sample skills: Colour grading, Storytelling.', at: '2026-12-10T08:00:00Z', read: true },
  { id: 'n004', role: 'employer', title: '4 new applications', body: 'Cinematographer for Commercial Shoot', at: '2026-12-12T09:00:00Z', read: false },
  { id: 'n005', role: 'employer', title: 'Interview tomorrow at 11:00', body: 'Demo candidate · Video call', at: '2026-12-11T12:00:00Z', read: false },
  { id: 'n006', role: 'admin', title: '3 profiles awaiting verification', body: 'Talent verification queue', at: '2026-12-12T07:30:00Z', read: false },
  { id: 'n007', role: 'admin', title: 'Assignment conflict detected', body: 'A professional is double-booked in January (demo data).', at: '2026-12-11T18:00:00Z', read: false },
  { id: 'n008', role: 'recruiter', title: 'New hiring enquiry', body: 'Malabar Bites Restaurants (demo) needs a food photographer.', at: '2026-12-12T11:00:00Z', read: false },
]);

// ---------------------------------------------------------------- services
out('services', [
  { id: 'staffing', icon: 'users', name: 'Media production staffing', text: 'Crew up a shoot with vetted camera, sound, lighting, styling and post-production professionals.', primary: true },
  { id: 'recruitment', icon: 'briefcase', name: 'Project-based recruitment', text: 'Short-term and long-term hiring for production houses, channels, agencies and brands.', primary: true },
  { id: 'talent-management', icon: 'award', name: 'Talent management', text: 'Profile building, portfolio guidance and opportunity matching for registered professionals.', primary: true },
  { id: 'content', icon: 'clapperboard', name: 'Creative content production', text: 'End-to-end production teams for commercials, reels, YouTube series and brand films.', primary: true },
  { id: 'influencer', icon: 'sparkles', name: 'Influencer marketing', text: 'Connect brands with creators whose audiences match the campaign — a secondary CID service.', primary: false },
  { id: 'celebrity', icon: 'star', name: 'Celebrity collaborations', text: 'Coordinated appearances, endorsements and collaborations through official channels.', primary: false },
  { id: 'promotions', icon: 'megaphone', name: 'Brand promotions', text: 'Launches, openings and promotional content for hospitality, retail and lifestyle brands.', primary: false },
  { id: 'campaigns', icon: 'target', name: 'Campaign coordination', text: 'Planning, scheduling and on-ground coordination of multi-creator campaigns.', primary: false },
]);

// ---------------------------------------------------------------- settings
out('settings', {
  demoVersion: DEMO_VERSION,
  dataGenerated: '2026-12-14',
  demoRoles: [
    { id: 'guest', label: 'Guest' }, { id: 'professional', label: 'Media Professional' }, { id: 'employer', label: 'Employer' },
    { id: 'recruiter', label: 'CID Recruiter' }, { id: 'admin', label: 'CID Administrator' },
  ],
  demoPersona: { professionalId: 't002', employerId: 'e002' },
  employmentTypes: { freelance: 'Freelance', 'full-time': 'Full-time', 'part-time': 'Part-time', project: 'Project-based', contract: 'Contract', internship: 'Internship', temporary: 'Temporary staffing' },
  workModes: { onsite: 'On-site', remote: 'Remote', hybrid: 'Hybrid' },
  stages: [
    { id: 'new', label: 'New Application' }, { id: 'screening', label: 'Screening' }, { id: 'shortlisted', label: 'Shortlisted' },
    { id: 'interview', label: 'Interview' }, { id: 'selected', label: 'Selected' }, { id: 'hired', label: 'Hired' }, { id: 'rejected', label: 'Rejected' },
  ],
  professionalStatuses: ['Draft', 'Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn'],
  verificationStatuses: ['pending', 'under-review', 'approved', 'rejected', 'suspended'],
  productionTypes: [
    { id: 'commercial', name: 'Commercial advertisement', roles: ['director', 'cinematographer', 'cameraman', 'lighting-technician', 'makeup-artist', 'video-editor', 'colourist', 'sound-engineer'] },
    { id: 'film', name: 'Film production', roles: ['director', 'assistant-director', 'cinematographer', 'production-manager', 'sound-engineer', 'costume-designer', 'makeup-artist', 'film-editor', 'vfx-artist'] },
    { id: 'youtube', name: 'YouTube content', roles: ['youtuber', 'scriptwriter', 'cameraman', 'video-editor', 'motion-designer'] },
    { id: 'instagram', name: 'Instagram campaign', roles: ['instagram-creator', 'influencer', 'photographer', 'video-editor', 'social-media-manager'] },
    { id: 'food', name: 'Food promotion', roles: ['content-creator', 'photographer', 'videographer', 'video-editor', 'social-media-manager'] },
    { id: 'wedding', name: 'Wedding production', roles: ['cameraman', 'photographer', 'drone-operator', 'video-editor', 'makeup-artist'] },
    { id: 'corporate', name: 'Corporate video', roles: ['director', 'cameraman', 'scriptwriter', 'video-editor', 'voice-over'] },
    { id: 'event', name: 'Event coverage', roles: ['cameraman', 'photographer', 'anchor', 'drone-operator', 'video-editor'] },
    { id: 'music-video', name: 'Music video', roles: ['director', 'cinematographer', 'colourist', 'makeup-artist', 'costume-designer', 'video-editor'] },
    { id: 'short-film', name: 'Short film', roles: ['director', 'scriptwriter', 'cinematographer', 'sound-engineer', 'video-editor', 'music-composer'] },
    { id: 'podcast', name: 'Podcast production', roles: ['anchor', 'sound-engineer', 'audio-editor', 'video-editor', 'social-media-manager'] },
    { id: 'social', name: 'Social media campaign', roles: ['social-media-manager', 'content-creator', 'graphic-designer', 'copywriter', 'video-editor'] },
  ],
  enquiryCategories: ['Hire a media professional', 'Build a production team', 'Post a job requirement', 'Join the CID talent network', 'Influencer collaboration', 'Celebrity collaboration', 'Media production', 'Business partnership', 'General enquiry'],
  palettes: PALETTES,
  popularSearches: ['Cameraman', 'Video Editor', 'Scriptwriter', 'Influencer', 'Cinematographer', 'Graphic Designer'],
});

console.log(`Generated: ${talent.length} talent, ${portfolios.length} works, ${jobs.length} jobs, ${applications.length} applications, ${assignments.length} assignments.`);
