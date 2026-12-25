const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CATS = ['My Resume', "Friends' Resumes", 'Certificates', 'College Documents', 'Project Files', 'Images', 'Presentations', 'Other Documents'];
const TYPES = ['pdf','doc','docx','ppt','pptx','jpg','jpeg','png','zip'];
const PERSON = ['name','intro','about','education','college','technical_skills','soft_skills','interests','achievements','certifications','internships','experience','projects','github','linkedin','other_links','contact'];
const PROJECT = ['title','description','technologies','github','demo'];
let user, people = [], projects = [], files = [], urls = {};

const toast = m => { $('#toast').textContent = m; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').textContent = '', 4000); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const run = async fn => { try { await fn(); } catch (e) { toast('Failed: ' + e.message); } };
const label = k => k[0].toUpperCase() + k.slice(1).replaceAll('_', ' ');
const link = v => /^https?:\/\//i.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>` : esc(v);
const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB';
const store = () => db.storage.from('library');

async function load() {
  [people, projects, files] = await Promise.all(['profiles','projects','files'].map(async t => must(await db.from(t).select('*').order('created_at', { ascending: false }))));
  if (!people.some(p => p.is_self)) {
    people.push(must(await db.from('profiles').insert({ is_self: true, data: { name: 'My name' } }).select().single()));
  }
  urls = {};
  const imgs = people.flatMap(p => [p.data.avatar, p.data.cover]).concat(files.filter(f => f.project_id).map(f => f.path)).filter(Boolean);
  if (imgs.length) must(await store().createSignedUrls(imgs, 3600)).forEach(u => urls[u.path] = u.signedUrl);
  render();
}

const img = (path, cls) => urls[path] ? `<img class="${cls}" src="${urls[path]}" alt="">` : '';
const fileCard = f => `<article class="card" data-id="${f.id}"><h3>${esc(f.name)}</h3><small>${esc(f.type.toUpperCase())}, ${size(f.size)}, ${new Date(f.created_at).toLocaleDateString()}<br>${esc(f.category)}</small><div class="row">
${['pdf','jpg','jpeg','png'].includes(f.type) ? '<button data-a="preview">Preview</button>' : ''}<button data-a="download">Download</button><button data-a="rename">Rename</button><button data-a="replace">Replace</button><button data-a="del-file">Delete</button></div></article>`;
const grid = (a, empty) => `<div class="grid">${a.join('') || `<p>${empty}</p>`}</div>`;
const uploader = (cat, pid = '', prj = '') => `<div id="drop" data-pid="${pid}" data-prj="${prj}"><p>Drop files here, or choose them</p><select id="cat">${CATS.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select> <input id="pick" type="file" multiple accept="${TYPES.map(t => '.' + t)}"><progress max="100" hidden></progress></div>`;

function person(p) {
  const d = p.data;
  return `${img(d.cover, 'cover')}<div>${img(d.avatar, 'avatar')}</div><h1>${esc(d.name)}</h1>
  <div class="row" data-id="${p.id}"><button class="primary" data-a="edit-person">Edit profile</button><label class="btn">Photo<input type="file" hidden accept=".jpg,.jpeg,.png" data-photo="avatar"></label><label class="btn">Cover<input type="file" hidden accept=".jpg,.jpeg,.png" data-photo="cover"></label>${p.is_self ? '' : '<button data-a="del-person">Delete friend</button>'}</div>
  ${grid(PERSON.slice(1).filter(k => d[k]).map(k => `<div class="card"><h3>${label(k)}</h3><p>${link(d[k])}</p></div>`), 'Choose Edit profile to add details.')}
  <h2>Files and resume</h2>${uploader(p.is_self ? CATS[0] : CATS[1], p.id)}${grid(files.filter(f => f.profile_id === p.id).map(fileCard), 'No files yet.')}`;
}

function render() {
  const [page, id] = (location.hash.slice(1) || 'dashboard').split('/');
  const me = people.find(p => p.is_self), friends = people.filter(p => !p.is_self);
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + page));
  let h = '';
  if (page === 'dashboard') h = `<h1>Welcome, ${esc(me.data.name)}</h1><div class="row"><a href="#friends">Add a friend</a><a href="#projects">Add a project</a><a href="#files">Upload files</a></div>${grid([['Friends', friends], ['Files', files], ['Projects', projects], ['Certificates', files.filter(f => f.category === 'Certificates')]].map(([n, a]) => `<div class="card"><div class="num">${a.length}</div>${n}</div>`))}<h2>Recent uploads</h2>${grid(files.slice(0, 4).map(fileCard), 'Nothing uploaded yet.')}<h2>Recently added friends</h2>${grid(friends.slice(0, 4).map(card), 'No friends yet.')}`;
  else if (page === 'profile') h = person(me);
  else if (page === 'friend') h = people.some(p => p.id === id) ? person(people.find(p => p.id === id)) : '<p>Friend not found.</p>';
  else if (page === 'friends') h = `<h1>My Friends</h1><div class="row"><input id="find" placeholder="Search by name"><button class="primary" data-a="add-person">Add friend</button></div>${grid(friends.map(card), 'Add your first friend.')}`;
  else if (page === 'projects') h = `<h1>My Projects</h1><button class="primary" data-a="add-project">Add project</button>${grid(projects.map(p => `<article class="card" data-id="${p.id}"><h3><a href="#project/${p.id}">${esc(p.data.title)}</a></h3><p>${esc(p.data.technologies)}</p></article>`), 'Add your first project.')}`;
  else if (page === 'project') { const p = projects.find(p => p.id === id), own = files.filter(f => f.project_id === id); h = p ? `<h1>${esc(p.data.title)}</h1><div class="row" data-id="${id}"><button data-a="edit-project">Edit</button><button data-a="del-project">Delete</button></div>${PROJECT.slice(1).filter(k => p.data[k]).map(k => `<h3>${label(k)}</h3><p>${link(p.data[k])}</p>`).join('')}${own.filter(f => urls[f.path] && ['jpg','jpeg','png'].includes(f.type)).map(f => img(f.path, 'cover')).join('')}<h2>Screenshots and reports</h2>${uploader('Project Files', '', id)}${grid(own.map(fileCard), 'No files yet.')}` : '<p>Project not found.</p>'; }
  else if (page === 'settings') h = `<h1>Settings</h1><p>${esc(user.email)}</p><button data-theme>Light / dark</button><h3>Change password</h3><button data-a="password">Set new password</button>`;
  else {
    const fixed = page === 'certificates' ? ['Certificates'] : page === 'resume' ? CATS.slice(0, 2) : null;
    h = `<h1>${label(page)}</h1>${uploader(fixed ? fixed[0] : CATS[7])}<div class="row"><input id="find" placeholder="Search files">${fixed ? '' : `<select id="fc"><option value="">All categories</option>${CATS.map(c => `<option>${esc(c)}</option>`).join('')}</select>`}<select id="ft"><option value="">All types</option>${TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>${grid(files.filter(f => !fixed || fixed.includes(f.category)).map(fileCard), 'No files yet.')}`;
  }
  $('#view').innerHTML = h;
}
const card = p => `<a class="card" href="#friend/${p.id}">${img(p.data.avatar, 'avatar')}<h3>${esc(p.data.name)}</h3>${esc(p.data.college)}</a>`;

function form(keys, data, save) {
  const d = $('#dlg');
  d.innerHTML = `<form>${keys.map((k, i) => `<label>${label(k)}${i && !['github','linkedin','demo'].includes(k) ? `<textarea name="${k}" rows="2">${esc(data[k])}</textarea>` : `<input name="${k}" ${i ? 'type="url"' : 'required'} value="${esc(data[k])}">`}</label>`).join('')}<button class="primary">Save</button> <button type="button" onclick="dlg.close()">Cancel</button></form>`;
  d.querySelector('form').onsubmit = e => { e.preventDefault(); run(async () => { await save({ ...data, ...Object.fromEntries(new FormData(e.target)) }); d.close(); await load(); toast('Saved'); }); };
  d.showModal();
}

// XHR is used so that upload progress can be shown
async function send(path, file, replace) {
  const { data: { session } } = await db.auth.getSession();
  const bar = $('#view progress');
  await new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${SUPABASE_URL}/storage/v1/object/library/${path}`);
    x.setRequestHeader('Authorization', 'Bearer ' + session.access_token);
    x.setRequestHeader('apikey', SUPABASE_KEY);
    x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    if (replace) x.setRequestHeader('x-upsert', 'true');
    if (bar) { bar.hidden = false; x.upload.onprogress = e => bar.value = e.loaded / e.total * 100; }
    x.onload = () => x.status < 300 ? ok() : no(Error(x.responseText));
    x.onerror = () => no(Error('Network error'));
    x.send(file);
  });
}
const ext = f => f.name.split('.').pop().toLowerCase();
async function upload(file, meta) {
  if (!TYPES.includes(ext(file))) throw Error(file.name + ': unsupported type');
  const path = `${user.id}/${crypto.randomUUID()}.${ext(file)}`;
  await send(path, file);
  const { error } = await db.from('files').insert({ ...meta, path, name: file.name, type: ext(file), size: file.size });
  if (error) { await store().remove([path]); throw error; }
  return path;
}
const uploadAll = list => run(async () => {
  const z = $('#drop'), meta = { category: $('#cat').value, profile_id: z.dataset.pid || null, project_id: z.dataset.prj || null };
  for (const f of list) await upload(f, meta);
  await load(); toast('Upload complete');
});
async function removeFiles(list) {
  if (!list.length) return;
  must(await store().remove(list.map(f => f.path)));
  must(await db.from('files').delete().in('id', list.map(f => f.id)));
}

document.addEventListener('click', e => {
  if (e.target.closest('[data-theme]') && e.target.tagName === 'BUTTON') {
    const m = document.documentElement.dataset.mode === 'dark' ? '' : 'dark';
    document.documentElement.dataset.mode = m; localStorage.mode = m; return;
  }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.closest('[data-id]')?.dataset.id;
  const f = files.find(x => x.id === id), p = people.find(x => x.id === id), j = projects.find(x => x.id === id);
  const win = a === 'preview' ? window.open('', '_blank') : null;
  run(async () => {
    if (a === 'add-person') form(PERSON, {}, async data => must(await db.from('profiles').insert({ data })));
    if (a === 'edit-person') form(PERSON, p.data, async data => must(await db.from('profiles').update({ data }).eq('id', id)));
    if (a === 'add-project') form(PROJECT, {}, async data => must(await db.from('projects').insert({ data })));
    if (a === 'edit-project') form(PROJECT, j.data, async data => must(await db.from('projects').update({ data }).eq('id', id)));
    if (a === 'preview') win.location = must(await store().createSignedUrl(f.path, 300)).signedUrl;
    if (a === 'download') location.href = must(await store().createSignedUrl(f.path, 60, { download: f.name })).signedUrl;
    if (a === 'rename') { const name = prompt('New name', f.name)?.trim(); if (name) { must(await db.from('files').update({ name }).eq('id', id)); await load(); } }
    if (a === 'replace') {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.' + f.type;
      i.onchange = () => run(async () => { const n = i.files[0]; if (ext(n) !== f.type) throw Error('Choose a .' + f.type + ' file'); await send(f.path, n, true); must(await db.from('files').update({ name: n.name, size: n.size }).eq('id', id)); await load(); toast('Replaced'); });
      i.click();
    }
    if (a === 'password') { const password = prompt('New password (8+ characters)'); if (password) { if (password.length < 8) throw Error('Too short'); must(await db.auth.updateUser({ password })); toast('Password changed'); } }
    if (a.startsWith('del-') && confirm('Delete this permanently?')) {
      if (a === 'del-file') await removeFiles([f]);
      else {
        const key = a === 'del-person' ? 'profile_id' : 'project_id';
        await removeFiles(files.filter(x => x[key] === id));
        must(await db.from(a === 'del-person' ? 'profiles' : 'projects').delete().eq('id', id));
        location.hash = a === 'del-person' ? 'friends' : 'projects';
      }
      await load(); toast('Deleted');
    }
  });
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'pick') uploadAll([...t.files]);
  if (t.dataset.photo) run(async () => {
    const p = people.find(x => x.id === t.closest('[data-id]').dataset.id);
    const path = await upload(t.files[0], { category: 'Images', profile_id: p.id });
    must(await db.from('profiles').update({ data: { ...p.data, [t.dataset.photo]: path } }).eq('id', p.id));
    await load(); toast('Photo updated');
  });
});
document.addEventListener('input', () => {
  if (!$('#find')) return;
  const q = $('#find').value.toLowerCase(), c = $('#fc')?.value, ty = $('#ft')?.value;
  document.querySelectorAll('#view .grid > .card').forEach(el => {
    const f = files.find(x => x.id === el.dataset.id);
    el.hidden = !(f ? f.name.toLowerCase().includes(q) && (!c || f.category === c) && (!ty || f.type === ty) : el.querySelector('h3').textContent.toLowerCase().includes(q));
  });
});
['dragover','dragleave','drop'].forEach(n => document.addEventListener(n, e => {
  const z = e.target.closest?.('#drop'); if (n !== 'dragleave') e.preventDefault();
  z?.classList.toggle('over', n === 'dragover');
  if (z && n === 'drop') uploadAll([...e.dataTransfer.files]);
}));
document.documentElement.dataset.mode = localStorage.mode || '';
$('#login').onsubmit = e => { e.preventDefault(); run(async () => must(await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target))))); };
$('#logout').onclick = () => db.auth.signOut();
window.onhashchange = () => user && render();
db.auth.onAuthStateChange((_, s) => {
  const changed = s?.user.id !== user?.id; user = s?.user;
  $('#app').hidden = !user; $('#landing').hidden = !!user;
  if (!user) $('#view').innerHTML = '';
  else if (changed) { $('#view').textContent = 'Loading…'; setTimeout(() => run(load)); }
});
