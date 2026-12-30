# 0004 · Messages, the secret key, and taught questions

**Date:** December 29, 2026

**Context:** Visitors aren't signed in but must be able to leave a message. And after the owner teaches her, the same question must get that answer, even if the words differ, such as "swimming pool" and "No, we are a hair studio".

**Choice:** Visitors have no permission on the `messages` table. Our server checks the message and saves it with the secret key. Only `app/api/_messages.mjs` uses that key, and only to find the owner's email, save a message and record its delivery.

A fact can now carry the question it answers. The owner sees that question, can edit it, and approves it with the answer.

**Alternatives:** Let visitors write to the table directly, which would skip our checks. Or match the visitor's original message, which could make private words public.

**Consequences:** The secret key skips every privacy rule, so new code must not use it without a decision here. A reworded question matches only when its important words are the same.
