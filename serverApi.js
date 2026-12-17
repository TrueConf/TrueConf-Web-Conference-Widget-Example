'use strict';

// Запросы к TrueConf Server. Этот файл не обращается к DOM.
class TrueConfApi {
  constructor(server, apiKey) {
    const address = server.trim();
    const url = new URL(/^https?:\/\//i.test(address) ? address : `https://${address}`);
    const path = url.pathname.replace(/\/+$/, '');

    if (url.username || url.password || url.search || url.hash || (path && path !== '/api/v4.1')) {
      throw new Error('Укажите корневой адрес сервера, например https://server-trueconf.ru');
    }

    this.serverUrl = url.origin;
    this.baseUrl = `${this.serverUrl}/api/v4.1`;
    this.apiKey = apiKey.trim().replace(/^Bearer\s+/i, '');

    if (!this.apiKey) {
      throw new Error('Введите API-ключ.');
    }
  }

  async request(path, { method = 'GET', body, params = {} } = {}) {
    const url = new URL(this.baseUrl + path);
    url.search = new URLSearchParams(params).toString();

    const headers = { Authorization: `Bearer ${this.apiKey}` };

    if (body) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'manual',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(20000),
    });

    if (response.type === 'opaqueredirect') {
      throw new Error(
          'Сервер перенаправляет запрос API v4.1. Проверьте Location в Network → Headers.'
      );
    }

    const text = await response.text();
    let data = null;

    if (text.trim()) {
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`HTTP ${response.status}: сервер вернул ответ не в формате JSON.`);
      }
    }

    if (!response.ok || data?.error) {
      const error = data?.error;
      const items = [...(error?.errors || []), ...(error?.details || [])];
      const messages = [typeof error === 'string' ? error : error?.message];

      for (const item of items) {
        messages.push(
            [item.field, item.reason, item.message || item.description].filter(Boolean).join(': ')
        );
      }

      if (error?.trace_id) {
        messages.push(`trace_id: ${error.trace_id}`);
      }

      const message = messages.filter(Boolean).join('\n') || 'Сервер отклонил запрос.';
      throw new Error(
          `HTTP ${response.status}: ${message.split(this.apiKey).join('[API-ключ скрыт]')}`
      );
    }

    return data;
  }

  async createConference(owner) {
    const result = await this.request('/conferences', {
      method: 'POST',
      body: {
        topic: `Встреча на сайте · ${new Date().toLocaleString('ru-RU')}`,
        owner,
        mode: 'PxP',
        access: 'public',
        max_participants: 2,
        schedule: { type: 'none' },
        auto_invite: 1,
        invitations: [{ id: owner }],
      },
    });

    const conference = result?.conference || result;

    if (!conference?.id) {
      throw new Error(
          'API не вернул ID созданной конференции. Проверьте её наличие на сервере перед повторным нажатием.'
      );
    }

    return conference;
  }

  runConference(id) {
    return this.request(`/conferences/${encodeURIComponent(id)}/run`, { method: 'POST' });
  }

  async getIframe(id, guestName) {
    const result = await this.request('/software/clients', {
      params: { call_id: id, user: `$${guestName}`, case: 'join_conference_button' },
    });

    const client = result?.clients?.find((item) => item.platform === 'webrtc' && item.iframe);

    if (!client) {
      throw new Error(
          'API не вернул iframe TrueConf Web. Проверьте гостевой доступ и доступность WebRTC.'
      );
    }

    return client.iframe;
  }
}
