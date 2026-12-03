// Apple Shifu keeps no account's own data: what it reads and cleans is this Mac itself. It is the home account's alone, and the
// walk holds every door of it shut to any other.
import assert from 'node:assert/strict';

export default {
  app: 'apple-shifu',
  async seed(me, world) {
    const { default: fs } = await import('node:fs');
    fs.mkdirSync(world.homeData('apple-shifu'), { recursive: true });
    fs.writeFileSync(`${world.homeData('apple-shifu')}/latest.json`, JSON.stringify({ disk: `${me.mark} files` }));
  },
  async read(me) {
    const last = await me.tool('apple-shifu', 'LastScan');
    assert.equal(last.exit, 0, last.text);
    return { last: last.last.disk };
  },
};
