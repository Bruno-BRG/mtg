// Node 24 treats a positional test path as a module, so resolve this directory
// through package.json "main" and register every test file from here. This keeps
// `node --test database/card-rules/generators/__tests__` working as a directory.

import './pool.test.mjs';
import './promote-duplicates.test.mjs';
import './verify-card.test.mjs';
