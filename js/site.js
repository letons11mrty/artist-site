// site.js — Eve fan art site。外部ライブラリは使わない
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  document.documentElement.classList.add('js');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const works = window.EVE_WORKS;
  const news = window.EVE_NEWS;

  // ---- ヘッダーとメニュー ----
  const head = $('.head');
  const menuBtn = $('.menu-btn');
  const nav = $('.nav');
  const onScroll = () => head.classList.toggle('is-solid', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  function menu(open) {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }
  menuBtn.addEventListener('click', () => menu(!nav.classList.contains('is-open')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') menu(false); });
  // 別タブで開くリンクだけ閉じる。ページを移るときは開いたまま、次の画面へ溶ける
  nav.addEventListener('click', (e) => { if (e.target.closest('a[target]')) menu(false); });
  addEventListener('pageshow', (e) => { if (e.persisted) { menu(false); line(current, false); } });

  // ---- ナビの下線：1本の線が触れた項目まで滑り、離れると今いるページへ戻る ----
  const current = $('[aria-current]', nav);
  const bar = document.createElement('span');
  bar.className = 'nav-line';
  bar.setAttribute('aria-hidden', 'true');
  nav.append(bar);
  function line(a, move = true) {
    bar.classList.toggle('is-still', !move);
    bar.classList.toggle('is-off', !a);
    if (!a) return;
    bar.style.width = a.offsetWidth + 'px';
    bar.style.translate = a.offsetLeft + 'px 0';
  }
  line(current, false);
  $$('a', nav).forEach((a) => {
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') line(a); });
    a.addEventListener('focus', () => line(a));
    a.addEventListener('blur', () => line(current));
  });
  nav.addEventListener('pointerleave', () => line(current));
  addEventListener('resize', () => line(current, false));
  document.fonts.ready.then(() => line(current, false));

  // ---- トップ：リリースの切り替えと、色が戻る光 ----
  const hero = $('.hero');
  if (hero) {
    const slides = $$('.hero-slide', hero);
    const buttons = $$('.hero-list button', hero);
    const now = $('.hero-now', hero);
    const title = $('.hero-title', hero);
    const pauseBtn = $('.hero-pause', hero);
    const DWELL = 6000;
    hero.style.setProperty('--dwell', DWELL + 'ms');
    let index = 0;
    let timer = 0;
    let due = 0;
    let left = 0;
    let reading = false; // 詳細を開いているか
    let paused = calm;
    const wait = (ms) => { clearTimeout(timer); due = performance.now() + ms; timer = setTimeout(() => show(index + 1), ms); };

    function show(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach((s, n) => s.classList.toggle('is-on', n === index));
      buttons.forEach((b, n) => (n === index ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
      const b = buttons[index];
      const text = b.textContent;
      now.href = b.dataset.href;
      $('.hero-kind', hero).textContent = b.dataset.kind;
      now.setAttribute('aria-label', `${text}を詳しく見る`);
      title.classList.toggle('is-jp', /[ぁ-んァ-ン一-龠]/.test(text));
      title.replaceChildren(...(/[A-Za-z]/.test(text) ? text.split(/(?<= )/) : [...text]).map((c, n) => {
        const s = document.createElement('span');
        s.style.setProperty('--i', n);
        s.textContent = c.replace(/ $/, ' ');
        return s;
      }));
      if (!fine) { // タッチの端末では、切り替わるたびに中央から色が広がる
        hero.classList.remove('is-full');
        setTimeout(() => hero.classList.add('is-full'), 500);
      }
      clearTimeout(timer);
      if (!paused) wait(DWELL);
    }
    function setPaused(v) {
      paused = v;
      hero.classList.toggle('is-paused', v);
      pauseBtn.setAttribute('aria-pressed', String(v));
      pauseBtn.textContent = v ? '自動で切り替える' : '自動切り替えを止める';
      clearTimeout(timer);
      if (!v) show(index);
    }
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    buttons.forEach((b, i) => b.addEventListener('click', () => show(i)));
    if (fine) {
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        hero.style.setProperty('--x', e.clientX - r.left + 'px');
        hero.style.setProperty('--y', e.clientY - r.top + 'px');
        hero.classList.add('is-lit');
      }, { passive: true });
      hero.addEventListener('pointerleave', () => hero.classList.remove('is-lit', 'is-full'));
      [now, $('.hero-list', hero)].forEach((el) => {
        el.addEventListener('pointerenter', () => hero.classList.add('is-full'));
        el.addEventListener('pointerleave', () => hero.classList.remove('is-full'));
      });
    }
    let startX = 0;
    hero.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => {
      const d = e.changedTouches[0].clientX - startX;
      if (Math.abs(d) > 50) show(index + (d < 0 ? 1 : -1));
    }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (reading) return; clearTimeout(timer); if (!document.hidden && !paused) show(index); });
    document.addEventListener('eve:open', () => { reading = true; clearTimeout(timer); left = Math.max(600, due - performance.now()); });
    document.addEventListener('eve:close', () => { reading = false; if (!paused) wait(left); });
    if (paused) setPaused(true);
    show(0);
  }

  // ---- 次のライブ：今日以降でいちばん近い公演を選ぶ（日本時間） ----
  const day = (s) => new Date(s + 'T00:00:00+09:00');
  const jpDate = (s) => `${s.replace(/-0?/g, '.')}（${'日月火水木金土'[new Date(s + 'T12:00:00Z').getUTCDay()]}）`;
  const lives = window.EVE_LIVES.filter((l) => day(l.date).getTime() + 864e5 > Date.now());
  if (lives[0]) {
    $$('[data-count]').forEach((el) => { el.dataset.count = lives[0].date + 'T00:00:00+09:00'; });
    $$('[data-next]').forEach((el) => { $('h2', el).textContent = lives[0].title; $('p', el).textContent = `${jpDate(lives[0].date)} ${lives[0].place}`; });
  }
  const liveList = $('[data-lives]');
  if (liveList) liveList.innerHTML = lives.map((l) => `<li><a href="${l.url}" target="_blank" rel="noopener"><time>${jpDate(l.date)}</time><strong>${l.title}<small>${l.place}</small></strong></a></li>`).join('');

  // NEXT LIVE / Split。各字の送り幅と、高さ100のオリジナル字形。
  const splitDigits = [
    [70, 'M37 0C58 0 69 21 69 48C69 78 55 100 34 100C13 100 1 80 1 52C1 22 16 0 37 0ZM36 4C23 4 21 23 21 52C21 82 24 96 34 96C46 96 49 81 49 49C49 17 46 4 36 4Z'], // 0
    [47, 'M0 20Q18 14 31 0H34V85Q34 95 47 96V99H0V96Q15 95 15 85V28Q15 21 0 23Z'], // 1
    [67, 'M2 98V94C31 63 45 46 45 23C45 10 40 4 31 4C20 4 14 11 15 16C30 23 21 39 11 36C4 35 1 30 2 23C3 11 16 0 34 0C53 0 65 10 65 25C65 44 44 60 22 81H45C55 81 59 77 64 65H67L63 98Z'], // 2
    [66, 'M6 25C10 6 25 0 38 0C71 0 73 35 40 45C77 46 72 87 38 97C21 103 1 98 1 87C1 76 16 75 19 85Q21 96 29 95C47 94 56 47 21 51L20 48C56 35 46 7 31 8Q16 7 9 26Z'], // 3
    [74, 'M45 1H61V65H74L72 72H61V99H42V72H0V66ZM42 65V14L6 65Z'], // 4
    [66, 'M15 3H60L64 0H66L59 20H17L14 39C34 30 64 35 64 62C64 85 42 100 21 100C11 100 0 96 0 87C0 77 15 76 18 86Q20 96 26 96C52 96 56 34 10 46L8 45Z'], // 5
    [68, 'M62 0L63 3C37 9 22 26 20 48C27 40 34 37 43 37C76 37 75 100 34 100C13 100 1 83 1 59C1 25 27 4 62 0ZM20 55C19 80 22 96 34 96C51 96 53 43 36 43Q27 43 20 55Z'], // 6
    [68, 'M4 0H7L11 3H67V7C48 40 40 66 38 96L16 100C19 73 36 46 56 21H20Q8 21 3 35H0Z'], // 7
    [68, 'M43 43C82 60 70 100 33 100C-2 100 -12 65 20 54C-10 34 3 0 36 0C66 0 77 28 43 43ZM39 41C59 28 51 4 35 4C17 4 12 26 39 41ZM24 56C4 70 14 96 34 96C54 96 57 73 24 56Z'], // 8
    [68, 'M5 100L4 97Q42 86 47 52C40 59 33 63 24 63C-9 63 -8 0 33 0C54 0 66 17 66 41C66 75 40 96 5 100ZM47 45C48 20 45 4 33 4C16 4 14 57 31 57Q40 57 47 45Z'], // 9
  ];

  function splitNumber(days, index) {
    const text = String(days);
    let x = 0;
    const digits = [...text].map((digit, i) => {
      const [width, path] = splitDigits[digit];
      const position = x + 12;
      x += width + 4;
      const glyph = `<path fill-rule="evenodd" d="${path}"/>`;
      let parts = `<g class="split-left">${glyph}</g>`;

      // 末尾だけに帯と同じ向きの切れ目を残す。光はこの隙間を通る。
      if (i === text.length - 1) {
        const id = `live-cut-${index}`;
        const c = width * .51;
        const top = c + 28.8, bottom = c - 28.8, gap = 1.88;
        parts = `
          <clipPath id="${id}-a"><path d="M-80 -30H${top - gap}L${bottom - gap} 130H-80Z"/></clipPath>
          <clipPath id="${id}-b"><path d="M${top + gap} -30H145V130H${bottom + gap}Z"/></clipPath>
          <g class="split-left"><g clip-path="url(#${id}-a)">${glyph}</g></g>
          <g class="split-right"><g clip-path="url(#${id}-b)">${glyph}</g></g>
          <path class="split-light" stroke="currentColor" stroke-width="1.8" pathLength="1"
                d="M${c + 21} -8L${c - 21} 108"/>`;
      }
      return `<g class="split-digit" style="--digit:${i}" transform="translate(${position} 0) skewX(-7)">${parts}</g>`;
    });
    const width = x + 10;
    return `<svg class="split-number" viewBox="0 -6 ${width} 112" width="${width / 112}em" height="1em"
                 aria-hidden="true" fill="currentColor">${digits.join('')}</svg><span class="sr">${text}</span>`;
  }

  $$('[data-count]').forEach((el, index) => {
    const days = Math.ceil((new Date(el.dataset.count) - Date.now()) / 864e5);
    const b = $('b', el);
    if (days > 0) {
      el.classList.add('is-split');
      if (days > 99) el.classList.add('is-long');
      b.innerHTML = splitNumber(days, index);
    } else {
      el.classList.add('is-word');
      b.textContent = days > -2 ? 'TODAY' : 'ENDED';
      $('span', el).textContent = '';
    }

    const band = el.closest('.next, .live-hero');
    if (!band) return;
    if (calm) { band.classList.add('is-in'); return; }
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      // 青い帯と数字のアニメーションを同時に開始する。
      const delay = band.matches('.live-hero') ? (window.eveMoved ? 420 : 120) : 0;
      setTimeout(() => band.classList.add('is-in'), delay);
    }, { threshold: band.matches('.live-hero') ? 0 : .45 });
    seen.observe(band);
  });

  // ---- 絞り込みボタン ----
  // 絞り込む間だけボタンを画面の切り替えから切り離し、つまみの動きを止めない（ページの移動では、ほかの要素と一緒に現れる）
  let filtering = null;
  function change(fn) {
    if (!document.startViewTransition || calm) { fn(); return; }
    const root = document.documentElement;
    root.classList.add('is-filtering');
    const vt = document.startViewTransition(fn);
    filtering = vt;
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).then(() => { if (filtering === vt) root.classList.remove('is-filtering'); });
  }
  function tabs(host, items, draw) {
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', '絞り込み');
    const pill = document.createElement('span');
    pill.className = 'tabs-pill';
    pill.setAttribute('aria-hidden', 'true');
    host.append(pill);
    const place = () => {
      const on = $('[aria-pressed="true"]', host);
      if (!on) return;
      pill.style.width = on.offsetWidth + 'px';
      pill.style.translate = on.offsetLeft + 'px 0';
    };
    items.forEach(([key, label, n], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = label + (n === '' ? '' : `<small>${n}</small>`);
      b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', () => {
        $$('button', host).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        place();
        b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
        change(() => draw(key));
      });
      host.append(b);
    });
    draw(items[0][0]);
    place();
    new ResizeObserver(place).observe(host);
    document.fonts.ready.then(place);
  }

  // ---- ニュース（文言は data.js のまま出す） ----
  const newsRow = (arrow) => (n) => {
    const out = n.url && n.url.startsWith('http');
    const title = (arrow && !n.title.startsWith('→') ? '→ ' : '') + n.title;
    const body = `<time>${n.date}</time><strong>${n.ended ? `<s>${title}</s>` : title}</strong>`;
    return `<li>${n.url ? `<a href="${n.url}"${out ? ' target="_blank" rel="noopener"' : ''}>${body}</a>` : `<div${n.ended ? ' class="is-ended"' : ''}>${body}</div>`}</li>`;
  };
  const infoList = $('[data-info]');
  if (infoList) tabs($('[data-news-tabs]'), Object.keys(window.EVE_INFO).map((k) => [k, k.toUpperCase(), '']), (key) => { infoList.innerHTML = window.EVE_INFO[key].map(newsRow(true)).join(''); });
  const newsList = $('[data-news]');
  if (newsList) {
    let page = 0;
    newsList.innerHTML = news[0].map(newsRow()).join('');
    $('[data-news-next]').addEventListener('click', (ev) => {
      const from = newsList.children.length;
      page += 1;
      newsList.insertAdjacentHTML('beforeend', news[page].map(newsRow()).join(''));
      if (page === news.length - 1) ev.target.parentElement.remove();
      const first = newsList.children[from].firstElementChild;
      if (first.tagName !== 'A') first.tabIndex = -1;
      first.focus({ preventScroll: true });
    });
  }

  // ---- つかんで横に動かす：離すと勢いで少し滑り、動かした直後のクリックは無効にする ----
  function drag(el) {
    let down = false;
    let moved = false;
    let x = 0;
    let v = 0;
    let t = 0;
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); el.classList.remove('is-gliding'); };
    const glide = () => {
      el.scrollLeft -= v;
      v *= .95;
      if (Math.abs(v) > .4) raf = requestAnimationFrame(glide); else stop();
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button) return; // タッチは端末の標準の動きに任せる
      stop();
      down = true; moved = false; x = e.clientX; v = 0; t = e.timeStamp;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const d = e.clientX - x;
      if (!moved && Math.abs(d) < 6) return;
      if (!moved) { moved = true; el.classList.add('is-dragging'); }
      el.scrollLeft -= d;
      v = v * .6 + (d / Math.max(1, e.timeStamp - t)) * 16 * .4;
      x = e.clientX; t = e.timeStamp;
    });
    const end = (e) => {
      if (!down) return;
      down = false;
      el.classList.remove('is-dragging');
      if (!moved || calm || e.timeStamp - t > 80) return;
      el.classList.add('is-gliding');
      raf = requestAnimationFrame(glide);
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('wheel', stop, { passive: true });
    // 端まで来たら、反対側の端へ回る
    $$('[data-rail-move]').forEach((b) => b.addEventListener('click', () => {
      stop();
      const d = Number(b.dataset.railMove);
      const max = el.scrollWidth - el.clientWidth;
      const left = d < 0 && el.scrollLeft < 4 ? max : d > 0 && el.scrollLeft > max - 4 ? 0 : el.scrollLeft + d * el.clientWidth * .7;
      el.scrollTo({ left, behavior: calm ? 'auto' : 'smooth' });
    }));
  }

  // ---- ディスコグラフィー ----
  const isBook = (w) => w.group === 'other';
  const picture = (w) => `<img src="img/img_${w.id}.webp" alt="" loading="lazy"${isBook(w) ? ' class="is-book"' : ''}>`;
  const card = (w, href) => `<a href="${href}" data-id="${w.id}"><span class="cover">${picture(w)}${picture(w)}</span><b>${w.title}</b><small>${w.kind}</small>${w.note ? `<span class="heard">${w.note}</span>` : ''}</a>`;
  // タッチの端末では、画面の中央に来たジャケットに色が戻る
  const coverIO = fine ? null : new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-seen', e.isIntersecting)), { rootMargin: '-25% 0px -25% 0px', threshold: .4 });
  const watchCovers = () => { if (coverIO) $$('.cover').forEach((c) => coverIO.observe(c)); };

  const rail = $('[data-rail]');
  if (rail) rail.innerHTML = works.filter((w) => w.group !== 'other').map((w) => card(w, `index-discography.html#${w.id}`)).join('');
  if (rail) drag(rail);

  const grid = $('[data-grid]');
  let shown = works; // 詳細の「前へ・次へ」で送る範囲
  if (grid) {
    const pick = (key) => works.filter((w) => key === 'all' || w.group === key || (key === 'tie' && w.tie));
    tabs($('[data-disco-tabs]'), [['all', 'ALL'], ['album', 'ALBUM'], ['single', 'SINGLE'], ['tie', 'TIE-UP'], ['other', 'OTHER']].map(([k, l]) => [k, l, pick(k).length]), (key) => {
      shown = pick(key);
      grid.innerHTML = shown.map((w) => `<li>${card(w, '#' + w.id)}</li>`).join('');
      watchCovers();
    });
  }

  // ---- 曲や本の詳細：どのページからでも、その場に重ねて開く ----
  if (window.EVE_DETAIL) {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="work" aria-labelledby="work-title">
      <button class="work-close" type="button" aria-label="閉じる"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
      <div class="work-stage"><img class="work-img" alt=""></div>
      <div class="work-text">
        <div class="work-body" tabindex="-1" autofocus>
          <p class="work-kind"></p>
          <h2 id="work-title"></h2>
          <p class="work-note"></p>
          <div class="work-more"></div>
        </div>
        <div class="work-move"><button type="button" data-move="-1"></button><button type="button" data-move="1"></button></div>
      </div>
    </dialog>`);
    const dialog = $('dialog.work');
    const stage = $('.work-stage', dialog);
    const detail = window.EVE_DETAIL;
    const songKey = (t) => t.normalize('NFKC').toLowerCase().replace(/\s/g, '');
    const mvOf = (t) => window.EVE_MV[songKey(t)] || [];
    const names = (label, list) => `<h3>${label}</h3><p class="names">${list.map(([n, url]) => `<a href="${url}" target="_blank" rel="noopener">${n}</a>`).join('')}</p>`;
    const out = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
    const tile = (w) => `<a class="tile" href="#${w.id}"><img src="img/img_${w.id}.webp" alt="" width="64" height="64" loading="lazy"><span>${w.title}<small>${w.kind}</small></span></a>`;
    const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
    const playCard = ([id, length], text) => `<button class="mv" type="button" data-play="${id}"><span class="mv-pic"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" width="320" height="180">${playIcon}</span><span class="mv-text"><b>${text}</b><small>${length} ・ 音が出ます</small></span></button>`;
    const playRow = ([id, length], text) => `<button class="track" type="button" data-play="${id}">${text}<span class="track-mv">${playIcon}MV <span>${length}</span></span></button>`;

    // この曲が入っているアルバム、楽譜、ほかの巻など、つながりのあるもの
    function related(w) {
      const has = (x) => (detail[x.id]?.tracks || []).some(([t]) => songKey(t) === songKey(w.title));
      const root = w.id.replace(/_(score|film)$/, '');
      if (w.group === 'single') return ['この曲が入っているアルバム', works.filter((x) => x.group === 'album' && !detail[x.id]?.noMv && has(x))];
      const series = w.id.match(/^(inochinotabekata|karanokioku)/);
      if (series) return ['シリーズのほかの本', works.filter((x) => x !== w && x.id.startsWith(series[0]))];
      if (w.id.startsWith('zingai') || w.id === 'card_collection') return ['ZINGAIの世界をもっと', works.filter((x) => x !== w && (x.id.startsWith('zingai') || x.id === 'card_collection'))];
      return [w.group === 'album' ? 'ライブ映像と楽譜' : 'もとになったアルバム', works.filter((x) => x !== w && [root, root + '_score', root + '_film'].includes(x.id))];
    }

    function more(w) {
      const d = detail[w.id] || {};
      const own = w.group === 'single' ? mvOf(w.title) : [];
      const song = w.group === 'album' && !d.digest && !d.noMv ? (d.tracks || []).find(([t]) => mvOf(t).length) : null;
      const html = [];
      if (d.text) html.push(`<p>${d.text}</p>`);
      if (own.length) html.push(playCard(own[0], 'MVを観る'));
      if (d.digest) html.push(playCard(d.digest, d.digest[2]));
      if (song) html.push(playCard(mvOf(song[0])[0], `「${song[0]}」のMVを観る`));
      if (own.length > 1) html.push(`<ul class="tracks is-plain">${own.slice(1).map((m) => `<li>${playRow(m, `<span class="track-name">${m[2]}</span>`).replace('MV <span>', '<span>')}</li>`).join('')}</ul>`);
      if (d.credits) html.push(`<dl class="credits">${d.credits.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`);
      if (d.tracks) {
        html.push(`<h3>${d.tracksLabel || '収録曲'}<small>${d.tracks.length}</small></h3><ol class="tracks">${d.tracks.map(([t, note], i) => {
          const name = `<i>${i + 1}</i><span class="track-name">${t}${note ? `<small>${note}</small>` : ''}</span>`;
          const mv = d.noMv ? null : mvOf(t)[0];
          return `<li>${mv ? playRow(mv, name) : `<div class="track">${name}</div>`}</li>`;
        }).join('')}</ol>`);
      }
      const [label, list] = related(w);
      if (list.length) html.push(`<h3>${label}</h3><div class="tiles">${list.map(tile).join('')}</div>`);
      if (d.listen) html.push(names('聴く', d.listen));
      if (d.buy) html.push(names(w.id === 'underblue_film' ? 'Blu-ray・DVDを買う' : 'CDを買う', d.buy));
      if (/kadokawa/.test(d.link)) html.push(names('本を買う・ためし読み', [['KADOKAWA', d.link]]));
      if (!w.noPage && w.id !== 'yamiyo') {
        const what = d.lyrics ? '歌詞を公式サイトで読む' : w.group === 'album' ? '仕様や特典を公式サイトで見る' : 'Eve公式サイトの紹介を読む';
        html.push(`<p class="official">${out(`https://eveofficial.com/discography/${w.id}${w.id === 'underblue_score' ? '' : '.html'}`, what)}</p>`);
      }
      return html.join('');
    }

    // MVはこの画面の中で再生する。押すまでは何も読み込まない
    function stop() {
      $('.player', stage)?.remove();
      stage.classList.remove('is-playing');
      $$('.is-now', dialog).forEach((x) => x.classList.remove('is-now'));
    }
    function play(b) {
      const id = b.dataset.play;
      stop();
      stage.classList.add('is-playing');
      b.classList.add('is-now');
      stage.insertAdjacentHTML('beforeend', `<div class="player"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1" title="${$('b, .track-name', b).firstChild.textContent}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><p>${out('https://www.youtube.com/watch?v=' + id, 'YouTubeで開く')}<button type="button" data-stop>ジャケットに戻す</button></p></div>`);
      if (dialog.scrollTop) dialog.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    }

    // 「前へ・次へ」で長い題名を折り返してよい位置（この語のあと）。ほかは空白でだけ折り返す
    const breaks = /あびすいん|ゴースト|ティーンエイジ|フラットウッズの|モンスター/g;
    let current = null;
    const around = (d) => {
      const pool = shown.includes(current) ? shown : works;
      return pool[(pool.indexOf(current) + d + pool.length) % pool.length];
    };
    function open(id) {
      const w = works.find((x) => x.id === id);
      if (!w) { if (dialog.open) dialog.close(); return; }
      stop();
      current = w;
      const img = $('.work-img', dialog);
      img.src = `img/img_${w.id}.webp`;
      img.alt = `${w.title}の${w.group === 'other' ? 'ビジュアル' : 'ジャケット'}`;
      img.classList.toggle('is-book', isBook(w));
      $('.work-kind', dialog).textContent = w.date ? `${w.kind} ・ ${w.date}` : w.kind;
      $('.work-note', dialog).textContent = w.note || '';
      $('#work-title').textContent = w.title;
      $('.work-more', dialog).innerHTML = more(w);
      $$('[data-move]', dialog).forEach((b) => {
        const x = around(Number(b.dataset.move));
        b.innerHTML = `<i><img src="img/img_${x.id}.webp" alt="" width="114" height="112"></i><span><small>${b.dataset.move > 0 ? 'Next' : 'Prev'}</small><b>${x.title.replace(breaks, '$&<wbr>')}</b></span>`;
        b.style.setProperty('--n', [...x.title].reduce((n, c) => n + (c < '\u0100' ? .62 : 1), 0).toFixed(1)); // 題名の長さ（全角を1とする）
        b.setAttribute('aria-label', `${b.dataset.move > 0 ? '次' : '前'}へ：${x.title}`);
      });
      if (!dialog.open) { dialog.showModal(); document.dispatchEvent(new Event('eve:open')); }
      dialog.scrollTop = 0;
      $('.work-body', dialog).scrollTop = 0;
      if (!calm) img.animate([{ filter: 'grayscale(1)', clipPath: 'circle(20% at 50% 50%)' }, { filter: 'grayscale(0)', clipPath: 'circle(100% at 50% 50%)' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    // 開くと履歴を1つ足す。「戻る」でも閉じるボタンでも、いま見ていた位置に戻る
    const fromHash = () => open(decodeURIComponent(location.hash.slice(1)));
    const go = (w) => { history.replaceState(history.state, '', '#' + w.id); open(w.id); };
    const move = (d) => go(around(d));
    addEventListener('popstate', fromHash);
    fromHash();
    document.addEventListener('click', (ev) => {
      const link = ev.target.closest('a[href*="#"]');
      if (!link || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; // 別タブで開く操作は、そのまま通す
      const url = new URL(link.href);
      const id = decodeURIComponent(url.hash.slice(1));
      const here = url.pathname === location.pathname || url.pathname.endsWith('/index-discography.html');
      if (!here || !works.some((w) => w.id === id)) return;
      ev.preventDefault();
      history.pushState({ work: true }, '', '#' + id);
      open(id);
    });
    $$('[data-move]', dialog).forEach((b) => b.addEventListener('click', () => move(Number(b.dataset.move))));
    dialog.addEventListener('click', (e) => {
      const b = e.target.closest('[data-play]');
      const a = e.target.closest('.tile');
      if (b) play(b);
      if (e.target.closest('[data-stop]')) stop();
      if (a) { e.preventDefault(); go(works.find((w) => '#' + w.id === a.getAttribute('href'))); }
    });
    dialog.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); });
    $('.work-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      stop();
      document.dispatchEvent(new Event('eve:close'));
      if (history.state?.work) history.back();
      else if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });
  }
  watchCovers();
  // カーソルが入った場所から色が広がる
  document.addEventListener('pointerover', (e) => {
    const a = e.target.closest && e.target.closest('a[data-id]');
    if (!a || a.contains(e.relatedTarget)) return;
    const c = $('.cover', a);
    const r = c.getBoundingClientRect();
    c.style.setProperty('--x', e.clientX - r.left + 'px');
    c.style.setProperty('--y', e.clientY - r.top + 'px');
  });

  // ---- 帯：ふだんはゆっくり、スクロールすると速く流れる。見えている間だけ動かす ----
  const bands = $$('.band').map((el) => ({ run: $('.band-run', el), dir: Number(el.dataset.dir), x: 0 }));
  if (bands.length && !calm) {
    let speed = .4;
    let last = scrollY;
    let raf = 0;
    const step = () => {
      speed += (.4 + Math.min(14, Math.abs(scrollY - last) * .25) - speed) * .08;
      last = scrollY;
      bands.forEach((b) => {
        const half = b.run.scrollWidth / 2;
        b.x = (b.x + speed) % half;
        b.run.style.transform = `translate3d(${b.dir < 0 ? -b.x : b.x - half}px,0,0)`;
      });
      raf = requestAnimationFrame(step);
    };
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) { last = scrollY; raf = requestAnimationFrame(step); }
    }).observe($('.bands'));
  }

  // ---- 現れる動き、年表の現在地 ----
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.snap').forEach((ul) => $$('li', ul).forEach((li, i) => li.style.setProperty('--i', i)));
  $$('.block-head, .block:not(.is-first) > .tabs, .news, .rail, .show, .past, .years li').forEach((el) => { el.classList.add('rv'); io.observe(el); });
  const yearIO = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-now', e.isIntersecting)), { rootMargin: '-35% 0px -45% 0px' });
  $$('.years li').forEach((el) => yearIO.observe(el));
})();
