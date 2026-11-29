// Release gate (constitution): fails while any rule still has lastChecked = TODO(YOUTUBE_HELP_CHECK).
import { RULES } from '../src/lib/rules';

const pending = Object.values(RULES).filter((r) => r.lastChecked.includes('TODO(YOUTUBE_HELP_CHECK)')
  || (r.note ?? '').includes('TODO(YOUTUBE_HELP_CHECK)'));
if (pending.length > 0) {
  console.error('Release blocked: these rules still need a YouTube Help re-check (TODO(YOUTUBE_HELP_CHECK)):');
  for (const r of pending) console.error(`  - ${r.id}`);
  process.exit(1);
}
console.log('All rules have a lastChecked date.');
process.exit(0);
