// The "Try her" box: sends a question to /api/agent and shows exactly what comes back.

const tester = document.querySelector('#tester');
const question = tester.querySelector('#question');
const askButton = tester.querySelector('button[type="submit"]');
const answer = document.querySelector('#answer');
const details = document.querySelector('#answer-details');
let latestRequest = 0;

async function ask() {
  const request = ++latestRequest;
  askButton.disabled = true;
  answer.textContent = 'Thinking…';
  details.textContent = '';
  try {
    const response = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_id: tester.dataset.business, question: question.value }),
    });
    const data = await response.json();
    if (request !== latestRequest) return;
    answer.textContent = data.answer ?? data.fields?.question ?? data.error;
    details.textContent = data.answer ? `Status: ${data.status} · Needs a message: ${data.needs_message ? 'yes' : 'no'}` : `Error ${response.status}`;
  } catch {
    if (request !== latestRequest) return;
    answer.textContent = 'We couldn’t reach her. Check your connection and try again.';
  }
  askButton.disabled = false;
}

tester.addEventListener('submit', event => {
  event.preventDefault();
  ask();
});

// The sample buttons fill in a question and send it
tester.querySelectorAll('[data-sample]').forEach(button => button.addEventListener('click', () => {
  question.value = button.dataset.sample;
  ask();
}));
