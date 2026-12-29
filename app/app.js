// What this app does when someone taps or types.

const welcome = document.querySelector('#welcome');
const home = document.querySelector('#home');
const answer = document.querySelector('#answer');

// Move from one screen to another with our signature universe transition.
// It starts where the person tapped.
function goTo(nextScreen, event) {
  const button = event.currentTarget.getBoundingClientRect();
  signature.play({
    x: button.left + button.width / 2,
    y: button.top + button.height / 2,
    color: [0.42, 0.5, 1], // red, green, blue, each from 0 to 1
    swap() {
      // This runs in the middle, while the universe covers the screen
      welcome.hidden = nextScreen !== welcome;
      home.hidden = nextScreen !== home;
      window.scrollTo(0, 0);
    },
  });
}

// Ask api/hello.mjs for a message and show it.
async function checkServer() {
  answer.textContent = 'Checking…';
  try {
    const response = await fetch('/api/hello');
    if (!response.ok) throw new Error('The server did not answer');
    const data = await response.json();
    answer.textContent = data.message;
  } catch {
    answer.textContent = 'No answer. The server part only runs on Vercel, so this is normal on your own computer.';
  }
}

document.querySelector('#start').addEventListener('click', event => goTo(home, event));
document.querySelector('#back').addEventListener('click', event => goTo(welcome, event));
document.querySelector('#check').addEventListener('click', checkServer);
