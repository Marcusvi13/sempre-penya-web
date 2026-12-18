const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

function revision(html, asset) {
  const values = Array.from(html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g), m => m[1])
    .filter(url => url.split(/[?#]/)[0] === asset);
  assert.equal(values.length, 1, asset + ': expected one reference');
  const match = /\?v=([1-9]\d*)$/.exec(values[0]);
  assert.ok(match, asset + ': missing numeric cache revision');
  return BigInt(match[1]);
}

module.exports = function checkRevision(html, asset) {
  const current = revision(html, asset);
  const base = process.env.WEB_BASE_SHA;
  if (!base || /^0+$/.test(base)) return; // Local run or first push of a branch.
  assert.match(base, /^[a-f0-9]{40}$/);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  const previous = revision(git('show', base + ':index.html'), asset);
  const changed = git('diff', '--name-only', base, 'HEAD', '--', asset).trim();
  assert.ok(changed ? current > previous : current >= previous,
    asset + ': revision ' + previous + ' -> ' + current + (changed ? ' must increase after content changes' : ' must not decrease'));
};
