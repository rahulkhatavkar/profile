const revealElements = document.querySelectorAll('.reveal');

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);

revealElements.forEach((el) => observer.observe(el));

const requestForm = document.querySelector('#access-request-form');
const requestStatus = document.querySelector('#request-status');

requestForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submitButton = requestForm.querySelector('button[type="submit"]');
  const formData = new FormData(requestForm);
  submitButton.disabled = true;
  requestStatus.textContent = 'Sending your request...';

  try {
    const response = await fetch('/api/access-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(formData))
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not send your request.');

    requestForm.reset();
    requestStatus.textContent = 'Request sent. I’ll review it and contact you if approved.';
  } catch (error) {
    requestStatus.textContent = error instanceof Error ? error.message : 'Could not send your request.';
  } finally {
    submitButton.disabled = false;
  }
});

const unlockForm = document.querySelector('#contact-unlock-form');
const unlockStatus = document.querySelector('#unlock-status');
const privateDetails = document.querySelector('#private-contact-details');

unlockForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submitButton = unlockForm.querySelector('button[type="submit"]');
  const code = new FormData(unlockForm).get('code');
  submitButton.disabled = true;
  unlockStatus.textContent = 'Checking access code...';
  privateDetails.hidden = true;

  try {
    const response = await fetch('/api/private-contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not verify access code.');

    const email = document.createElement('a');
    email.href = `mailto:${result.email}`;
    email.textContent = result.email;

    const phone = document.createElement('a');
    phone.href = `tel:${result.phone.replace(/[^\d+]/g, '')}`;
    phone.textContent = result.phone;

    privateDetails.replaceChildren();
    for (const [label, link] of [['Email', email], ['Phone', phone]]) {
      const item = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'contact-label';
      title.textContent = label;
      item.append(title, link);
      privateDetails.append(item);
    }

    privateDetails.hidden = false;
    unlockForm.reset();
    unlockStatus.textContent = 'Access approved.';
  } catch (error) {
    unlockStatus.textContent = error instanceof Error ? error.message : 'Could not verify access code.';
  } finally {
    submitButton.disabled = false;
  }
});
