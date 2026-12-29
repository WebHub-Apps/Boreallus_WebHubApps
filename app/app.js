// The status page: asks the server how it is doing and shows the answer.

const statusText = document.querySelector('#status');
const serviceList = document.querySelector('#services');
const checkButton = document.querySelector('#check');

// The names people see for each service in /api/health
const LABELS = {
  app: 'App settings',
  database: 'Database',
  ai: 'AI answers',
  email: 'Email',
  payments: 'Payments',
};

function showServices(ready) {
  const lines = Object.entries(ready).map(([service, isReady]) => {
    const line = document.createElement('li');
    const answer = document.createElement('strong');
    answer.textContent = isReady ? 'Ready' : 'Not set yet';
    line.append(LABELS[service] ?? service, answer);
    return line;
  });
  serviceList.replaceChildren(...lines);
}

async function checkHealth() {
  statusText.textContent = 'Checking…';
  try {
    const response = await fetch('/api/health');
    if (!response.ok) throw new Error('The server did not answer');
    const health = await response.json();
    showServices(health.ready);
    statusText.textContent = 'The server is running.';
  } catch {
    serviceList.replaceChildren();
    statusText.textContent = 'The server isn’t answering. On your own computer, start it with: npm run dev';
  }
}

checkButton.addEventListener('click', checkHealth);
checkHealth();
