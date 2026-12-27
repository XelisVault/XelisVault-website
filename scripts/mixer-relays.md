# V6.2.1 relay pool

[Operator guide](https://github.com/XelisVault/xelis-vault/blob/main/releases/mixer-v6.2/RELAIS.md). The site requires at least 0.30 XEL and a wallet within 40 topological heights of the daemon. A retired provider is never selected.

Set MIXER_RELAYER_URLS to up to four comma-separated HTTPS origins operated
by trusted relay providers. The older MIXER_RELAYER_URL works for one relay.
Loopback HTTP is supported for local development. Configure only operators
who accept the risk of losing transaction fees in a race.

The proxy checks mainnet, contract and wallet synchronization. It sends a
signed proof to one healthy endpoint unless the user opts into sharing it
with all healthy operators. Operators see the public recipient and proof.
An acknowledgement only identifies a candidate transaction. The contract
decides the winning payout. The client polls the spent key independently.

Run node --test scripts/test-mixer-pool.mjs with Node 24.
