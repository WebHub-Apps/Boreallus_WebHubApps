// While a form is being saved, say so and stop a second tap from saving it twice.
// The forms still work without this file. The "Try her" box has its own script.

document.querySelectorAll('form[method="post"]').forEach(form => {
  const button = form.querySelector('button');
  const words = button.textContent;

  form.addEventListener('submit', () => {
    button.disabled = true;
    button.textContent = form.dataset.wait ?? 'Saving…';
  });

  // Coming back with the Back button shows the old page, so wake the button up again
  window.addEventListener('pageshow', () => {
    button.disabled = false;
    button.textContent = words;
  });
});

// After a mistake, go straight to the first box that needs fixing
document.querySelector('[aria-invalid]')?.focus();

// Show times in the reader's own time zone
document.querySelectorAll('time').forEach(time => {
  time.textContent = new Date(time.dateTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
});
