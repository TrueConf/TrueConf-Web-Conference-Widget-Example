'use strict';

function getEl(id) {
  return document.getElementById(id);
}

const form = getEl('connectionForm');
let frame = null;
let busy = false;

function showStatus(message, tone = '') {
  getEl('status').textContent = message;
  getEl('status').dataset.tone = tone;
}

function updateFrameControls() {
  getEl('disconnectButton').disabled = busy || !frame;
  getEl('fullscreenButton').disabled =
    busy || !frame || !document.documentElement.requestFullscreen;
}

function setBusy(value) {
  busy = value;

  for (const element of form.elements) {
    element.disabled = value;
  }

  getEl('createButton').textContent = value ? 'Создаём конференцию…' : 'Создать и подключиться';
  updateFrameControls();
}

function disconnect() {
  frame?.remove();
  frame = null;

  getEl('emptyState').hidden = false;
  getEl('meetingTitle').textContent = 'Окно конференции';
  getEl('frameBadge').textContent = 'Не встроена';
  getEl('frameBadge').classList.remove('active');
  getEl('embedCode').textContent = '';
  getEl('codeCard').hidden = true;

  updateFrameControls();
}

function createIframe(html, title, serverUrl) {
  // Из ответа API берём только src, не вставляем произвольный HTML в страницу.
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const src = parsed.querySelector('iframe')?.getAttribute('src');

  if (!src) {
    throw new Error('В iframe из API отсутствует src.');
  }

  const url = new URL(src, serverUrl);

  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('API вернул недопустимый адрес iframe.');
  }

  if (location.protocol === 'https:' && url.protocol === 'http:') {
    throw new Error('Для встраивания в HTTPS-страницу нужен HTTPS-адрес конференции.');
  }

  // Пропускаем экран оборудования, сохраняя остальные параметры подключения.
  const params = new URLSearchParams(url.hash.slice(1));
  const forbidden = new Set(
    params
      .getAll('forbid')
      .flatMap((value) => value.split(','))
      .filter(Boolean)
  );
  forbidden.add('devicesTest');
  params.set('forbid', [...forbidden].join(','));
  url.hash = params.toString();

  const iframe = document.createElement('iframe');
  iframe.src = url.href;
  iframe.title = title;
  iframe.allow = 'microphone; camera; autoplay; display-capture; fullscreen';
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'no-referrer';

  return iframe;
}

form.addEventListener('input', () => {
  disconnect();
  getEl('conferenceInfo').textContent = 'Конференция ещё не создана.';
  showStatus('Заполните поля и нажмите «Создать и подключиться».');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (busy) {
    return;
  }

  let conference = null;
  setBusy(true);
  disconnect();
  getEl('conferenceInfo').textContent = 'Конференция ещё не создана.';

  try {
    const api = new TrueConfApi(getEl('server').value, getEl('apiKey').value);
    const owner = getEl('owner').value.trim();
    const guestName = getEl('guestName').value.trim();

    if (!owner || !guestName) {
      throw new Error('Укажите имя пользователя, которому звоним, и своё имя в конференции.');
    }

    showStatus('Создаём новую гостевую конференцию…');
    conference = await api.createConference(owner);
    getEl('conferenceInfo').textContent = `ID: ${conference.id} · Создана`;

    if (conference.state !== 'running') {
      showStatus('Запускаем конференцию…');
      await api.runConference(conference.id);
    }

    getEl('conferenceInfo').textContent = `ID: ${conference.id} · Запущена`;
    showStatus('Получаем iframe для гостевого подключения…');
    const html = await api.getIframe(conference.id, guestName);
    frame = createIframe(html, conference.topic || 'Встреча на сайте', api.serverUrl);

    getEl('stage').append(frame);
    getEl('emptyState').hidden = true;
    getEl('meetingTitle').textContent = conference.topic || 'Встреча на сайте';
    getEl('frameBadge').textContent = 'iframe встроен';
    getEl('frameBadge').classList.add('active');
    getEl('embedCode').textContent = frame.outerHTML;
    getEl('codeCard').hidden = false;

    showStatus(
      `Конференция ${conference.id} создана и запущена. Выполняется подключение гостя.`,
      'success'
    );
  } catch (error) {
    let message = error.message;

    if (error.name === 'TimeoutError') {
      message =
        'Сервер не ответил за 20 секунд. Проверьте конференции на сервере перед повторным нажатием.';
    } else if (error instanceof TypeError) {
      message =
        'Не удалось выполнить запрос. Проверьте адрес сервера, сертификат HTTPS и настройки CORS.';
    }

    if (conference) {
      message = `Конференция ${conference.id} уже создана. ${message}\nПовторное нажатие создаст другую конференцию.`;
    }

    showStatus(message, 'error');
  } finally {
    setBusy(false);
  }
});

getEl('disconnectButton').addEventListener('click', () => {
  disconnect();
  showStatus('iframe отключён. Конференция остаётся на сервере.');
});

getEl('fullscreenButton').addEventListener('click', async () => {
  try {
    await getEl('conferencePanel').requestFullscreen();
  } catch {
    showStatus('Браузер не разрешил полноэкранный режим.', 'error');
  }
});

getEl('copyButton').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(getEl('embedCode').textContent);
    showStatus('Код iframe скопирован.', 'success');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(getEl('embedCode'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    showStatus('Код выделен. Нажмите Ctrl+C (на macOS — Cmd+C).');
  }
});
