# 0007 · Reserve a monthly reply before asking Claude

A check followed by a separate increment would let two questions spend the last reply. Instead, each database writer locks the same organization for one short transaction. A private, single-use reservation holds one slot while Claude runs. No network call holds a database lock. A grounded reply increments the count once, in the UTC month when the question arrived. Unknown answers, disclosures and provider errors release the slot. After 60 seconds a lost reservation expires. The server withholds any answer it cannot settle.

The provisional default is 100 replies per organization. At midnight UTC on the first of each month, the count starts at zero and the last cap and pause setting carry over. Caps range from 0 to 1,000,000 and cannot drop below completed plus pending replies. To stop new answers at any count, select Message only. Pending work can still finish. Beta membership uses five unique seats. Nick chooses the businesses explicitly. Changing enrollment leaves the reply mode alone.

This extends decision 0004. Only the server’s message helper and four named usage operations need the secret key. The visitor route passes a business ID, then a reservation ID and outcome. Neither operation receives visitor text. The two admin operations list counts and change settings only after the server verifies the confirmed email against `ADMIN_EMAIL`. Organization roles never grant that access. My Boreallis reads with the signed-in token and row-level security.

Emergency guidance bypasses database and AI calls. An unavailable quota service keeps the model off. Only the built-in local example can use the in-memory counter. Owners can continue receiving messages through the existing delivery route.
