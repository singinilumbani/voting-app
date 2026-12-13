import { performance } from 'node:perf_hooks';

const iterationsList = [1_000, 5_000, 10_000, 25_000, 50_000, 100_000, 210_000, 600_000];
const sampleCount = 30;
const password = 'password-benchmark';
const salt = new Uint8Array(16);
crypto.getRandomValues(salt);

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function percentile95(values) {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

async function derive(iterations) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations
    },
    key,
    256
  );
}

console.log(JSON.stringify({
  nodeVersion: process.version,
  samplesPerIteration: sampleCount
}));

for (const iterations of iterationsList) {
  await derive(iterations);
  const samples = [];
  for (let index = 0; index < sampleCount; index += 1) {
    const start = performance.now();
    await derive(iterations);
    samples.push(performance.now() - start);
  }
  console.log(JSON.stringify({
    iterations,
    medianMs: Number(median(samples).toFixed(3)),
    p95Ms: Number(percentile95(samples).toFixed(3))
  }));
}
