import type { ParamMatcher } from '@sveltejs/kit';

/**
 * An article or gallery-city folder name, as slugify makes it (SLUG_RE in
 * lib/server/content/rename.ts; a matcher also runs in the browser, so it cannot
 * import from lib/server). Routes that turn the slug into a path use this, so
 * `..` or an encoded slash never reaches a loader or a form action: anything
 * else is a 404 before any handler runs.
 */
export const match: ParamMatcher = (param) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(param);
