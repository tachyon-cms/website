---
title: 'Anyone who knew your email could lock you out'
description: "Five wrong passwords locked an account, so anyone who knew your email could keep you out. How we fixed it twice, and the timing leak that turned up after."
date: 2027-01-13T14:00:00Z
image: /media/blog/lockout-was-the-attack/card.png
imageAlt: 'Anyone who knew your email could lock you out. Five wrong passwords in 15 minutes: before, the account locked for everyone; now, it locks only for the address they came from.'
---

Five wrong passwords in 15 minutes, and the account locks for 15 minutes. It's the rule almost everyone writes first, and up to v0.2.0 it was ours. It does stop someone guessing at your password. It also does something nobody meant it to.

The server counted those wrong passwords per account. It never looked at who was typing them. So anyone who knew your email could send five bad guesses, wait a quarter of an hour, and send five more. That's 20 requests an hour, and for every one of those hours you couldn't sign in to your own site. Your email isn't a secret, either. It's on your commits, your contact page, the footer of every email you send.

A lock meant to keep attackers out had become the attack. Fixing it took two pull requests in three days, and review found the same hole a second time inside the fix. A third, four weeks later, closed a leak the first one's dummy hash had left open.

## First, the lock had to actually lock

A security review of sign-in in late November 2026 turned up something worse than the lockout's aim. It barely counted.

Each wrong password was recorded after the server had checked it. Checking a password with Argon2 is slow on purpose, so if you sent 20 guesses at the same moment, all 20 got checked before any of them reached the counter. The limit of five applied to people who waited their turn.

[#345](https://github.com/tachyon-cms/tachyoncms/pull/345) turned the order around. Every attempt is now counted first, in a single atomic `UPDATE … RETURNING`, and only an attempt that gets through is checked. Its test fires 20 wrong guesses at once and requires that no more than five were counted, and so checked. The reviewer then broke the fix on purpose, letting a locked account get a real check again, and three tests failed. That's how you know a test is guarding something.

Counting first had a trap of its own. If the attempt that hits the limit carries the right password, does the owner get locked out by their own fifth try? No. The right password clears the count and the lock together, which the review confirmed in the code.

The same pull request made a locked account and an unknown email answer exactly like a wrong password, with the same round trips to the database and the same dummy hash, so the lockout itself couldn't tell anyone which emails have accounts. And it put Argon2 behind a gate sized to the machine's cores. When no slot frees up within 2 seconds, the answer is `429` with `Retry-After: 1`, and a login turned away for being busy doesn't count as a wrong password.

What #345 didn't fix was the lockout itself. The pull request said so, and so did the review: without a limit per address, five wrong guesses every 15 minutes would still keep an account's owner out. Counting per address means deciding which address to believe, and that needed its own pull request.

## Counting by address

[#358](https://github.com/tachyon-cms/tachyoncms/pull/358) went up the next day. Wrong passwords are now counted per account and per address. Five from one address lock the account for that address only. You can still sign in from anywhere else.

Which address, though? Behind a reverse proxy or a CDN, every request arrives from the proxy, so the real client is in a header. And a header is just text the client can write. So the server believes a forwarding header only from addresses you list in `trusted_proxies`, and reads only the one header you name. The list is empty by default, which means the connecting address is the client and every forwarding header is ignored. An IPv6 client counts by its `/64`, not its single address.

Per address alone would leave a different gap: guessers spread across many addresses, each staying under five. So there are three limits within `lockout_window`, 15 minutes by default:

- 5 wrong passwords from one address lock the account for that address.
- 50, from any mix of addresses, lock the account for everyone.
- 100 from one address, across any accounts, get that address a `429` on every account. Unknown emails count toward it too, so it looks the same whichever emails were tried.

All three are counted before the password is checked, in one transaction, so a burst of parallel attempts can't slip past them either.

## The same bug, with ten addresses

Fifteen minutes after #358 went up, [@foothillsdigital](https://github.com/foothillsdigital) requested changes. Look at that second limit again. Once an address is locked, its attempts stop adding to the total, so one address can only ever contribute five. Fifty takes ten addresses. With IPv6, ten addresses aren't hard to come by. Five wrong passwords from each of ten, every 15 minutes, and the account is locked for everyone, the owner included.

The review called it #358's own title bug, just needing ten addresses instead of one. It was right.

The fix keeps that limit, because it's what stops a guess spread across many addresses, and lets the owner through it. When an account is locked for everyone, an address that already has a live session on that account is judged only on its own count. A session comes only from the right password, so a guesser can't make one. You sit at your usual desk, still signed in from yesterday, and sign in again while someone else's lock holds everyone else out. Your own typos still lock your address after five, and the `429` still applies to you like anyone else.

What it doesn't cover is an owner with no live session at the address they're on. Signed out everywhere, idle past `session_idle`, or on a network you've never signed in from, and that lock holds you too until it runs out. Fifty wrong passwords from ten addresses can still do that. It's a much smaller window than five from anywhere, but it isn't closed.

The test is the attack itself. Ten `/64` blocks lock the account. Then the owner signs in from an address with a live session, while a fresh address and one whose session has expired are both refused. A second test checks that an idle session and another account's session don't get through either.

There's a trade-off, and the review asked for it in writing: anyone sharing your IPv4 address behind the same router, or your IPv6 `/64`, also gets past the lock for everyone while you have a live session from there. They're still held to the five. The [sign-in docs](https://docs.tachyoncms.com/sign-in#wrong-passwords-and-lockout) spell out what counts as one address.

Both fixes shipped in [v0.3.0](/blog/v0-3-0) on December 1. Upgrading cleared any lockouts in place, and the migration that turned each session's address into a real address type nulled any value that wasn't one, rather than signing anybody out.

## A timing leak in old hashes

The third bug surfaced in December, and it came from a setting rather than an attack.

Each Argon2 hash carries the settings it was made with. When you sign in, the server checks your password at those settings. An unknown email, though, is checked against a dummy hash made with today's settings, so it takes as long as a real account would. That holds until someone changes `argon2_memory_kib`. After that, every account hashed before the change answers in a measurably different time from an unknown email. Different times tell an attacker which emails have accounts, the very thing the dummy hash exists to hide. And those accounts stayed at the old cost forever, because nothing ever hashed them again.

[#605](https://github.com/tachyon-cms/tachyoncms/pull/605) rehashes them. On a successful sign-in, after your session is made, a hash made with other settings than today's is redone at today's and stored, unless a password change got there first. It's best effort: if the hasher is busy or the database write fails, the old hash stays for next time, and you're signed in either way.

The rehash created a race of its own, which the pull request's second commit fixed before merge and the review then confirmed. Two sign-ins reading the same old hash at once, and the one that lost got a `401` with the right password. Sessions are now checked against when the password last changed, not against the hash itself, so a rehash doesn't count as a change and a real password change still does.

It doesn't close the leak completely, and the review said that plainly too. A wrong password can't trigger a rehash, because the server never had the right one. So an account nobody has signed in to since the change keeps its old cost, and its old timing, until its owner signs in or its password is reset. If you change `argon2_memory_kib`, that's the cost. Run the same Argon2 settings on every server, too. Two that differ will rehash each other's hashes on every sign-in. Nothing fails, but every sign-in pays for two hashes. The rehash shipped in [v0.7.0](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.7.0) on December 29.

<figure>
  <a href="/media/blog/lockout-was-the-attack/infographic.png"><picture><source type="image/avif" srcset="/media/blog/lockout-was-the-attack/infographic-680.avif 680w, /media/blog/lockout-was-the-attack/infographic-1000.avif 1000w, /media/blog/lockout-was-the-attack/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/lockout-was-the-attack/infographic-680.webp 680w, /media/blog/lockout-was-the-attack/infographic-1000.webp 1000w, /media/blog/lockout-was-the-attack/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/lockout-was-the-attack/infographic.png" alt="A lockout that anyone can trigger is an attack. Before v0.3.0, five wrong passwords in 15 minutes locked the account for everyone, wherever they came from, so anyone who knew your email could keep you out with 20 requests an hour, and parallel guesses were all checked before any was counted. Now attempts are counted before the password is checked, in one transaction, and three limits apply within 15 minutes: 5 wrong passwords from one address lock the account for that address; 50 from any mix of addresses lock it for everyone except addresses with a live session on it, so an owner with no session there can still be held out; 100 from one address across any accounts get a 429. In v0.7.0, a hash made at old Argon2 settings is redone at today's on its owner's next sign-in." width="1600" height="1474" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Who can trigger the lock, before and after.</figcaption>
</figure>

## Ask who can pull the lever

Two of these three bugs were a defense working as written. The lockout locked. The dummy hash matched the settings it was made with. What went wrong was a question nobody had asked yet: who else can make this happen?

A lockout is a lever, and it's worth asking who's allowed to pull it. If the answer is "anyone who knows your email", you've built the attack yourself. What fixed it was tying the lever to something an attacker can't fake: the address they're at, and a session only the right password can make. The lever stayed, and so did a smaller version of the risk, for anyone not signed in where they stand.

The two lockout fixes each came with a test that fails without it, and a reviewer who broke the fix on purpose and watched that test go red. The ten-address version was caught the other way, by reading what the new counter let through, fifteen minutes after the pull request went up and before any of it shipped.
