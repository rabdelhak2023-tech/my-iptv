let allChannels = [], credentials = {}, hls = null;

window.onload = () => {
    const saved = localStorage.getItem('iptv_creds');
    if (saved) {
        credentials = JSON.parse(saved);
        document.getElementById('host').value = credentials.host;
        document.getElementById('username').value = credentials.username;
        document.getElementById('password').value = credentials.password;
        login();
    }
};

async function login() {
    const host = document.getElementById('host').value.trim().replace(/\/$/, '');
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const btn = document.getElementById('login-btn');
    const err = document.getElementById('error-msg');

    if (!host || !username || !password) { showError('يرجى ملء جميع الحقول'); return; }
    btn.innerText = 'جاري الاتصال...'; btn.disabled = true; err.style.display = 'none';

    try {
        const [catRes, chanRes] = await Promise.all([
            fetch(`${host}/player_api.php?username=${username}&password=${password}&action=get_live_categories`),
            fetch(`${host}/player_api.php?username=${username}&password=${password}&action=get_live_streams`)
        ]);
        if (!catRes.ok || !chanRes.ok) throw new Error();
        const categories = await catRes.json();
        allChannels = await chanRes.json();
        if (!Array.isArray(allChannels)) throw new Error();

        credentials = { host, username, password };
        localStorage.setItem('iptv_creds', JSON.stringify(credentials));

        populateCategories(categories);
        renderChannels(allChannels);
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('app-screen').style.display = 'flex';
    } catch (e) {
        showError('تعذر الاتصال: تأكد من البيانات أو اسمح بمحتوى HTTP في إعدادات المتصفح.');
    } finally {
        btn.innerText = 'دخول وتحميل القنوات'; btn.disabled = false;
    }
}

function showError(msg) { const err = document.getElementById('error-msg'); err.innerText = msg; err.style.display = 'block'; }

function populateCategories(categories) {
    const select = document.getElementById('category-select');
    select.innerHTML = '<option value="all">جميع الباقات</option>';
    categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.category_id; opt.innerText = cat.category_name;
        select.appendChild(opt);
    });
}

function filterChannels() {
    const catId = document.getElementById('category-select').value;
    const query = document.getElementById('search-input').value.toLowerCase();
    const filtered = allChannels.filter(ch => (catId === 'all' || ch.category_id === catId) && ch.name.toLowerCase().includes(query));
    renderChannels(filtered);
}

function renderChannels(channels) {
    const list = document.getElementById('channels-list');
    document.getElementById('channel-count').innerText = `(${channels.length} قناة)`;
    list.innerHTML = '';
    channels.slice(0, 300).forEach(ch => {
        const div = document.createElement('div');
        div.className = 'channel-item';
        div.onclick = () => playChannel(ch, div);
        const img = document.createElement('img');
        img.className = 'channel-logo'; img.src = ch.stream_icon || '';
        img.onerror = () => { img.style.display = 'none'; };
        const name = document.createElement('span');
        name.className = 'channel-name'; name.innerText = ch.name;
        div.appendChild(img); div.appendChild(name);
        list.appendChild(div);
    });
}

function playChannel(channel, element) {
    document.querySelectorAll('.channel-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    document.getElementById('now-playing').innerText = channel.name;
    const streamUrl = `${credentials.host}/live/${credentials.username}/${credentials.password}/${channel.stream_id}.m3u8`;
    const video = document.getElementById('video');

    if (Hls.isSupported()) {
        if (hls) hls.destroy();
        hls = new Hls();
        hls.loadSource(streamUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => video.play());
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = streamUrl; video.play();
    }
}

function logout() { localStorage.removeItem('iptv_creds'); if (hls) hls.destroy(); location.reload(); }
