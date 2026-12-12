const $ = id => document.getElementById(id);

const CATS = { Idea: '💡', Food: '🍔', Work: '💼', Study: '📚', Sport: '🏅', Music: '🎵' };
const GRACE_MIN = 60;   // a task counts as "missed" this many minutes after its time
const DAYS_SHOWN = 5;   // days in the date strip

const winQuotes = [
    'Small steps done today become big wins tomorrow.',
    "You said you would, and you did. That's how trust in yourself is built.",
    'Look at you getting things done. Keep that energy!',
    'Progress beats perfection every time.',
    "One task closer to the person you're becoming.",
    'Discipline is just keeping promises to yourself. Promise kept!'
];

const missedQuotes = [
    "Missing a task doesn't make you lazy. Reset and go again.",
    'A missed deadline is a lesson, not a verdict.',
    'Tomorrow is a fresh page. Pick one small thing and start.',
    "Don't quit. Reschedule it and try again.",
    'Even slow progress is progress. Start with just five minutes.',
    "You haven't failed, you just haven't finished yet."
];

let lastQuote = '';
function pick(list) {
    let q;
    do { q = list[Math.floor(Math.random() * list.length)]; } while (q === lastQuote && list.length > 1);
    lastQuote = q;
    return q;
}

/* ---------- Helpers ---------- */
function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
}

function ymd(d) {
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function fromYmd(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
}
function addDays(s, n) {
    const d = fromYmd(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
}
const todayStr = () => ymd(new Date());
const dueOf = t => (t.start ? new Date(`${t.date}T${t.start}`) : null);
const endOf = t => (t.end ? new Date(`${t.date}T${t.end}`) : null);

/* ---------- State ---------- */
let tasks = JSON.parse(localStorage.getItem('todoTasks2')) || [];
let selectedDate = todayStr();
let winStart = selectedDate;
let view = 'tasks';
let catFilter = null;
let editingId = null;
let pendingId = null;
let pendingImg = '';

function save() {
    try {
        localStorage.setItem('todoTasks2', JSON.stringify(tasks));
        return true;
    } catch (e) {
        alert('Storage is full. Try a smaller photo or delete old completed tasks.');
        return false;
    }
}

function jumpTo(ds) {
    selectedDate = ds;
    if (ds < winStart || ds >= addDays(winStart, DAYS_SHOWN)) winStart = ds;
}

/* ---------- Render ---------- */
function renderHeader() {
    const d = fromYmd(selectedDate);
    $('topDate').textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    $('dayTitle').textContent =
        selectedDate === todayStr() ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'long' });
    const n = tasks.filter(t => t.date === selectedDate).length;
    $('dayCount').textContent = `${n} Task${n === 1 ? '' : 's'}`;
}

function renderDays() {
    const box = $('days');
    box.innerHTML = '';
    for (let i = 0; i < DAYS_SHOWN; i++) {
        const ds = addDays(winStart, i);
        const d = fromYmd(ds);
        const b = el('button', 'day' + (ds === selectedDate ? ' on' : '') + (tasks.some(t => t.date === ds) ? ' has' : ''));
        b.dataset.date = ds;
        b.append(
            el('b', '', String(d.getDate())),
            el('small', '', d.toLocaleDateString('en-GB', { weekday: 'short' }))
        );
        box.appendChild(b);
    }
}

function renderTasks() {
    const list = $('taskList');
    list.innerHTML = '';

    let items = catFilter
        ? tasks.filter(t => t.cat === catFilter)
        : tasks.filter(t => t.date === selectedDate);

    items = [...items].sort((a, b) =>
        a.date.localeCompare(b.date) ||
        (a.start || '99:99').localeCompare(b.start || '99:99') ||
        a.id - b.id
    );

    if (!items.length) {
        list.appendChild(el('li', 'empty',
            catFilter ? 'No tasks in this category yet.' : 'No tasks for this day. Tap Add Now!'));
        return;
    }

    const now = new Date();

    items.forEach(t => {
        const due = dueOf(t);
        const end = endOf(t);
        const limit = end || (due && new Date(due.getTime() + GRACE_MIN * 60000));
        const ongoing = !t.done && due && now >= due && now <= limit;
        const overdue = !t.done && limit && now > limit;

        const li = el('li', 'task' + (ongoing ? ' now' : '') + (t.done ? ' done' : ''));
        li.dataset.id = t.id;

        const time = el('div', 'time', t.start ? (t.end ? `${t.start} - ${t.end}` : t.start) : 'Any time');

        const body = el('div', 'task-body');
        body.appendChild(el('strong', '', t.name));
        if (t.desc) body.appendChild(el('span', 'desc', t.desc));

        const meta = [`${CATS[t.cat] || ''} ${t.cat}`];
        if (catFilter) meta.push(fromYmd(t.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
        if (t.remind) meta.push('⏰');
        if (overdue) meta.push('Overdue');
        body.appendChild(el('span', 'meta' + (overdue ? ' overdue' : ''), meta.join(' · ')));

        const side = el('div', 'side');
        if (t.done && t.proof) side.appendChild(el('button', 'proof-btn', '📎'));
        const chk = el('button', 'check', t.done ? '✓' : '');
        chk.setAttribute('aria-label', t.done ? 'Mark as not done' : 'Mark as done');
        side.appendChild(chk);

        li.append(time, body, side);
        list.appendChild(li);
    });
}

function renderCats() {
    const box = $('catList');
    box.innerHTML = '';
    Object.entries(CATS).forEach(([name, icon]) => {
        const n = tasks.filter(t => t.cat === name).length;
        const b = el('button', 'cat-card');
        b.dataset.cat = name;

        const text = el('div', 'cat-text');
        text.append(el('strong', '', name), el('span', '', `${n} Task${n === 1 ? '' : 's'}`));

        b.append(el('span', 'cat-icon', icon), text, el('span', 'chev', '›'));
        box.appendChild(b);
    });
}

function render() {
    renderHeader();
    renderDays();

    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    $('taskList').hidden = view !== 'tasks';
    $('catList').hidden = view !== 'cats';
    $('days').parentElement.hidden = view !== 'tasks' || !!catFilter;
    $('fab').hidden = view !== 'cats';

    const pill = $('catPill');
    pill.hidden = !(view === 'tasks' && catFilter);
    if (catFilter) pill.textContent = `${CATS[catFilter]} ${catFilter}  ✕`;

    if (view === 'tasks') renderTasks(); else renderCats();
}

/* ---------- Date strip ---------- */
$('days').addEventListener('click', e => {
    const b = e.target.closest('.day');
    if (!b) return;
    jumpTo(b.dataset.date);
    render();
});

$('prevDays').addEventListener('click', () => { winStart = addDays(winStart, -DAYS_SHOWN); renderDays(); });
$('nextDays').addEventListener('click', () => { winStart = addDays(winStart, DAYS_SHOWN); renderDays(); });

/* ---------- Tabs + categories ---------- */
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
    view = tab.dataset.view;
    if (view === 'cats') catFilter = null;
    render();
}));

$('catList').addEventListener('click', e => {
    const card = e.target.closest('.cat-card');
    if (!card) return;
    catFilter = card.dataset.cat;
    view = 'tasks';
    render();
});

$('catPill').addEventListener('click', () => { catFilter = null; render(); });

/* ---------- Modals ---------- */
const open = id => $(id).classList.add('open');
const close = id => $(id).classList.remove('open');

[...document.querySelectorAll('.overlay')].forEach(o => o.addEventListener('click', e => {
    if (e.target === o) o.classList.remove('open');
}));

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.overlay').forEach(o => o.classList.remove('open'));
});

/* ---------- Create / edit / delete ---------- */
$('fCat').innerHTML = Object.entries(CATS)
    .map(([name, icon]) => `<option value="${name}">${icon} ${name}</option>`)
    .join('');

function openTask(t) {
    editingId = t ? t.id : null;
    $('taskTitle').textContent = t ? 'Edit Task' : 'Create Task';
    $('fCat').value = t ? t.cat : (catFilter || 'Idea');
    $('fName').value = t ? t.name : '';
    $('fDesc').value = t ? t.desc : '';
    $('fDate').value = t ? t.date : selectedDate;
    $('fStart').value = t ? t.start : '';
    $('fEnd').value = t ? t.end : '';
    $('fRemind').checked = t ? t.remind : false;
    $('deleteTask').hidden = !t;
    $('saveTask').textContent = t ? 'Save Changes' : 'Create Task';
    $('taskError').textContent = '';
    open('taskModal');
    $('fName').focus();
}

$('addNow').addEventListener('click', () => openTask(null));
$('fab').addEventListener('click', () => openTask(null));
$('cancelTask').addEventListener('click', () => close('taskModal'));

$('taskForm').addEventListener('submit', e => {
    e.preventDefault();

    const data = {
        cat: $('fCat').value,
        name: $('fName').value.trim(),
        desc: $('fDesc').value.trim(),
        date: $('fDate').value,
        start: $('fStart').value,
        end: $('fEnd').value,
        remind: $('fRemind').checked
    };

    if (!data.name || !data.date) return;
    if (data.remind && !data.start) {
        $('taskError').textContent = 'Pick a start time to get a reminder.';
        return;
    }
    if (data.start && data.end && data.end <= data.start) {
        $('taskError').textContent = 'End time must be after the start time.';
        return;
    }

    if (data.remind && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }

    if (editingId) {
        const t = tasks.find(x => x.id === editingId);
        const changed = t.date !== data.date || t.start !== data.start || t.remind !== data.remind;
        Object.assign(t, data);
        if (changed) { t.notified = false; t.missed = false; }
    } else {
        tasks.push({ id: Date.now(), done: false, notified: false, missed: false, proof: null, ...data });
    }

    save();
    close('taskModal');
    catFilter = null;
    view = 'tasks';
    jumpTo(data.date);
    render();
});

$('deleteTask').addEventListener('click', () => {
    if (!confirm('Delete this task?')) return;
    tasks = tasks.filter(t => t.id !== editingId);
    save();
    close('taskModal');
    render();
});

/* ---------- Tick / proof ---------- */
$('taskList').addEventListener('click', e => {
    const li = e.target.closest('li.task');
    if (!li) return;
    const t = tasks.find(x => x.id === Number(li.dataset.id));
    if (!t) return;

    if (e.target.closest('.check')) toggleDone(t);
    else if (e.target.closest('.proof-btn')) openView(t);
    else openTask(t);
});

function toggleDone(t) {
    if (t.done) {
        if (confirm('Mark as not done? Your proof will be removed.')) {
            t.done = false;
            t.proof = null;
            save();
            render();
        }
    } else {
        openProof(t);
    }
}

function openProof(t) {
    pendingId = t.id;
    pendingImg = '';
    $('proofTitle').textContent = t.name;
    $('proofNote').value = '';
    $('proofPhoto').value = '';
    $('proofPreview').hidden = true;
    $('proofError').textContent = '';
    open('proofModal');
    $('proofNote').focus();
}

function closeProof() {
    close('proofModal');
    pendingId = null;
    pendingImg = '';
}

// Shrink photos so they fit in browser storage
function readImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, 700 / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.7));
            };
            img.onerror = reject;
            img.src = reader.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

$('proofPhoto').addEventListener('change', async () => {
    const file = $('proofPhoto').files[0];
    if (!file) return;
    try {
        pendingImg = await readImage(file);
        $('proofPreview').src = pendingImg;
        $('proofPreview').hidden = false;
        $('proofError').textContent = '';
    } catch (err) {
        $('proofError').textContent = "Couldn't read that photo. Try another one.";
    }
});

$('cancelProof').addEventListener('click', closeProof);

$('confirmProof').addEventListener('click', () => {
    const note = $('proofNote').value.trim();
    if (!note && !pendingImg) {
        $('proofError').textContent = 'Add a note or a photo as proof first.';
        return;
    }

    const t = tasks.find(x => x.id === pendingId);
    if (!t) return closeProof();

    t.done = true;
    t.proof = { note, img: pendingImg, at: new Date().toISOString() };

    if (!save()) {
        t.done = false;
        t.proof = null;
        return;
    }

    closeProof();
    render();
    showToast({ title: 'Task completed! 🎉', quote: pick(winQuotes), kind: 'win', auto: true });
});

function openView(t) {
    if (!t || !t.proof) return;
    $('viewTitle').textContent = t.name;
    $('viewNote').textContent = t.proof.note || '';
    const img = $('viewImg');
    img.hidden = !t.proof.img;
    if (t.proof.img) img.src = t.proof.img;
    $('viewTime').textContent = 'Completed ' + new Date(t.proof.at).toLocaleString('en-GB', {
        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
    open('viewModal');
}

$('closeView').addEventListener('click', () => close('viewModal'));

/* ---------- Toasts ---------- */
function showToast({ title, quote, kind, auto }) {
    const toast = el('div', 'toast ' + kind);

    const body = el('div');
    body.appendChild(el('strong', '', title));
    if (quote) body.appendChild(el('em', '', quote));

    const x = el('button', '', '✕');
    x.setAttribute('aria-label', 'Dismiss');
    x.onclick = () => toast.remove();

    toast.append(body, x);
    $('toasts').appendChild(toast);

    if (auto) setTimeout(() => toast.remove(), 8000);
}

/* ---------- Reminders + missed tasks ---------- */
function checkReminders() {
    const now = new Date();
    let changed = false;

    tasks.forEach(t => {
        if (t.done || !t.remind) return;
        const due = dueOf(t);
        if (!due) return;

        if (!t.notified && due <= now) {
            t.notified = true;
            changed = true;
            showToast({ title: '⏰ Reminder: ' + t.name, quote: t.desc, kind: 'remind' });

            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('Reminder', { body: t.name });
            }
        }

        if (!t.missed && now - due >= GRACE_MIN * 60000) {
            t.missed = true;
            changed = true;
            showToast({
                title: 'Not done yet: ' + t.name,
                quote: pick(missedQuotes),
                kind: 'missed',
                auto: true
            });
        }
    });

    if (changed) {
        save();
        render();
    }
}

setInterval(checkReminders, 15000);
setInterval(render, 60000); // keeps the "current task" highlight fresh

$('bell').addEventListener('click', async () => {
    if (!('Notification' in window)) {
        return showToast({ title: "This browser can't show notifications, but in-page reminders still work.", kind: 'remind', auto: true });
    }
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    showToast({
        title: p === 'granted' ? 'Reminders are on 🔔' : 'Notifications are blocked. In-page reminders still work.',
        kind: p === 'granted' ? 'win' : 'remind',
        auto: true
    });
});

/* ---------- Dark mode ---------- */
const modeSwitch = $('modeSwitch');
if (localStorage.getItem('todoDark') === '1') {
    document.body.classList.add('dark');
    modeSwitch.textContent = '☀️';
}

modeSwitch.addEventListener('click', () => {
    const dark = document.body.classList.toggle('dark');
    modeSwitch.textContent = dark ? '☀️' : '🌙';
    localStorage.setItem('todoDark', dark ? '1' : '0');
});

/* ---------- Start ---------- */
render();
checkReminders();