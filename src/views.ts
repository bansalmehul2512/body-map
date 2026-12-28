const escape = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface Viewer {
  /** Scrambled account number, so the copy kept in the browser is never shown to someone else. */
  who: string;
  username?: string;
  /** Present when signed in, for the Disconnect button. */
  csrf?: string;
}

// Only this site's own files can run or be loaded, and nothing can be sent anywhere else.
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

export function respond(html: string, status = 200): Response {
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': POLICY } });
}

const shell = (title: string, body: string, head = '', attributes = '') => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title><link rel="stylesheet" href="/map.css"><link rel="icon" href="data:,">${head}</head>
<body${attributes}>${body}</body></html>`;

const text = (title: string, body: string, head = '') => shell(title, `<main class="text">${body}</main>`, head);

export function page({ api, viewer }: { api: string; viewer?: Viewer }): Response {
  const account = viewer?.csrf
    ? `<form method="post" action="/disconnect" class="account small muted"><input type="hidden" name="csrf" value="${escape(viewer.csrf)}"><span>Signed in as ${escape(viewer.username)}</span> <a href="/privacy">Privacy</a> <button class="link">Disconnect and delete my data</button></form>`
    : viewer ? '' : '<p class="account small"><span class="muted">Example with made-up training.</span> <a class="button" href="/login">Connect Hevy to see yours</a></p>';
  return respond(shell('Body Map', `<main>
<header><div><h1>Body Map</h1><p class="muted" id="sub">Loading</p></div>${account}</header>
<div class="controls" id="controls" hidden>
<div class="seg" id="periods" role="group" aria-label="Period"></div>
<div class="time"><button id="play">Play history</button><input type="range" id="month" min="0" step="1" aria-label="Month"><output id="monthName" class="small"></output></div>
</div>
<div class="grid">
<section class="card stage" aria-label="3D body">
<div class="head"><p class="small muted">Drag to turn, tap a muscle</p><div class="seg" id="views" role="group" aria-label="View"><button data-a="0">Front</button><button data-a="3.14159">Back</button></div></div>
<canvas id="body" tabindex="0" role="img" aria-label="3D figure coloured by weekly sets per muscle. Arrow keys turn it. The same numbers are in the list."></canvas>
<div class="pair small" id="pair" hidden></div>
<div class="key"><p class="small" id="keyName">Sets per week</p><div class="ramp" id="ramp"></div><div class="ends" id="ends"></div></div>
<div class="tools small" id="tools" hidden><div class="seg" id="metrics" role="group" aria-label="Colour by"></div>
<label>Compare with <select id="compare"><option value="off">nothing</option><option value="before">the period before</option><option value="year">a year earlier</option></select></label>
<button class="plain" id="save">Save a picture</button></div>
</section>
<div class="side">
<section class="card" id="status" role="status"><p id="message">Loading your workouts from Hevy</p><progress id="progress" aria-label="Workouts loaded"></progress></section>
<section class="card stats" id="stats" aria-label="Totals" hidden></section>
<section class="card detail" id="detail" aria-live="polite" hidden></section>
<section class="card" id="all" hidden><div class="row"><h2>All muscles</h2><span class="small muted" id="listName">sets per week</span></div><ul class="list" id="list"></ul></section>
</div></div>
<footer class="small muted"><p id="notes"></p>${viewer ? '<p><button class="link" id="reload" hidden>Reload everything from Hevy</button></p>' : ''}<p>Independent project, not made or endorsed by Hevy.</p></footer>
</main><div id="tip"></div>`, '<script type="module" src="/map.js"></script>', ` data-api="${escape(api)}"${viewer ? ` data-who="${escape(viewer.who)}"` : ''}`));
}

export const notice = (title: string, message: string, extra = '') =>
  text(title, `<h1>${escape(title)}</h1><p>${escape(message)}</p>${extra}<p><a href="/">Home</a></p>`);

export const landing = (canConnect = true) => text('Body Map', `<h1>Body Map</h1>
<p>See your training on a 3D body. Every muscle is coloured by how many sets a week you give it, from your own Hevy history, so the ones you skip are easy to spot.</p>
<p>${canConnect ? '<a class="button" href="/login">Connect Hevy</a> <a class="button plain" href="/example">See an example</a>' : '<a class="button" href="/example">See an example</a>'}</p>
${canConnect ? '' : '<p>Connecting your own Hevy account opens soon.</p>'}
<p class="muted small">Reads your workouts and exercises. It cannot change anything in Hevy. You need to be 16 or older. <a href="/privacy">Privacy</a></p>
<p class="muted small">Independent project, not made or endorsed by Hevy.</p>`, '<script src="/tidy.js"></script>');

export const privacy = ({ contact, hosting, days }: { contact?: string; hosting?: string; days: number }) =>
  text('Privacy', `<p><a href="/">Home</a></p><h1>Privacy</h1>
<ul>
<li><strong>Read from Hevy:</strong> your username, your workouts and the exercises in them. Body Map has no code that changes anything in Hevy.</li>
<li><strong>Shown to your browser:</strong> only the date of each workout, its exercises and how many sets you did. Weights, notes and workout names are dropped on the server.</li>
<li><strong>Kept in your browser:</strong> that reduced history, so the next visit is quick, any weekly targets you set, and your Hevy sign-in, encrypted in a cookie for up to ${days} days.</li>
<li><strong>Kept on the server:</strong> no database. Your sign-in is held in memory while you use Body Map. Your workouts pass through and are not saved.</li>
${hosting ? `<li><strong>Runs on:</strong> ${escape(hosting)}. Nobody else receives your data. Error logs never include your sign-in or workouts.</li>` : ''}
<li><strong>Saved pictures:</strong> made in your browser and given to you. They are not uploaded, and your username is not on them.</li>
<li><strong>Cookies:</strong> one to keep you signed in and one used during sign-in. No tracking or analytics.</li>
<li><strong>Not done:</strong> your data is not sold, shared, combined with other people's, or used to train or prompt any AI model.</li>
<li><strong>Deleting:</strong> press Disconnect to delete the sign-in, the history and your targets from that browser. Do it on each device you connected. Removing Body Map in your Hevy settings ends its access everywhere at once.</li>
</ul>
${contact ? `<p>Questions or requests: ${escape(contact)}</p>` : ''}`);
