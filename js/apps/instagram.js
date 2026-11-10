// js/apps/instagram.js
// Instagram (app id 'momento', home screen label 'Instagram'). Dark UI, 3 tabs: Home (stories + feed), Search, Profile.
// All content is PLACEHOLDER until the author gives details; it lives in STORY.apps.instagram (js/data/story.js).
// The profile posts are built from the photo library (STORY.apps.photos.items): photos named like 1, 1.1, 1.2
// (ids ph-1, ph-1-1, ph-1-2) form ONE post with a swipeable carousel. The 3 permanent photos are not posts.

import { $, setHTML, setPhoneContext } from '../core/render.js';
import { STORY } from '../data/story.js';
import { setForegroundApp } from '../core/app.js';

const SVG = (body, vb = '0 0 24 24', extra = '') => `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;
const I = {
  heart: SVG('<path d="M12 20.3S4.4 15.8 3 11.3C2 8 4 5.2 7 5.2c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3 0 5 2.8 4 6.1-1.4 4.5-9 9-9 9z"/>'),
  heartOn: '<svg viewBox="0 0 24 24" fill="#ff3040"><path d="M12 20.3S4.4 15.8 3 11.3C2 8 4 5.2 7 5.2c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3 0 5 2.8 4 6.1-1.4 4.5-9 9-9 9z"/></svg>',
  comment: SVG('<path d="M20.5 11.7a8.2 8.2 0 0 1-12 7.2L3.5 20.5l1.7-4.7A8.2 8.2 0 1 1 20.5 11.7z"/>'),
  share: SVG('<path d="M21 3 10.3 13.7M21 3l-6.6 18-4.1-7.3L3 9.6z"/>'),
  bookmark: SVG('<path d="M6 3.5h12v17l-6-4.6-6 4.6z"/>'),
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.7 2.8 10.4v10.2a.9.9 0 0 0 .9.9h5.4v-6.3h5.8v6.3h5.4a.9.9 0 0 0 .9-.9V10.4z"/></svg>',
  search: SVG('<circle cx="10.5" cy="10.5" r="6.8"/><path d="m15.6 15.6 5.4 5.4"/>', '0 0 24 24', 'stroke-width="2.4"'),
  profile: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 1.8a10.2 10.2 0 1 0 0 20.4 10.2 10.2 0 0 0 0-20.4zm0 4.3a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2zm0 14.2a8.2 8.2 0 0 1-6.2-2.9c.7-2.3 3.3-3.4 6.2-3.4s5.5 1.1 6.2 3.4a8.2 8.2 0 0 1-6.2 2.9z"/></svg>',
  plus: SVG('<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/>'),
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
  back: '<svg viewBox="0 0 12 21" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10.5 10 19"/></svg>',
  searchSm: SVG('<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5 5"/>', '0 0 24 24', 'stroke-width="2.3"'),
  carousel: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M7 3.5h11a2.5 2.5 0 0 1 2.5 2.5v11H18V6.5a1 1 0 0 0-1-1H7zM3.5 7.5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z" transform="translate(.5 -1.5)"/></svg>',
  person: '<svg viewBox="0 0 52 52"><circle cx="26" cy="20" r="8.5" fill="#7a7a80"/><path d="M9 46c0-9.6 7.6-14.5 17-14.5S43 36.4 43 46z" fill="#7a7a80"/></svg>',
  pic: SVG('<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="m4 17.5 5-5 4 4 3-3 4 4"/>', '0 0 24 24', 'stroke-width="1.6"'),
};

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function num(n) { return Number(n || 0).toLocaleString('en-US'); }
function compact(n) { // 115000 -> '115K', 12500 -> '12.5K', under 10,000 -> '9,876'
  n = Number(n || 0);
  if (n < 10000) return num(n);
  return (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'K';
}
function prettyDate(d) { // 'MM/DD/YYYY' -> 'MONTH DAY, CURRENT YEAR'
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d || '');
  return m ? `${MONTHS[+m[1] - 1]} ${+m[2]}, ${new Date().getFullYear()}` : (d || '');
}

/* ---------- Data ---------- */

function cfg() { return (STORY.apps && STORY.apps.instagram) || {}; }

const DEFAULT_ME = { username: 'xinyu.niverse', name: 'Xinyu', avatar: 'assets/images/avatar-Xinyu.jpg', bio: ['Placeholder bio', 'Second placeholder line'], followers: 115000, following: 187 };

function getMe() { return { ...DEFAULT_ME, ...(cfg().me || {}) }; }
function getUsers() { return cfg().users || []; }
function findUser(username) {
  const me = getMe();
  if (username === me.username) return me;
  return getUsers().find((u) => u.username === username) || { username, name: '', avatar: null };
}

/* Profile posts from the photo library: ph-N, ph-N-1, ph-N-2 ... = one post (newest number first). */
function buildProfilePosts() {
  const items = (STORY.apps && STORY.apps.photos && STORY.apps.photos.items) || [];
  const groups = new Map();
  items.forEach((p) => {
    const m = /^ph-(\d+)(?:-\d+)?$/.exec(p.id || '');
    if (!m) return;
    const n = +m[1];
    if (!groups.has(n)) groups.set(n, []);
    groups.get(n).push(p);
  });
  const info = cfg().postInfo || {};
  const me = getMe();
  return [...groups.keys()].sort((a, b) => b - a).map((n) => {
    const list = groups.get(n);
    const o = info[n] || {};
    return {
      id: 'me-' + n, user: me.username, media: list.map((p) => p.src),
      caption: o.caption || cfg().defaultCaption || 'Placeholder caption',
      likes: o.likes != null ? o.likes : 20 + n * 9,
      commentCount: o.commentCount != null ? o.commentCount : 3,
      time: prettyDate(list[0].date),
    };
  });
}

function buildFeedPosts() {
  return (cfg().feed || []).map((f, i) => ({
    id: f.id || 'f' + i, user: f.user, media: f.media || [null],
    caption: f.caption || 'Placeholder caption', likes: f.likes != null ? f.likes : 100 + i * 17,
    commentCount: f.commentCount != null ? f.commentCount : 3, time: f.time || '2 hours ago',
  }));
}

const liked = new Set(); // post ids hearted during this visit

/* ---------- HTML pieces ---------- */

function avatar(user, cls) {
  const src = user && user.avatar;
  return `<span class="ig-av ${cls || ''}">${src ? `<img src="${esc(src)}" alt="" decoding="async">` : I.person}</span>`;
}

function mediaHTML(post) {
  const list = post.media && post.media.length ? post.media : [null];
  const slide = (src) => `<div class="ig-slide">${src ? `<img src="${esc(src)}" alt="" decoding="async" loading="lazy">` : `<span class="ig-nopic">${I.pic}</span>`}</div>`;
  if (list.length === 1) return `<div class="ig-car one">${slide(list[0])}</div>`;
  return `<div class="ig-car"><div class="ig-track">${list.map(slide).join('')}</div><span class="ig-cnt">1/${list.length}</span></div>`;
}

function postHTML(post) {
  const user = findUser(post.user);
  const n = (post.media || []).length;
  const dots = n > 1 ? `<span class="ig-dots">${post.media.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</span>` : '';
  const on = liked.has(post.id);
  return `<article class="ig-post" data-post="${esc(post.id)}">
    <div class="ig-ph">${avatar(user, 'sm')}<b>${esc(user.username)}</b><span class="ig-more">${I.more}</span></div>
    ${mediaHTML(post)}
    <div class="ig-acts"><button class="ig-a${on ? ' on' : ''}" data-act="like" aria-label="Like">${on ? I.heartOn : I.heart}</button><button class="ig-a" data-act="comments" aria-label="Comment">${I.comment}</button><button class="ig-a" aria-label="Share">${I.share}</button>${dots}<button class="ig-a ig-save" aria-label="Save">${I.bookmark}</button></div>
    <div class="ig-likes">${num(post.likes + (on ? 1 : 0))} likes</div>
    <div class="ig-cap"><b>${esc(user.username)}</b> ${esc(post.caption)}</div>
    <button class="ig-viewall" data-act="comments">View all ${num(post.commentCount)} comments</button>
    <div class="ig-time">${esc(post.time)}</div>
  </article>`;
}

/* ---------- App ---------- */

export function instagramApp() {
  const apps = $('apps');
  if (!apps) return;
  const me = getMe();
  const users = getUsers();
  const feed = buildFeedPosts();
  const mine = buildProfilePosts();
  const byId = new Map([...feed, ...mine].map((p) => [p.id, p]));

  const stories = [{ username: 'Your story', avatar: me.avatar, own: true }, ...users.map((u) => ({ ...u, unseen: !!u.unseen }))];
  const storiesHTML = stories.map((s) => `<div class="ig-story"><span class="ig-ring${s.unseen ? ' new' : ''}">${avatar(s, 'story')}</span><span class="ig-sn">${esc(s.username)}</span></div>`).join('');

  const homeHTML = `<section class="ig-pane" data-pane="home">
    <div class="ig-top"><span class="ig-logo">Instagram</span><span class="ig-topacts"><span class="ig-ti">${I.heart}</span><span class="ig-ti ig-dm">${I.share}<i></i></span></span></div>
    <div class="ig-scroll"><div class="ig-stories">${storiesHTML}</div>${feed.map(postHTML).join('')}</div>
  </section>`;

  const searchHTML = `<section class="ig-pane" data-pane="search" hidden>
    <div class="ig-scroll ig-pad"><h1 class="ig-h1">Search</h1><div class="ig-sbar">${I.searchSm}<span>Search</span></div>
    ${users.map((u) => `<div class="ig-urow">${avatar(u, 'md')}<div class="ig-ut"><b>${esc(u.username)}</b><span>${esc(u.name || '')}${u.name ? ' · ' : ''}${num(u.followers)} followers</span></div></div>`).join('')}</div>
  </section>`;

  const bio = (Array.isArray(me.bio) ? me.bio : [me.bio]).filter(Boolean).map((l) => `<div>${esc(l)}</div>`).join('');
  const gridHTML = mine.map((p) => `<button class="ig-cell" data-open="${esc(p.id)}">${p.media[0] ? `<img src="${esc(p.media[0])}" alt="" decoding="async" loading="lazy">` : ''}${p.media.length > 1 ? `<span class="ig-badge">${I.carousel}</span>` : ''}</button>`).join('');
  const profileHTML = `<section class="ig-pane" data-pane="profile" hidden>
    <div class="ig-top"><span class="ig-uname">${esc(me.username)}</span><span class="ig-topacts"><span class="ig-ti">${I.plus}</span><span class="ig-ti">${I.more}</span></span></div>
    <div class="ig-scroll"><div class="ig-prof">
      <div class="ig-pr1">${avatar(me, 'lg')}<div class="ig-stats"><div><b>${num(mine.length)}</b><span>posts</span></div><div><b>${compact(me.followers)}</b><span>followers</span></div><div><b>${num(me.following)}</b><span>following</span></div></div></div>
      <div class="ig-bio"><b>${esc(me.name)}</b>${bio}</div>
      <div class="ig-btns"><span>Edit profile</span><span>Share profile</span></div>
    </div><div class="ig-grid">${gridHTML}</div></div>
  </section>`;

  const tab = (id, icon, label, on) => `<button class="ig-tab${on ? ' on' : ''}" data-tab="${id}">${icon}<span>${label}</span></button>`;
  setHTML(apps, `<div class="ig">${homeHTML}${searchHTML}${profileHTML}<div class="ig-tabs">${tab('home', I.home, 'Home', true)}${tab('search', I.search, 'Search', false)}${tab('profile', I.profile, 'Profile', false)}</div></div>`);
  setPhoneContext('app');
  setForegroundApp('momento');

  const root = apps.querySelector('.ig');

  /* ----- overlays (post viewer, comments) ----- */
  function pushOverlay(html) {
    const ov = document.createElement('div');
    ov.className = 'ig-ov';
    ov.innerHTML = html;
    root.appendChild(ov);
    return ov;
  }
  function popOverlay() {
    const ovs = root.querySelectorAll('.ig-ov');
    const ov = ovs[ovs.length - 1];
    if (!ov) return;
    ov.classList.add('out');
    setTimeout(() => ov.remove(), 220);
  }

  function openPosts(startId) {
    const i = mine.findIndex((p) => p.id === startId);
    const list = mine.slice(Math.max(i, 0));
    pushOverlay(`<div class="ig-obar"><button class="ig-ob" data-act="back" aria-label="Back">${I.back}</button><span class="ig-ot">Posts</span><span class="ig-ob"></span></div>
      <div class="ig-scroll ig-oscroll">${list.map(postHTML).join('')}</div>`);
  }

  function openComments(postId) {
    const post = byId.get(postId);
    if (!post) return;
    const author = findUser(post.user);
    const cm = cfg().comments || [];
    const rows = cm.map((c) => `<div class="ig-crow">${avatar(findUser(c.user), 'sm')}<div class="ig-ct"><div><b>${esc(c.user)}</b> <small>${esc(c.time || '')}</small></div><div>${esc(c.text)}</div></div></div>`).join('');
    pushOverlay(`<div class="ig-obar"><button class="ig-ob" data-act="back" aria-label="Back">${I.back}</button><span class="ig-ot">Comments</span><span class="ig-ob"></span></div>
      <div class="ig-scroll ig-oscroll ig-cscroll">
        <div class="ig-crow cap">${avatar(author, 'sm')}<div class="ig-ct"><div><b>${esc(author.username)}</b> <small>${esc(post.time)}</small></div><div>${esc(post.caption)}</div></div></div>
        ${rows}
      </div>
      <div class="ig-cin">${avatar(me, 'sm')}<span>Add a comment...</span></div>`);
  }

  /* ----- carousel: counter + dots follow the scroll; mouse drag on desktop ----- */
  function syncCarousel(track) {
    const w = track.clientWidth || 1;
    const i = Math.round(track.scrollLeft / w);
    const post = track.closest('.ig-post');
    const n = track.children.length;
    const cnt = track.parentElement.querySelector('.ig-cnt');
    if (cnt) cnt.textContent = `${i + 1}/${n}`;
    if (post) post.querySelectorAll('.ig-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
  }
  root.addEventListener('scroll', (e) => { if (e.target.classList && e.target.classList.contains('ig-track')) syncCarousel(e.target); }, true);

  let drag = null;
  root.addEventListener('pointerdown', (e) => {
    const track = e.target.closest('.ig-track');
    if (!track || e.pointerType !== 'mouse') return;
    drag = { track, x: e.clientX, left: track.scrollLeft };
    track.classList.add('drag');
    try { track.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.track.scrollLeft = drag.left - (e.clientX - drag.x);
  });
  root.addEventListener('pointerup', () => {
    if (!drag) return;
    const t = drag.track;
    const w = t.clientWidth || 1;
    const start = Math.round(drag.left / w);
    const delta = t.scrollLeft - drag.left;
    let i = Math.round(t.scrollLeft / w);
    if (Math.abs(delta) > w * 0.18) i = delta > 0 ? start + 1 : start - 1;
    i = Math.max(0, Math.min(t.children.length - 1, i));
    t.scrollTo({ left: i * w, behavior: 'smooth' }); // keep snapping off until the slide has settled
    setTimeout(() => t.classList.remove('drag'), 400);
    drag = null;
  });

  /* ----- stories row: drag sideways with the mouse (touch scrolls by itself) ----- */
  let sdrag = null;
  root.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('.ig-stories');
    if (!row || e.pointerType !== 'mouse') return;
    sdrag = { row, x: e.clientX, left: row.scrollLeft };
    try { row.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
  });
  root.addEventListener('pointermove', (e) => {
    if (sdrag) sdrag.row.scrollLeft = sdrag.left - (e.clientX - sdrag.x);
  });
  root.addEventListener('pointerup', () => { sdrag = null; });

  /* ----- clicks ----- */
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab],[data-act],[data-open]');
    if (!t || !root.contains(t)) return;
    if (t.dataset.tab) {
      root.querySelectorAll('.ig-pane').forEach((p) => { p.hidden = p.dataset.pane !== t.dataset.tab; });
      root.querySelectorAll('.ig-tab').forEach((b) => b.classList.toggle('on', b === t));
    } else if (t.dataset.open) {
      openPosts(t.dataset.open);
    } else if (t.dataset.act === 'back') {
      popOverlay();
    } else if (t.dataset.act === 'comments') {
      const art = t.closest('.ig-post');
      if (art) openComments(art.dataset.post);
    } else if (t.dataset.act === 'like') {
      const art = t.closest('.ig-post');
      const post = art && byId.get(art.dataset.post);
      if (!post) return;
      if (liked.has(post.id)) liked.delete(post.id); else liked.add(post.id);
      // update every copy of this post (feed and viewer)
      root.querySelectorAll(`.ig-post[data-post="${post.id}"]`).forEach((a) => {
        const on = liked.has(post.id);
        const btn = a.querySelector('[data-act="like"]');
        btn.classList.toggle('on', on);
        btn.innerHTML = on ? I.heartOn : I.heart;
        a.querySelector('.ig-likes').textContent = `${num(post.likes + (on ? 1 : 0))} likes`;
      });
    }
  });
}
