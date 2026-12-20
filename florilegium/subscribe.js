(() => {
  const open = document.querySelector('#notify-open');
  const form = document.querySelector('#subscribe-form');
  const email = document.querySelector('#subscribe-email');
  const status = form.querySelector('.subscribe-status');
  const submit = form.querySelector('button[type=submit]');
  const validEmail = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
  open.addEventListener('click', () => {
    form.hidden = false;
    open.hidden = true;
    open.setAttribute('aria-expanded', 'true');
    email.focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const value = email.value.trim().toLowerCase();
    email.value = value;
    if (value.length > 254 || !validEmail.test(value) || value.split('@')[0].length > 64 || value.includes('..')) {
      status.textContent = 'Please enter a valid email address.';
      email.focus();
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Adding you…';
    status.textContent = '';
    try {
      const response = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: value, website: form.elements.website.value }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Something went wrong. Please try again.');
      status.textContent = result.message;
      email.value = '';
    } catch (error) {
      status.textContent = error instanceof TypeError ? 'Unable to connect. Please check your connection and try again.' : error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = 'Notify me at launch';
    }
  });
})();
