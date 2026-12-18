# Pharmacy Batch Authenticity Registry

A Hardhat Solidity registry adapted to a pharmacy batch-authenticity domain.
Authorized issuers register medicine batches, and anyone can verify whether a
batch is active and unexpired.

## Domain model

- `addIssuer` / `removeIssuer` manage authorized issuers.
- `registerBatch` stores a batch ID, medicine name, manufacturer, expiry date,
  active status, and issuing address.
- `verifyBatch` returns `true` only when the batch is active and unexpired.
- `revokeBatch` lets the original issuer deactivate its batch.
- `getBatch` reads the full batch record.
- `isIssuer` checks issuer authorization.
- `batchCount` reports the number of registered batches.

The registry owner controls issuer authorization. An issuer cannot alter a
batch created by another issuer.

## Setup

```sh
npm install
npm run compile
npm test
npm run coverage
```

The test suite covers every contract function, event, and custom revert.
Coverage output is generated in `coverage/`; a text summary is saved in
`coverage-report.txt`.
