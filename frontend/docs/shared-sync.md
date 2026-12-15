# Shared utility synchronization

`src/lib/shared/` contains the frontend's local copy of the backend's
`src/shared/` utilities. Keep token normalization, cryptographic formats,
constants, schemas, messages, and roster validation behaviorally aligned
between the two applications. The backend copy always wins.

## Refreshing the frontend copy

When an approved backend shared-source snapshot is available:

1. From the repository root, copy the backend source snapshot into this
   frontend workspace:

   ```powershell
   Copy-Item backend\src\shared frontend\docs\reference\backend-shared -Recurse -Force
   ```

2. Copy the approved test vectors from the backend:

   ```powershell
   Copy-Item backend\docs\test-vectors frontend\docs\test-vectors -Recurse -Force
   ```

3. Replace the corresponding files in `src/lib/shared/` with the copied
   backend snapshot. Make only import-path and TypeScript configuration
   adjustments needed for this frontend. Do not introduce frontend
   dependencies into shared utility code.
4. Run the shared vector tests and the full required checks.
5. If a vector fails, preserve the vector and report the difference in the
   implementation log. Do not edit the vector to make the code pass.

## Contract vectors

The JSON files in `docs/test-vectors/` are the cross-application contract.
Frontend unit tests read and execute every case from them. The current
contract vectors are `token-normalizer.json`, `hash-formats.json`, and
`roster-validation.json`. A phone-normalizer vector is relevant only while a
phone module exists; no phone module or phone vector remains after the v4
sync.

Vectors are the contract. Add a vector for every shared rule before relying on
that rule as parity evidence. If a rule is not represented by a vector, add a
focused unit test and report the uncovered rule in the implementation log.
Update vectors only through an explicitly coordinated contract change.

## Source limitation for F3

The backend shared-source snapshot is not available in this workspace. The
current frontend implementation can be checked against the copied vectors, but
exact source-level parity for names, signatures, constants, regular expressions,
messages, and unrepresented behavior remains unverified until the backend
snapshot is supplied.
