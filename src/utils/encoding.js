// CSV files saved by Excel on Traditional Chinese Windows are often Big5, not
// UTF-8. Reading them as UTF-8 silently turns every character into U+FFFD, so
// decode strictly first and only then fall back.

function countUnreadable(text) {
  let n = 0;
  for (let i = text.indexOf("\uFFFD"); i !== -1; i = text.indexOf("\uFFFD", i + 1)) n++;
  return n;
}

// bytes: ArrayBuffer or typed array → { text, encoding, garbled }
// `garbled` means some characters could not be read in either encoding, so the
// UI should warn instead of showing broken text as if it were fine.
export function decodeCsvBytes(bytes) {
  try {
    return {
      text: new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      encoding: "UTF-8",
      garbled: false,
    };
  } catch {
    // not valid UTF-8: keep whichever encoding leaves fewer unreadable characters
  }
  const big5 = new TextDecoder("big5").decode(bytes);
  const big5Bad = countUnreadable(big5);
  if (big5Bad === 0) return { text: big5, encoding: "Big5", garbled: false };
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  return countUnreadable(utf8) <= big5Bad
    ? { text: utf8, encoding: "UTF-8", garbled: true }
    : { text: big5, encoding: "Big5", garbled: true };
}
