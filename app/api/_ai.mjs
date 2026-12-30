// The AI adapter: the one place that decides who writes her answers.
// Today it is our own rules in _engine.mjs, with no AI and no cost.
// Milestone 6 puts Claude here. Nothing else has to change.

import { answerQuestion } from './_engine.mjs';

// Gives back { status, needs_message, answer }
export async function askAI(business, question) {
  return answerQuestion(business, question);
}
