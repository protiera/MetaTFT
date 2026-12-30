/* Small button in the corner: which players did I meet the most in my own finished games?
   The visitor's browser asks MetaTFT's public profile (it allows calls from other pages), nothing is stored on the site. Two requests for
   the games, then one match file per name, only for the rows scrolled into view. Past games only: no current lobby, no comps of the others (Riot policy).
   'player_ids' of a game is in the order of the places, like the match file (checked on 4 games, 2026-12-30). Sets before 18 have no ids. */
(function () {
  var API = 'https://api.metatft.com/public/profile/lookup_by_riotid/', DAY = 864e5, TOP = 50;
  var REGIONS = { euw1: 'EUW', eun1: 'EUNE', na1: 'NA', kr: 'KR', br1: 'BR', tr1: 'TR', jp1: 'JP', la1: 'LAN', la2: 'LAS', oc1: 'OCE', vn2: 'VN', sg2: 'SEA', tw2: 'TW', me1: 'ME', ru: 'RU' };
  var css = '.pm-b{position:fixed;right:16px;bottom:16px;z-index:30;width:36px;height:36px;border:0;border-radius:50%;display:grid;place-items:center;background:var(--clickable);color:var(--muted);cursor:pointer;opacity:.7}.pm-b:hover,.pm-b[aria-expanded=true]{opacity:1;color:var(--primary)}.pm-b svg{width:19px;height:19px}' +
    '.pm{position:fixed;right:16px;bottom:60px;z-index:31;width:330px;max-width:calc(100vw - 32px);max-height:calc(100vh - 90px);overflow:auto;padding:14px;border-radius:14px;background:var(--card);box-shadow:0 0 0 1px var(--line),0 14px 40px rgba(0,0,0,.55);color:var(--text);font-size:13px}.pm[hidden]{display:none}.pm h2{margin:0 0 9px;font-size:15px}' +
    '.pm form{display:flex;gap:6px}.pm input,.pm select{height:32px;border:1px solid var(--line);border-radius:8px;background:var(--input);color:var(--text);padding:0 9px;font:inherit}.pm input{flex:1;min-width:0}.pm select{padding:0 4px}.pm form button{height:32px;border:0;border-radius:8px;padding:0 12px;background:var(--primary);color:#1a1400;font:700 13px Overpass,"Segoe UI",sans-serif;cursor:pointer}' +
    '.pm-t{display:flex;gap:3px;margin:10px 0 6px;padding:3px;border-radius:9px;background:var(--clickable)}.pm-t button{flex:1;border:0;border-radius:7px;padding:5px 2px;background:none;color:var(--text2);font:600 12px Overpass,"Segoe UI",sans-serif;cursor:pointer}.pm-t button.on{background:var(--primary);color:#1a1400}' +
    '.pm p{margin:8px 0 0;color:var(--muted);line-height:1.4}.pm ol{list-style:none;margin:0;padding:0 6px 0 0;max-height:min(440px,calc(100vh - 260px));overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}.pm li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:0 6px;padding:6px 2px;border-top:1px solid var(--line)}.pm li:first-child{border:0}.pm li b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pm li b i{font-style:normal;font-weight:400;color:var(--muted)}.pm li small{color:var(--muted)}.pm li small+small{text-align:right}.pm li em{grid-row:span 2;align-self:center;font-style:normal;color:var(--muted)}.pm li span{font-weight:700;color:var(--primary)}';
  var make = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var style = make('style'); style.textContent = css; document.head.appendChild(style);
  var btn = make('button', 'pm-b'), box = make('section', 'pm'); btn.type = 'button'; btn.title = 'Players I meet the most'; btn.setAttribute('aria-label', btn.title); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.6c1.9.9 3 2.8 3 5.4"/></svg>';
  box.hidden = true; box.setAttribute('aria-label', btn.title);
  var form = make('form'), name = make('input'), region = make('select'), go = make('button', '', 'Find'), tabs = make('div', 'pm-t'), list = make('ol'), note = make('p');
  name.placeholder = 'Name#TAG'; name.setAttribute('aria-label', 'Riot ID'); name.autocomplete = 'off'; name.spellcheck = false; region.setAttribute('aria-label', 'Region');
  Object.keys(REGIONS).forEach(function (r) { var o = make('option', '', REGIONS[r]); o.value = r; region.appendChild(o); });
  form.append(name, region, go); box.append(make('h2', '', 'Players I meet the most'), form, tabs, list, note); document.body.append(btn, box);
  tabs.style.display = 'none';
  try { var s = JSON.parse(localStorage.getItem('metMost') || '{}'); name.value = s.name || ''; if (REGIONS[s.region]) region.value = s.region; } catch (e) {}

  var games = [], me = null, set = 0, period = 'set', names = {}, files = {}, run = 0, eye = null;
  var PERIODS = [['week', '7 days'], ['month', '30 days'], ['set', 'This set'], ['all', 'Both sets']];
  PERIODS.forEach(function (p) { var b = make('button', '', p[1]); b.type = 'button'; b.dataset.p = p[0]; b.onclick = function () { period = p[0]; draw(); }; tabs.appendChild(b); });

  function ask(server, who, tag, n) {
    return fetch(API + server + '/' + encodeURIComponent(who) + '/' + encodeURIComponent(tag) + '?source=full_profile' + (n ? '&tft_set=TFTSet' + n : '')).then(function (r) {
      if (r.status === 404) throw new Error('No such player. Check the spaces in the name, the tag and the region.');
      if (!r.ok) throw new Error('MetaTFT does not answer (' + r.status + '). Try again later.');
      return r.json();
    });
  }
  function keep(d) { return (d.matches || []).filter(function (m) { return m.summary && (m.summary.player_ids || []).length; }).map(function (m) { return { t: m.match_timestamp, ids: m.summary.player_ids, url: m.match_data_url, set: +String(m.tft_set).replace(/\D/g, '') }; }); }
  function load(e) {
    e.preventDefault(); var id = name.value.trim(), at = id.lastIndexOf('#'), mine = ++run;
    list.textContent = ''; tabs.style.display = 'none';
    if (at < 1 || at === id.length - 1) { note.textContent = 'Write it like Name#TAG.'; return; }
    var who = id.slice(0, at).trim(), tag = id.slice(at + 1).trim(), server = region.value; note.textContent = 'Looking…'; go.disabled = true;
    ask(server, who, tag).then(function (d) {
      if (d.summoner.is_profile_hidden) throw new Error('This profile is hidden on MetaTFT.');
      var now = keep(d); set = now.length ? now[0].set : 0;
      return (set ? ask(server, who, tag, set - 1).then(keep, function () { return null; }) : Promise.resolve([])).then(function (old) {
        if (mine !== run) return;
        games = now.concat(old || []); me = d.summoner.id; tabs.lastChild.disabled = !old; try { localStorage.setItem('metMost', JSON.stringify({ name: id, region: server })); } catch (x) {}
        if (!games.length) { note.textContent = 'No game with its list of players for this set.'; return; }
        tabs.style.display = ''; draw();
      });
    }).catch(function (x) { if (mine === run) note.textContent = x instanceof TypeError ? 'MetaTFT cannot be reached.' : x.message; }).then(function () { if (mine === run) go.disabled = false; });
  }
  function count() {
    var from = period === 'week' ? Date.now() - 7 * DAY : period === 'month' ? Date.now() - 30 * DAY : 0, by = {};
    var g = games.filter(function (m) { return m.t >= from && (period !== 'set' || m.set === set); });
    g.forEach(function (m) { var my = m.ids.indexOf(me); m.ids.forEach(function (p, i) { if (p === me) return; var x = by[p] = by[p] || { id: p, n: 0, won: 0, last: m }; x.n++; if (my < i) x.won++; if (m.t > x.last.t) x.last = m; }); });
    return { games: g, top: Object.keys(by).map(function (k) { return by[k]; }).filter(function (x) { return x.n > 1; }).sort(function (a, b) { return b.n - a.n || b.last.t - a.last.t; }) };
  }
  function draw() {
    [].forEach.call(tabs.children, function (b) { b.classList.toggle('on', b.dataset.p === period); });
    var c = count(), top = c.top.slice(0, TOP), first = c.games.reduce(function (a, m) { return Math.min(a, m.t); }, Infinity), day = function (t) { return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
    list.textContent = ''; list.scrollTop = 0; if (eye) eye.disconnect();
    // a name costs one file: asked when its row comes near the visible part of the list
    eye = new IntersectionObserver(function (seen) { seen.forEach(function (s) { if (s.isIntersecting) { eye.unobserve(s.target); s.target.name(); } }); }, { root: list, rootMargin: '60px 0px' });
    top.forEach(function (x, i) {
      var li = make('li'), b = make('b'); li.append(make('em', '', i + 1), b, make('span', '', x.n + ' games'), make('small', '', 'last on ' + day(x.last.t)), make('small', '', 'you ahead ' + x.won + '/' + x.n)); list.appendChild(li);
      say(b, x.id);
      if (!names[x.id]) { li.name = function () { file(x.last).then(function () { say(b, x.id); }); }; eye.observe(li); }
    });
    note.textContent = (top.length ? '' : 'Nobody met twice. ') + c.games.length + ' ranked games' + (c.games.length ? ' since ' + day(first) : '') + '.' + (period === 'all' ? ' Older sets do not say who was in the game.' : '');
  }
  function say(b, id) { var n = names[id]; b.textContent = n ? n[0] : '…'; if (n) { b.append(make('i', '', '#' + n[1])); b.title = n[0] + '#' + n[1]; } }
  function file(m) {        // one match file names its eight players; each file is asked once
    return files[m.url] = files[m.url] || fetch(m.url).then(function (r) { return r.json(); }).then(function (d) {
      var p = (d.info || d).participants; if (p.length !== m.ids.length) throw 0;
      m.ids.forEach(function (id, i) { if (!names[id]) names[id] = [p[i].riotIdGameName, p[i].riotIdTagline]; });
    }).catch(function () { m.ids.forEach(function (id) { if (!names[id]) names[id] = ['name not found', '?']; }); });
  }
  form.addEventListener('submit', load);
  btn.onclick = function () { box.hidden = !box.hidden; btn.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) name.focus(); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
})();
