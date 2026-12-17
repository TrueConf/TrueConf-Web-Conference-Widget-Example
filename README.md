<p align="center">
  <a href="https://trueconf.com" target="_blank" rel="noopener noreferrer">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TrueConf/.github/refs/heads/main/logos/logo-dark.svg">
      <img width="150" alt="TrueConf" src="https://raw.githubusercontent.com/TrueConf/.github/refs/heads/main/logos/logo.svg">
    </picture>
  </a>
</p>

<h1 align="center">TrueConf Web Conference Widget Example</h1>

<p align="center">A plain JavaScript example of creating a guest conference with the <a href="https://trueconf.ru/docs/server-api/ru.html#v41/tag/conference">TrueConf Server REST API v4.1</a> and embedding TrueConf Web into your website using an iframe.</p>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&amp;logoColor=black" alt="Vanilla JavaScript">
  <img src="https://img.shields.io/badge/TrueConf%20Server%20API-v4.1-2563EB" alt="TrueConf Server API v4.1">
  <img src="https://img.shields.io/badge/build-not%20required-brightgreen" alt="No build required">
</p>

<p align="center">
  <a href="./README.md">English</a> /
  <a href="./README-ru.md">Русский</a>
</p>

> [!TIP]
> No frameworks, package installation, or application backend are required. Keep the four application files in the same directory and serve them as a static website.

---

## ✨ Key Features

- Create a new public conference for two participants on every button click.
- Add the selected TrueConf user as the owner and an invited participant.
- Start the conference and invite the owner automatically.
- Connect the website visitor as a guest with the name entered in the form.
- Obtain an iframe through the API and skip the equipment preview using `forbid=devicesTest`.
- Copy the iframe HTML, open the conference panel in full screen, or disconnect the iframe.
- Display API errors, including the conference ID if a later step fails after creation.

## ⚙️ Requirements

- TrueConf Server with **REST API v4.1** and guest connections available under its license and settings.
- HTTPS access to the server with a certificate trusted by the browser.
- An API access token with permission to create and start conferences. The server secret key can also be used for testing.
- An existing TrueConf Server user who will receive the call and own the conference.
- A current browser with camera and microphone access enabled.

## 🚀 Quick Start

1. Copy `index.html`, `style.css`, `serverApi.js`, and `app.js` to a directory served over HTTPS. Keep all four files together.
2. Prefer hosting the page on the **same origin** as TrueConf Server: the protocol, hostname, and port must match. For example:
   - Widget page: `https://video.example.com/widget/index.html`
   - Server address in the form: `https://video.example.com`
3. Open the page and fill in the form:

   | Field | Value |
   | --- | --- |
   | Server address | The server root address, such as `https://video.example.com`. The `/api/v4.1` suffix is added automatically; entering it explicitly is also supported. |
   | API key | A server secret key or OAuth `access_token`. |
   | Who to call | The existing user's TrueConf identifier, such as `user`. This account becomes the conference owner and receives the invitation. |
   | Your conference name | The visitor's display name for the guest connection. |

4. Click **Create and connect** (`Создать и подключиться` in the current Russian interface).
5. Grant browser access to the camera and microphone if requested.

> [!IMPORTANT]
> Hosting the page at `http://localhost` and calling `https://localhost` still requires CORS: these are different origins. For hosting on another origin, the server must allow that origin, the `GET`, `POST`, and `OPTIONS` methods, and the `Authorization` and `Content-Type` headers. The preflight request must succeed without a redirect.

## 🔄 How It Works

All requests use `/api/v4.1`. The token is sent in the `Authorization: Bearer <token>` header and is not stored in browser storage by the application.

| Step | Request | Purpose |
| --- | --- | --- |
| 1 | `POST /api/v4.1/conferences` | Create a public virtual room with `mode: "PxP"`, `access: "public"`, `schedule.type: "none"`, `auto_invite: 1`, and the owner in `invitations`. The server generates the conference ID. |
| 2 | `POST /api/v4.1/conferences/{id}/run` | Start the conference if it is not already running. |
| 3 | `GET /api/v4.1/software/clients` | Request connection data with `call_id`, `user: "$<guest name>"`, and `case: "join_conference_button"`. |

The page takes the `src` from the returned WebRTC iframe, preserves the connection parameters, adds `forbid=devicesTest` to the URL fragment, and creates its own iframe with camera, microphone, and screen sharing permissions. The browser's camera and microphone permission prompts still apply.

> [!NOTE]
> Every click creates a separate conference. Disconnecting the iframe, editing the form, or closing the page **does not stop or delete** that conference on the server. If creation succeeds but a later step fails, the page displays the created conference ID. Check it before creating another room.

## 📁 Project Structure

| File | Responsibility |
| --- | --- |
| [index.html](./index.html) | Form, conference panel, and documentation links. |
| [style.css](./style.css) | Page styles and responsive layout. |
| [serverApi.js](./serverApi.js) | `TrueConfApi`: API requests, conference creation and launch, iframe retrieval, and server errors. No DOM access. |
| [app.js](./app.js) | Form handling, status messages, safe iframe creation, and interface controls. |

The scripts are loaded with `defer`: `serverApi.js` runs first, followed by `app.js`, after the HTML has been parsed.

## 🛠️ Troubleshooting

| Issue | What to check |
| --- | --- |
| Certificate or network error | The server address, HTTPS availability, and browser trust in the certificate. |
| CORS error | The page origin and the server's preflight handling. Prefer serving the page from the same HTTPS origin as the API. |
| `401` or `403` | The token, its expiration, and its API permissions. |
| `400` | The server error details and the selected user's identifier. The example uses v4.1 payloads, not v3 payloads. |
| `301` or `410` | The API version supported by the installed server and the redirect's `Location` header. The example does not automatically switch API versions or follow redirects. |
| Empty iframe in the API response | Guest access, WebRTC availability, and conference settings. |
| Blank embedded window | Browser console errors, certificate trust, `Content-Security-Policy`, and `X-Frame-Options`. |
| No camera or microphone | Browser and OS permissions and device availability. Skipping the preview does not grant device access. |

## 📚 Documentation

1. [TrueConf Server API v4.1 — conferences](https://trueconf.ru/docs/server-api/ru.html#v41/tag/conference)
2. [Getting started with TrueConf API](https://trueconf.ru/blog/baza-znaniy/kak-nachat-rabotu-s-trueconf-api) — OAuth setup and general workflow; the article's requests use v3.8.
3. [Embedding video calls into a website](https://trueconf.ru/blog/baza-znaniy/kak-ispolzovat-trueconf-api-dlya-videozvonkov-s-sajta) — the original integration scenario; the article's requests use the older v3.1 API.
