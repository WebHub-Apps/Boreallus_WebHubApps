# 0003 · Facts need approval, and visitors get one narrow door

**Date:** December 29, 2026

**Context:** Visitors aren't signed in, but she needs a business's facts to answer them. The owner decides which facts are public.

**Choice:** Each fact is approved or not. The database takes the approval away when the words change, so nobody can approve one sentence and publish another. Visitors' questions use one database function, `agent_knowledge`, which gives back only the business name and its approved facts.

**Alternatives:** Use the secret key on the server. It opens every table, so one mistake could expose everything. Or keep the approval after small edits, which is quicker but lets unread words go public.

**Consequences:** Anyone who knows a business's ID can read its approved facts, which are public anyway. Supabase's security check will warn about this function. That is expected. There is no limit on how often someone can ask yet.
