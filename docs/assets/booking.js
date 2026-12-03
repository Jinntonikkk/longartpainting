const bookingForm = document.querySelector('#booking-form');
const dateInput = bookingForm.elements.date;
const timeInput = bookingForm.elements.time;
const status = document.querySelector('#booking-status');
const submitButton = bookingForm.querySelector('button[type="submit"]');
const bookingNote = document.querySelector('#booking-note');
const submissionEndpoint = bookingForm.dataset.submissionEndpoint;
const canSendDirectly = /^https:\/\/formspree\.io\/f\/[a-z0-9]+$/i.test(submissionEndpoint);
const draftStatus = status.textContent;

const pacificClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});

function refreshDateLimit() {
  const now = Object.fromEntries(pacificClock.formatToParts(new Date()).map(({type, value}) => [type, value]));
  dateInput.min = `${now.year}-${now.month}-${now.day}`;
  timeInput.min = dateInput.value === dateInput.min ? `${now.hour}:${now.minute}` : '';
}

bookingForm.addEventListener('focusin', refreshDateLimit);
dateInput.addEventListener('change', refreshDateLimit);

bookingForm.addEventListener('submit', (event) => {
  event.preventDefault();
  refreshDateLimit();
  if (submitButton.disabled || !bookingForm.reportValidity()) return;

  const fields = new FormData(bookingForm);
  const name = fields.get('name').trim();
  const email = fields.get('email').trim();
  const project = fields.get('project').trim();
  const date = new Intl.DateTimeFormat('en-US', {dateStyle: 'full', timeZone: 'UTC'})
    .format(new Date(`${dateInput.value}T00:00:00Z`));
  const time = new Intl.DateTimeFormat('en-US', {timeStyle: 'short', timeZone: 'UTC'})
    .format(new Date(`2000-01-01T${timeInput.value}Z`));

  if (canSendDirectly) {
    void sendRequest(fields, date, time);
    return;
  }

  const body = [
    'Hi Long,',
    '',
    'I’d like to request a mural consultation.',
    '',
    `Preferred appointment: ${date} at ${time} (Pacific time)`,
    `Name: ${name}`,
    `Email: ${email}`,
    ...(project ? ['', 'Project details:', project] : [])
  ].join('\r\n');

  status.textContent = draftStatus;
  status.hidden = false;
  window.location.href = 'mailto:Long.painter.art@gmail.com?subject=Mural%20consultation%20request&body=' + encodeURIComponent(body);
});

async function sendRequest(fields, date, time) {
  submitButton.disabled = true;
  status.hidden = false;
  status.textContent = 'Sending your request…';
  fields.set('date', date);
  fields.set('time', time + ' (Pacific time)');

  try {
    const response = await fetch(submissionEndpoint, {
      method: 'POST',
      headers: {Accept: 'application/json'},
      body: fields,
      redirect: 'error'
    });
    const result = await response.json();
    if (!response.ok || result?.ok !== true) throw new Error('Request not accepted');

    bookingForm.reset();
    refreshDateLimit();
    status.textContent = 'Request submitted. Long will reply by email to confirm a time.';
  } catch {
    status.textContent = 'We couldn’t confirm that your request went through. Try again or contact Long directly above.';
  } finally {
    submitButton.disabled = false;
  }
}

if (canSendDirectly) {
  submitButton.textContent = 'Send booking request';
  bookingNote.textContent = 'Formspree forwards your request to Long so he can reply by email.';
}

refreshDateLimit();
bookingForm.hidden = false;
