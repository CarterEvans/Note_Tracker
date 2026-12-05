# Chord links from openly available music

`corpus-links.js` (in the app folder) holds chord-to-chord link statistics read from openly available music. Sight reading's
Pattern matrix uses them for "as players connect them" when you haven't played that chord change yourself yet.
Your own links always come first.

Only statistics are kept: degree, chord type and inversion on each side, how far the bass, top and lowest note move, and
common tones. No notes or scores are kept.

## Sources

- **Bach chorales** (public-domain music). The encodings come from the music21 corpus (`pip install music21`). Only the
  168 chorales in major keys whose key signature matches the key are used. Each chorale is read as a piano part, with
  soprano, alto and tenor in the right hand and bass in the left.
- **Not yet:** the Weimar Jazz Database (ODbL). Its site (jazzomat.hfm-weimar.de) couldn't be reached from the cloud
  machine on 2026-12-05.

## Rebuilding

    python3 extract_chorales.py              # writes chorales.json (notes per chorale)
    NODE_PATH=$(npm root -g) node read_links.js   # reads them with matrix-tag.js, writes rows.json

Then turn rows.json into corpus-links.js. Each row is
`[fromDeg, fromType, fromInv, toDeg, toType, toInv, bass, top, low, common, hand, count]`.
