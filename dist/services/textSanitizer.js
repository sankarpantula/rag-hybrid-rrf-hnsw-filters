/**
* You’re hitting a PostgreSQL rule: text columns cannot contain the NUL byte (0x00). Your $3 parameter (the chunk content) includes \u0000, so Postgres raises:

* invalid byte sequence for encoding "UTF8": 0x00
* where: unnamed portal parameter $3

* Why this happens

* Some inputs (old .doc, malformed PDFs, binary junk inside files, UTF‑16 with embedded NULs, etc.) can produce strings that contain NUL characters.
* Postgres rejects NUL in TEXT/VARCHAR. You must strip it before inserting.
*/
/**
 * Remove characters Postgres TEXT won't accept (NUL) and normalize line breaks.
 * Also trims and collapses excessive whitespace a bit.
 */
export function sanitizeForPg(input) {
    if (!input)
        return '';
    // remove NUL bytes
    let s = input.replace(/\u0000/g, '');
    // normalize to NFC, normalize newlines
    s = s.normalize('NFC').replace(/\r\n?/g, '\n');
    // optional: collapse super long runs of control chars (except \n, \t)
    s = s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]+/g, ' ');
    // trim extremes
    s = s.trim();
    return s;
}
``;
