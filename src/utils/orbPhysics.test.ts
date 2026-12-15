import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMoteSeeds,
  computeOrbTapImpulse,
  isTapGesture,
} from './orbPhysics';

test('isTapGesture distinguishes taps from drags cleanly', () => {
  assert.equal(isTapGesture(100, 100, 102, 103), true);
  assert.equal(isTapGesture(100, 100, 106, 100), true);
  assert.equal(isTapGesture(100, 100, 125, 100), false);
  assert.equal(isTapGesture(100, 100, 105, 105), false);
});

test('computeOrbTapImpulse clamps burst intensity safely', () => {
  assert.equal(computeOrbTapImpulse(0, 1.0), 1.0);
  assert.equal(computeOrbTapImpulse(0.9, 1.0, 1.45), 1.45);
});

test('buildMoteSeeds generates deterministic bounded coordinates inside glass sphere', () => {
  const a = buildMoteSeeds(48, 7919);
  const b = buildMoteSeeds(48, 7919);
  assert.equal(a.length, 48);
  assert.deepEqual(a, b);
  for (const mote of a) {
    assert.ok(mote.radius >= 0.42 && mote.radius <= 0.92);
    assert.ok(mote.scale > 0 && mote.scale < 0.05);
  }
});
