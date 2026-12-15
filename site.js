'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const two = value => String(value).padStart(2, '0');
const preference = {
  get(key) {
    try { return localStorage.getItem('wbm-' + key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem('wbm-' + key, value); } catch { /* Private browsing */ }
  }
};

// The same layout, links and form values are retained when switching language.
let spanish = preference.get('lang') === 'es';
const t = (en, es) => spanish ? es : en;
const translations = [];
for (const [source, target] of [
  ['data-es', 'textContent'], ['data-label-es', 'aria-label'],
  ['data-placeholder-es', 'placeholder'], ['data-href-es', 'href']
]) {
  for (const node of $$('[' + source + ']')) {
    const text = target === 'textContent';
    const en = text ? node.textContent : node.getAttribute(target);
    const es = node.getAttribute(source);
    translations.push(() => {
      if (text) node.textContent = t(en, es);
      else node.setAttribute(target, t(en, es));
    });
  }
}

const header = $('.masthead');
const menu = $('#menu');
function showMenu(open) {
  menu.setAttribute('aria-expanded', open);
  header.classList.toggle('open', open);
}
menu.onclick = event => {
  const open = !header.classList.contains('open');
  showMenu(open);
  if (open && event.detail === 0) $('#navigation a').focus();
};
document.addEventListener('click', event => {
  if (!event.target.closest('header') || event.target.closest('a')) showMenu(false);
});
document.addEventListener('focusin', event => {
  if (!header.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});
function updateHeader() { header.classList.toggle('solid', scrollY > 30); }
window.addEventListener('scroll', updateHeader, {passive:true});
updateHeader();

function openLinkedAnswer() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('details')) target.open = true;
}
window.addEventListener('hashchange', openLinkedAnswer);
openLinkedAnswer();

function swipe(element, move) {
  let start;
  element.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  element.addEventListener('touchend', event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      move(dx < 0 ? 1 : -1);
    }
    start = null;
  }, {passive:true});
}

// Cover photographs link to their exact frame, not just the first shot.
const feature = $('#feature');
const covers = [
  // model number, photo number, crop on desktop and mobile
  [feature.dataset.coverModel, 1], ['06', 1, 32, 25], ['05', 1, 24, 25],
  ['10', 3, 25, 22], ['15', 2, 34, 24]
];
const photo = (id, n) => 'models/model-' + id + (n === 1 ? '' : '-' + n) + '.jpg';
let featured = 0;
$('#total').textContent = two(covers.length);
function changeCover(delta) {
  featured = (featured + delta + covers.length) % covers.length;
  const [id, n, desktop, mobile] = covers[featured];
  const image = new Image();
  image.alt = '';
  image.src = photo(id, n);
  if (desktop != null) image.style.setProperty('--crop', desktop + '%');
  if (mobile != null) image.style.setProperty('--crop-mobile', mobile + '%');
  feature.replaceChildren(image);
  $('#position').textContent = two(featured + 1);
  $('.pagination').style.setProperty('--progress', (featured + 1) * 100 / covers.length + '%');
}
$('#hero .prev').onclick = () => changeCover(-1);
$('#hero .next').onclick = () => changeCover(1);
swipe(feature, changeCover);
feature.onclick = () => openAlbum(...covers[featured]);

const roster = $('#roster');
const tiles = $$('[data-model]', roster);
const expand = $('#expand');
const previous = $('#models .prev');
const next = $('#models .next');
const dialog = $('#portfolio');
const albums = new Map();
for (const tile of [feature, ...tiles, ...$$('[data-collection]')]) {
  const model = tile.dataset.model || tile.dataset.coverModel;
  const id = model || tile.dataset.collection;
  const shots = tile.dataset.photos.split(',').map(Number);
  albums.set(id, {
    tile, shots, model, motionId: tile.dataset.model,
    hash: model ? '#model-' + id : '#lookbook-' + id,
    image: n => model ? photo(id, n) : 'lookbook/' + id + '-' + n + '.jpg'
  });
  tile.setAttribute('aria-haspopup', 'dialog');
  // The cover already has a click handler that follows the current slide.
  if (tile === feature) continue;
  tile.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openAlbum(id, shots[0]);
  });
  if (!model) continue;
  const number = document.createElement('span');
  number.className = 'album-number';
  number.setAttribute('aria-hidden', 'true');
  number.textContent = id;
  number.append($('.small .external').cloneNode(true));
  tile.append(number);
}
function updateBoard() {
  const all = roster.classList.contains('all');
  expand.setAttribute('aria-expanded', all);
  $('span', expand).textContent = all ? t('Show less', 'Ver menos') : t('View all', 'Ver todos');
  previous.hidden = next.hidden = all;
  previous.disabled = roster.scrollLeft <= 2;
  next.disabled = roster.scrollLeft + roster.clientWidth >= roster.scrollWidth - 2;
}
function pageBoard(direction) {
  const step = tiles[1].offsetLeft - tiles[0].offsetLeft;
  const count = Math.max(1, Math.floor(roster.clientWidth / step));
  roster.scrollBy({left:step * count * direction, behavior:reduce.matches ? 'instant' : 'smooth'});
}
previous.onclick = () => pageBoard(-1);
next.onclick = () => pageBoard(1);
expand.onclick = () => {
  roster.classList.toggle('all');
  roster.scrollLeft = 0;
  updateBoard();
};
roster.addEventListener('scroll', updateBoard, {passive:true});
window.addEventListener('resize', updateBoard);

// Play just one portrait at a time. Failed or blocked playback leaves the still intact.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const runway = $('.runway video');
const stage = $('.stage');
const living = $('video', stage);
const still = $('img', stage);
const preview = document.createElement('video');
preview.setAttribute('aria-hidden', 'true');
for (const video of [preview, living, runway]) {
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  video.onplaying = () => {
    if (!video.paused) video.classList.add('ready');
  };
  video.onerror = () => video.classList.remove('ready');
}
let motion = !reduce.matches && preference.get('motion') !== 'off' && !navigator.connection?.saveData;
let runwayInView = false;
let activeTile = null;
function stop(video) {
  video.pause();
  video.classList.remove('ready');
}
function playPortrait(video, id) {
  const src = 'models/live-' + id + '.mp4';
  if (video.getAttribute('src') !== src) {
    stop(video);
    video.src = src;
  }
  video.play().catch(() => {});
}
function syncMotion() {
  $('#motion').setAttribute('aria-pressed', motion);
  $('#play').setAttribute('aria-pressed', motion);
  const enabled = motion && !document.hidden;
  const onPage = enabled && !dialog.open;
  if (onPage && runwayInView) runway.play().catch(() => {});
  else stop(runway);
  if (onPage && activeTile) {
    if (preview.parentElement !== activeTile) activeTile.append(preview);
    playPortrait(preview, activeTile.dataset.model);
  } else {
    stop(preview);
    preview.remove();
  }
  if (enabled && dialog.open && album.motionId && album.shots[frame] === 1) playPortrait(living, album.motionId);
  else stop(living);
}
$('#motion').onclick = $('#play').onclick = () => {
  motion = !motion;
  preference.set('motion', motion ? 'on' : 'off');
  syncMotion();
};
reduce.onchange = () => {
  motion = !reduce.matches && preference.get('motion') !== 'off';
  syncMotion();
};
document.addEventListener('visibilitychange', syncMotion);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    runwayInView = entry.isIntersecting;
    syncMotion();
  }).observe(runway);
}
for (const tile of tiles) {
  tile.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    activeTile = tile;
    syncMotion();
  });
  tile.addEventListener('pointerleave', () => {
    activeTile = null;
    syncMotion();
  });
}

// Each dialog session owns one immutable list of frame numbers.
let album, frame;
const thumbs = $('.thumbnails');
function openAlbum(id, number) {
  album = albums.get(id);
  if (location.hash !== album.hash) {
    history.pushState({portfolio: true}, '', album.hash);
  }
  activeTile = null;
  $('#album-title').textContent = album.model ? 'WBM / ' + id : $('.collection-title', album.tile).textContent;
  $('#copy-result').textContent = '';
  const single = album.shots.length === 1;
  $('.prev', stage).hidden = $('.next', stage).hidden = thumbs.hidden = single;
  thumbs.replaceChildren();
  if (!single) {
    album.shots.forEach((n, index) => {
      const button = document.createElement('button');
      const image = new Image();
      image.src = album.image(n);
      image.alt = t('Photo ', 'Foto ') + (index + 1);
      button.append(image);
      button.onclick = () => showFrame(index);
      thumbs.append(button);
    });
  }
  if (!dialog.open) dialog.showModal();
  showFrame(album.shots.indexOf(number));
}
function showFrame(index) {
  const count = album.shots.length;
  frame = (index + count) % count;
  const number = album.shots[frame];
  still.src = album.image(number);
  still.alt = $('#album-title').textContent + t(' — photo ', ' — foto ') + (frame + 1);
  $('#play').hidden = !album.motionId || number !== 1;
  $$('.thumbnails button').forEach((button, i) => {
    button.setAttribute('aria-current', i === frame);
  });
  $('.count').textContent = two(frame + 1) + ' / ' + two(count);
  syncMotion();
}
$('#close').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  syncMotion();
  if (dialog.open || location.hash !== album.hash) return;
  if (history.state?.portfolio) history.back();
  else history.replaceState(null, '', '#' + album.tile.closest('section').id);
});
$('.prev', stage).onclick = () => showFrame(frame - 1);
$('.next', stage).onclick = () => showFrame(frame + 1);
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight') showFrame(frame + 1);
  if (event.key === 'ArrowLeft') showFrame(frame - 1);
});
swipe(stage, delta => showFrame(frame + delta));

// A shared URL opens the album over the board. Back also closes an in-page visit.
function followPortfolio() {
  const id = location.hash.split('-')[1];
  const target = albums.get(id);
  if (!target || target.hash !== location.hash) {
    if (dialog.open) dialog.close();
    return;
  }
  if (!history.state?.portfolio) {
    const tile = target.tile;
    tile.scrollIntoView({behavior:'instant', block:'center', inline:'center'});
    tile.focus({preventScroll:true});
  }
  openAlbum(id, target.shots[0]);
}
window.addEventListener('hashchange', followPortfolio);
let copyTimer;
$('#share').onclick = async () => {
  const url = new URL(album.hash, location.href);
  url.search = '';
  try {
    await navigator.clipboard.writeText(url.href);
    $('#copy-result').textContent = t('Portfolio link copied', 'Enlace copiado');
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { $('#copy-result').textContent = ''; }, 2000);
  } catch {
    window.prompt(t('Copy portfolio link', 'Copiar enlace del portafolio'), url.href);
  }
};

function translate() {
  document.documentElement.lang = t('en', 'es');
  $('#language').lang = t('es', 'en');
  $('#language').setAttribute('aria-label', t('Ver en español', 'View in English'));
  translations.forEach(apply => apply());
  tiles.forEach(tile => {
    const id = tile.dataset.model;
    const count = albums.get(id).shots.length;
    tile.setAttribute('aria-label', t('Open portfolio ', 'Abrir portafolio ') + id + ', ' +
      count + t(' photo', ' foto') + (count === 1 ? '' : 's'));
  });
  updateBoard();
}
$('#language').onclick = () => {
  spanish = !spanish;
  preference.set('lang', spanish ? 'es' : 'en');
  translate();
};
translate();
followPortfolio();
syncMotion();

const service = $('#svc');
const format = $('#format');
for (const link of $$('[data-track]')) {
  link.onclick = () => { service.value = link.dataset.track; };
}

// Keep the draft on this page. Only WhatsApp can send the message or attach photos.
const form = $('#contact form');
form.onsubmit = event => {
  event.preventDefault();
  const name = $('#name').value.trim();
  const lines = [
    t('Hi Lea! My name is ', '¡Hola Lea! Me llamo ') + name + '.',
    t('I’m interested in: ', 'Me interesa: ') + service.selectedOptions[0].text
  ];
  if (format.value) lines.push(t('Format: ', 'Formato: ') + format.selectedOptions[0].text);
  for (const input of $$('.optional input')) {
    const value = input.value.trim();
    if (value) lines.push(input.labels[0].textContent.trim() + ': ' + value);
  }
  const message = $('#msg').value.trim();
  lines.push('', message || t('Could you share pricing and availability?', '¿Me puedes enviar los precios y horarios disponibles?'));
  const url = form.action + '?text=' + encodeURIComponent(lines.join('\n'));
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.click();
};
$('#send').disabled = false;
