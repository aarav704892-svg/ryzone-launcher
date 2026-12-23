'use strict';
// RyZone Launcher colour themes. The default theme is the original Red & White look.
// `hue`/`sat` drive the CSS filter applied to the Scratch stage canvas, while `palette`
// holds the matching real colours used by the DOM overlays, loading screen and icons.

const THEMES = [
  {
    id: 'red', name: 'Red & White', tag: 'DEFAULT', hue: 0, sat: 1,
    icon: ['#FF4D5E', '#E11D48', '#8F0B20'],
    palette: {
      a: '#E11D48', b: '#D90429', c: '#8F0B20', on: '#FF6B7A', orange: '#FF5A63',
      soft: '#FFE4E6', blush: '#FFD1D6', bg: '#FFE9EA', pale: '#FFF1F1',
      glow: '#FF8A8A', deep: '#7F1024', shadow: '#2B0A10'
    }
  },
  {
    id: 'ocean', name: 'Ocean Blue', tag: 'COOL', hue: 222, sat: 1,
    icon: ['#3FA2F0', '#0F6FD1', '#063A73'],
    palette: {
      a: '#0F6FD1', b: '#0B58B8', c: '#063A73', on: '#3FA2F0', orange: '#2F8CE6',
      soft: '#DDECFB', blush: '#C4DFF7', bg: '#E3EFFC', pale: '#EEF5FE',
      glow: '#6FAAF3', deep: '#0B3566', shadow: '#06182B'
    }
  },
  {
    id: 'emerald', name: 'Emerald', tag: 'FRESH', hue: 152, sat: 0.95,
    icon: ['#2CC272', '#0C8C3E', '#064D22'],
    palette: {
      a: '#0C8C3E', b: '#087633', c: '#064D22', on: '#2CC272', orange: '#12A85C',
      soft: '#D6F0E4', blush: '#BBE6D0', bg: '#DEF3E9', pale: '#E9F7F2',
      glow: '#4BBF8F', deep: '#08492A', shadow: '#071C12'
    }
  },
  {
    id: 'violet', name: 'Royal Purple', tag: 'BOLD', hue: 276, sat: 1,
    icon: ['#8F63FF', '#6236E6', '#3C198E'],
    palette: {
      a: '#6236E6', b: '#5420D6', c: '#3C198E', on: '#8F63FF', orange: '#8A54F5',
      soft: '#F0E6FE', blush: '#E4D5FE', bg: '#F3EAFF', pale: '#F8F2FF',
      glow: '#C590FC', deep: '#3B1C84', shadow: '#160E2B'
    }
  },
  {
    id: 'sunset', name: 'Sunset Orange', tag: 'WARM', hue: 40, sat: 1.05,
    icon: ['#FF8A3D', '#E4610F', '#8A3A05'],
    palette: {
      a: '#E4610F', b: '#C94B05', c: '#8A3A05', on: '#FF8A3D', orange: '#F07A1E',
      soft: '#F8E7D9', blush: '#F5D6BF', bg: '#F9ECDF', pale: '#FBF3EA',
      glow: '#E89A55', deep: '#7A3108', shadow: '#2A1406'
    }
  },
  {
    id: 'candy', name: 'Bubblegum', tag: 'PLAYFUL', hue: 312, sat: 0.95,
    icon: ['#F26BD8', '#C52CB5', '#7A1A72'],
    palette: {
      a: '#C52CB5', b: '#AD1BA0', c: '#7A1A72', on: '#F26BD8', orange: '#E258CF',
      soft: '#FAE4F6', blush: '#F6D1F1', bg: '#FBE9F8', pale: '#FDF1FA',
      glow: '#EF87D4', deep: '#6E1B70', shadow: '#260B25'
    }
  }
];

function themeById(id) {
  for (let i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
  return THEMES[0];
}

function isValidTheme(id) {
  return THEMES.some(t => t.id === id);
}

// Small copy for the renderer/loading screen (no functions, serialisable).
function themeInfo(id) {
  const t = themeById(id);
  return { id: t.id, name: t.name, tag: t.tag, hue: t.hue, sat: t.sat, icon: t.icon.slice(), palette: Object.assign({}, t.palette) };
}

module.exports = { THEMES, themeById, isValidTheme, themeInfo };
