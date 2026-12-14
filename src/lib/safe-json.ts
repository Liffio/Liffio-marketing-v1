/**
 * JSON that is safe inside a `<script>` element (TECHSPEC 12, Decision 26).
 *
 * `JSON.stringify` leaves `<`, `>` and `&` as they are, so a template name like
 * `</script><script>...` would close the element early, and U+2028 / U+2029 end a line in older
 * JavaScript parsers. Each becomes its `\uXXXX` escape, which JSON reads back as the same character.
 * Use this for every JSON-LD block and anything else put into a script tag.
 */
const UNSAFE = /[<>&\u2028\u2029]/g;

export function serializeForScript(value: unknown): string {
  const json = JSON.stringify(value) ?? "null";
  return json.replace(UNSAFE, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}
