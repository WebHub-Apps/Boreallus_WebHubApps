// While a form is being saved, say so and stop a second tap from saving it twice.
// The forms still work without this file.

const form = document.querySelector('form');
const button = form.querySelector('button');
const words = button.textContent;

form.addEventListener('submit', () => {
  button.disabled = true;
  button.textContent = 'Saving…';
});

// Coming back with the Back button shows the old page, so wake the button up again
window.addEventListener('pageshow', () => {
  button.disabled = false;
  button.textContent = words;
});

// After a mistake, go straight to the first box that needs fixing
document.querySelector('[aria-invalid]')?.focus();
