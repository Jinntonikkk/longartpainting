// Booking request form.
// Submits as a normal multipart POST to FormSubmit, which emails the request
// (with reference photos as attachments) to Long. Free plan limit: 10 MB of
// attachments per submission, so photos are resized in the browser first.

const form = document.querySelector('#booking-form');
const slotList = document.querySelector('#slot-list');
const addSlotButton = document.querySelector('#add-slot');
const photoInput = document.querySelector('#photo-input');
const photoList = document.querySelector('#photo-list');
const photoAttachments = document.querySelector('#photo-attachments');
const submitButton = form.querySelector('.booking-submit');
const status = document.querySelector('#booking-status');

const MAX_SLOTS = 5;
const MAX_PHOTOS = 5;
const MAX_EDGE = 1800;            // px, longest side after resizing
const MAX_TOTAL_BYTES = 9.5e6;    // stay under FormSubmit's 10 MB cap
const TIME_WINDOWS = [
  'Morning 9–12',
  'Midday 12–3',
  'Afternoon 3–6',
  'Evening 6–8',
  'Any time'
];

/* ---------- availability slots ---------- */

const pacificDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'
});

function dateLimits() {
  const today = pacificDate.format(new Date());
  const [y, m, d] = today.split('-');
  return {min: today, max: `${Number(y) + 1}-${m}-${d}`};
}

let slotCounter = 0;

function addSlot() {
  if (slotList.children.length >= MAX_SLOTS) return;
  slotCounter += 1;
  const id = slotCounter;
  const {min, max} = dateLimits();
  const item = document.createElement('li');
  item.className = 'slot';
  item.innerHTML = `
    <input type="date" id="slot-date-${id}" required min="${min}" max="${max}">
    <select id="slot-time-${id}" required>
      <option value="">Time</option>
      ${TIME_WINDOWS.map((w) => `<option>${w}</option>`).join('')}
    </select>
    <button type="button" class="slot-remove">×</button>`;
  slotList.append(item);
  item.querySelector('.slot-remove').addEventListener('click', () => {
    item.remove();
    refreshSlots();
    slotList.querySelector('input')?.focus();
  });
  refreshSlots();
  return item;
}

function refreshSlots() {
  const items = [...slotList.children];
  items.forEach((item, index) => {
    const n = index + 1;
    item.querySelector('input').setAttribute('aria-label', `Option ${n}: date`);
    item.querySelector('select').setAttribute('aria-label', `Option ${n}: time of day`);
    const remove = item.querySelector('.slot-remove');
    remove.setAttribute('aria-label', `Remove option ${n}`);
    remove.hidden = items.length === 1;
  });
  addSlotButton.hidden = items.length >= MAX_SLOTS;
}

const longDate = new Intl.DateTimeFormat('en-US', {dateStyle: 'full', timeZone: 'UTC'});

function availabilityText() {
  return [...slotList.children].map((item, index) => {
    const date = item.querySelector('input').value;
    const time = item.querySelector('select').value;
    return `${index + 1}. ${longDate.format(new Date(`${date}T00:00:00Z`))}: ${time} (Pacific time)`;
  }).join('\n');
}

addSlotButton.addEventListener('click', () => addSlot()?.querySelector('input').focus());

/* ---------- quick-choice chips ---------- */

function chipValues(group) {
  return [...group.querySelectorAll('input:checked')].map((input) => input.value).join(', ');
}

// Let a selected radio chip be tapped again to clear it.
form.querySelectorAll('.chip-group:not([data-multiple]) input').forEach((input) => {
  input.addEventListener('pointerdown', () => { input.dataset.wasChecked = String(input.checked); });
  input.addEventListener('click', () => {
    if (input.dataset.wasChecked === 'true') input.checked = false;
    delete input.dataset.wasChecked;
  });
});

/* ---------- reference photos ---------- */

const photos = [];   // {file: File, url: string}

function totalBytes() {
  return photos.reduce((sum, p) => sum + p.file.size, 0);
}

async function loadBitmap(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, {imageOrientation: 'from-image'}); } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function resizeImage(file) {
  const source = await loadBitmap(file);
  const w = source.width, h = source.height;
  const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';                 // flatten transparency for JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('Could not encode image');
  const base = (file.name || 'photo').replace(/\.[^.]+$/, '').slice(0, 60) || 'photo';
  return new File([blob], `${base}.jpg`, {type: 'image/jpeg'});
}

function showStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}

function renderPhotos() {
  photoList.replaceChildren(...photos.map((photo, index) => {
    const item = document.createElement('li');
    const img = document.createElement('img');
    img.src = photo.url;
    img.alt = `Reference photo ${index + 1}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove reference photo ${index + 1}`);
    remove.addEventListener('click', () => {
      URL.revokeObjectURL(photo.url);
      photos.splice(index, 1);
      renderPhotos();
      photoInput.focus();
    });
    item.append(img, remove);
    return item;
  }));
  const full = photos.length >= MAX_PHOTOS;
  photoInput.disabled = full;
  document.querySelector('.photo-add').classList.toggle('is-disabled', full);
}

photoInput.addEventListener('change', async () => {
  const picked = [...photoInput.files];
  photoInput.value = '';
  if (!picked.length) return;
  const room = MAX_PHOTOS - photos.length;
  const notes = [];
  if (picked.length > room) notes.push(`Only ${MAX_PHOTOS} photos can be attached, so the extra ones were skipped.`);
  submitButton.disabled = true;
  showStatus('Preparing photos…');
  for (const file of picked.slice(0, room)) {
    let ready;
    try {
      ready = await resizeImage(file);
    } catch {
      // Browser can't read this format (e.g. HEIC on some desktops): send the original if it fits.
      ready = file.type.startsWith('image/') ? file : null;
    }
    if (!ready) { notes.push(`“${file.name}” isn’t an image the form can attach.`); continue; }
    if (totalBytes() + ready.size > MAX_TOTAL_BYTES) {
      notes.push(`“${file.name}” is too large to attach. You can email it to Long instead.`);
      continue;
    }
    photos.push({file: ready, url: URL.createObjectURL(ready)});
  }
  renderPhotos();
  submitButton.disabled = false;
  showStatus(notes.join(' '));
});

function attachPhotos() {
  photoAttachments.replaceChildren();
  if (!photos.length) return;
  if (typeof DataTransfer === 'function') {
    photos.forEach((photo, index) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.name = `attachment${index + 1}`;
      const transfer = new DataTransfer();
      transfer.items.add(photo.file);
      input.files = transfer.files;
      photoAttachments.append(input);
    });
  }
}

/* ---------- submit ---------- */

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  if (!form.reportValidity()) return;

  form.querySelector('#availability-field').value = availabilityText();
  form.querySelectorAll('.chip-group').forEach((group) => {
    form.querySelector(`#${group.dataset.target}`).value = chipValues(group) || '—';
  });
  const name = form.elements.name.value.trim();
  form.elements._subject.value = `Mural consultation request from ${name}`;
  attachPhotos();

  submitButton.disabled = true;
  submitButton.textContent = 'Sending…';
  showStatus('');
  HTMLFormElement.prototype.submit.call(form);
});

// Coming back from the FormSubmit page with the browser's Back button.
window.addEventListener('pageshow', () => {
  submitButton.disabled = false;
  submitButton.textContent = 'Send request';
});

addSlot();
form.hidden = false;
