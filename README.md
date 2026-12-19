# Aurum · Quantum-safe

Code behind the Quantum-safe drawer on [useaurum.dev/quantum](https://useaurum.dev/quantum). Five tools on Robinhood Chain (chain 4663), all running in your browser. There is no server, and no secret key leaves the page.

## What is here

| File | Tool | What it does |
|---|---|---|
| `site/sealed-files.js` | Sealed files | Seals one file or many with ML-KEM-768 (FIPS 203) plus X25519, mixed with HKDF-SHA-256 into an AES-256-GCM key. Only the matching secret key opens them. |
| `site/messages.js` | Messages | Writes to any 0x address that has an Aurum key. Sealed end to end in the page with the same hybrid scheme; only the recipient opens it. Your messaging key comes from one wallet signature (no transaction). |
| `site/messages.js` | Lookup | Checks whether an address has published an Aurum key before you write to it. |
| `site/guardians.js` | Guardians | Splits a secret between people you trust with Shamir secret sharing over GF(256). Any k of n shares bring it back; fewer reveal nothing. |
| `site/agent-key.js` | Agent key | A separate small wallet for your agent, made in the tab from one wallet signature. Its limit is what you put on it; sweep it back any time. |

## Why hybrid

Each seal uses two key exchanges at once: ML-KEM-768, a quantum-resistant standard, and X25519, the classic one. The file stays safe as long as either one holds.

## Libraries

Loaded from jsDelivr at pinned versions:

- `@noble/post-quantum` 0.2.1 (ML-KEM-768)
- `@noble/curves` 1.6.0 (X25519)
- `viem` 2.21.54 (chain reads and wallet signing)

## Notes

- Times are shown in UTC.
- These files are the scripts as they run on the site, taken out of the single page. Contract addresses are listed in each file.
- Every on-chain write is prepared, simulated, then signed by you in your own wallet.
