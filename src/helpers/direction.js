// Right-to-left scripts: Arabic (also Persian and Urdu), Hebrew, Syriac, Thaana (Dhivehi), N'Ko, Adlam, Samaritan,
// Mandaic, Hanifi Rohingya, Yezidi, Mende Kikakui, Old Hungarian, and the historic RTL scripts.
const RTL_SCRIPT =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Hanifi_Rohingya}\p{Script=Yezidi}\p{Script=Mende_Kikakui}\p{Script=Old_Hungarian}\p{Script=Imperial_Aramaic}\p{Script=Phoenician}\p{Script=Avestan}\p{Script=Kharoshthi}\p{Script=Old_South_Arabian}\p{Script=Nabataean}\p{Script=Palmyrene}\p{Script=Manichaean}\p{Script=Psalter_Pahlavi}\p{Script=Inscriptional_Pahlavi}\p{Script=Inscriptional_Parthian}\p{Script=Old_North_Arabian}\p{Script=Hatran}\p{Script=Elymaic}\p{Script=Sogdian}\p{Script=Old_Sogdian}\p{Script=Chorasmian}\p{Script=Lydian}\p{Script=Cypriot}\p{Script=Old_Turkic}]/u;

// Letters decide direction; digits, punctuation, spaces and emoji do not
const LETTER = /\p{L}/u;

// Merge fields are column names, often in another language from the email, so they do not decide its direction
const FIELDS = /\{\{[^{}]*\}\}|<<[^<>]*>>/g;

/**
 * The direction of a piece of text, from its first letter: the Unicode bidi rule Gmail and Google Docs use for
 * "auto" direction, except that {{merge fields}} are skipped.
 * @param {string | null | undefined} text
 * @returns {'rtl' | 'ltr' | null} null when the text has no letters
 */
export const detectDirection = (text) => {
  if (!text) return null;
  for (const char of String(text).replace(FIELDS, ' ')) {
    if (LETTER.test(char)) return RTL_SCRIPT.test(char) ? 'rtl' : 'ltr';
  }
  return null;
};
