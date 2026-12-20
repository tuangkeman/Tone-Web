window.__books = window.__books || {};
window.__books['classic'] = {
  id: 'classic',
  title: 'Classic',
  sub: 'klik untuk membuka',
  accent: '#1d4e89',
  board: '#0d233d',
  coverCls: 'cover cover-classic',
  songs: [
    Object.assign({}, window.__songs['classic-mariage-damour'], { bpm: 76 }),
    Object.assign({}, window.__songs['classic-ballade-no-1'], { bpm: 96 }),
    Object.assign({}, window.__songs['classic-piano-sonata-no-2'], { bpm: 120 })
  ]
};
