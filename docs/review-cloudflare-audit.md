# Cloudflare security audit, 30 December 2026

[All documentation](README.md)

The code was audited with Cloudflare's open-source security-audit skill
([github.com/cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill)), guided by the
[threat model](threat-model.md). 51 read-only reviewer agents read the code; none ran it, changed it, or touched the
live shop. Every finding was checked a second time by a separate agent. The full report, with the exact lines, is
kept on the owner's computer, outside this public repository.

**Result: no critical or high finding. 1 medium, 13 low.** Most of the low ones need something else to go wrong
first: a stolen password, a poisoned package, a setting that is not known yet, or two requests at the same instant.

## What ran

| Step | What it looks for | Result |
| --- | --- | --- |
| Review of 13 parts of the code | Defects inside each part | 8 candidates; the second check confirmed 4 |
| Cross-part check, 57 open questions and 30 stated rules | Defects that need two parts to see | 1 new finding, 52 questions cleared, 2 left for the owner |
| Stored states (sessions, tokens, stock holds, 15 kinds) | Something ended or replaced that still works | 10 new findings; the medium one is here |
| Every entry point compared with its neighbours | A route that lacks a check its peers have | 2 new findings |
| Past security fixes | The same mistake left somewhere else | 1 new finding |
| Known flaws in the 1,234 packages | Advisories the code actually reaches | 11 advisories: the 10 in packages the shop uses were checked, none is reached; 1 is in a development tool only |
| The sign-in token library (`jose`) | Unsafe parsing of cookies | Nothing found |
| Weaknesses joined together | Two small issues that make one attack | One idea, refuted |

## Findings

| # | Severity | What | Fix |
| --- | --- | --- | --- |
| 1 | Medium | Saving the profile at the same moment as a password reset can bring the old password back. It needs someone who already has the old password | Write the password only when a new one is given, and only if it is unchanged since it was checked. **Done 30 Dec** |
| 2 | Low, if a package is poisoned | The owner database login is visible to the package install step of the live-database job | Give the login only to the two steps that need it; install without package scripts |
| 3 | Low | Local backups are removed by count (14 kept), not by age, so deleted customers can stay longer than the privacy page promises | Also delete backups older than 14 days |
| 4 | Low | Backups downloaded from GitHub (`.dump`) are never deleted | Delete them after the same time, or ask the owner to |
| 5 | Low | 50 wrong passwords for one account block its sign-in for 15 minutes, also for the real owner | Let a correct password through, or slow down instead of blocking |
| 6 | Low | The username and the email of one account each get their own 50 tries | Count tries per account, not per typed name |
| 7 | Low, if the key leaked | Changing `AUTH_SECRET` takes effect only after a restart | Restart after changing it (now in the docs); later, let the server notice the change |
| 8 | Low, with an open Studio draft | Cancelling an order can put back more stock into an unpublished Studio draft than was taken from it | Record what was taken from the draft and give back exactly that |
| 9 | Low | The limit of 5 waiting orders per customer can be passed with many orders sent at the same instant | Count and create the order in one database transaction |
| 10 | Low | When a sign-in expires without signing out, recent order numbers and phones stay in that browser | Clear them when the server says the session has ended |
| 11 | Low, depending on a setting | The nightly backup's database connection does not check the server's certificate | Ask for `verify-full` in the backup job |
| 12 | Low | The backup download tool could pick a run from another branch; it would only stop with an error | Take only scheduled or manual runs on `main` |
| 13 | Low | Signing in at the same moment as a reset can also bring the old password back | Same fix as 1. **Done 30 Dec** |
| 14 | Low | The per-connection sign-in limit can be stretched by mixing in sign-ins to one's own account | The per-account limit still holds; tighten when 5 and 6 are fixed |

Two more are weaknesses that need another defect before they matter: making an account the admin trusts an email
that sign-up does not verify (`scripts/promote-admin.ts`, run only by the owner), and the password check on profile
and account deletion has no per-account limit.

Seven candidates were refuted or found not to be security issues. Two of them are still worth fixing as bugs: a
search for words like "constructor" breaks that one page, and the forgotten-password time is hidden after 7 days
but not deleted, while the privacy policy says it is kept no longer than that.

## Facts for the owner to check

These decide whether some findings hold. None can be read from the code.

1. **Render's proxy count.** `TRUST_PROXY_HOPS=3` was tested on 27 December and gave each visitor their own limit.
   Check it again if Render changes its network.
2. **The GitHub secret `DATABASE_URL`** should contain `channel_binding=require` (findings 2 and 11).
3. **GitHub Actions settings:** outside contributors' pull requests need approval before workflows run (finding 12).
4. **Sanity CORS:** only the shop's own addresses, as checked on 27 December.

## Not covered

The audit reads code. It does not test the live site, Render, Neon or Sanity settings, or the owner's computer.
Two runs of the same audit find different things; the skill suggests a second run for important code.
