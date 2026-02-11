function isNote(vNum, text) {
    if (!text) return true;
    const trimmed = text.trim();

    // Pattern for footnote markers: "a ", "b ", etc. at the start
    if (trimmed.match(/^[a-z]\s/)) return true;

    // Pattern for study keywords at the start
    if (trimmed.startsWith('GEE') || trimmed.startsWith('HEB') || trimmed.startsWith('TJS')) return true;

    // Pattern for non-biblical book references at the start
    const nonBiblical = ['Abr.', 'Moisé', 'Moisés', 'DyC', 'Ne.', 'Alma', 'Moro.', 'Éter', 'Mos.'];
    if (nonBiblical.some(book => trimmed.startsWith(book))) return true;

    // Additional check: if the text is very short and contains mostly references
    if (trimmed.length < 30 && (trimmed.includes(':') || trimmed.includes('–') || trimmed.includes('-'))) {
        if (trimmed.match(/\d+:\d+/)) return true;
    }

    return false;
}

function cleanVerseText(text) {
    if (!text) return "";
    let cleaned = text;

    // Remove embedded reference markers like " a ", " b "
    cleaned = cleaned.replace(/\s+[a-z]\s+/g, ' ');

    // Remove anything that looks like a GEE reference until the next dot or semicolon
    cleaned = cleaned.replace(/GEE\s+[^;.]+?([;. ]|$)/g, ' ');

    // Remove non-biblical book references
    const studyBooks = ['Abr\\.', 'Moisé', 'Moisés', 'DyC', 'Ne\\.', 'Alma', 'Moro\\.', 'Éter', 'Mos\\.'];
    studyBooks.forEach(book => {
        const regex = new RegExp(book + '\\s+\\d+:\\d+(-|–)?(\\d+)?', 'g');
        cleaned = cleaned.replace(regex, ' ');
    });

    return cleaned.replace(/\s+/g, ' ').trim();
}

const samples = [
    { v: 1, t: "En el principio creó Dios los cielos y la tierra. a GEE Creación, crear." },
    { v: 3, t: "a DyC 107:42–43. GEE Set." },
    { v: 28, t: "Y los bendijo Dios les dijo Dios: a Fructificad multiplicaos; henchid la tierra sojuzgadla; tened dominio sobre los peces Abr. 3:2-3. GEE Trinidad; Creación, crear." },
    { v: 17, t: "a No se confunda el Enoc del linaje de Caín y la ciudad de ese nombre con el Enoc del linaje de Set y la ciudad (Sión) del mismo nombre. Moisés 6:21–7:69." },
    { v: 25, t: "a HEB Sheth; es decir, designado, nombrado. Moisés 6:2–4. GEE Set." }
];

samples.forEach((s, i) => {
    const note = isNote(s.v, s.t);
    console.log(`\n--- Sample ${i + 1} (Verse ${s.v}) ---`);
    console.log(`Input: ${s.t}`);
    console.log(`Is Note? ${note}`);
    if (!note) {
        console.log(`Cleaned: ${cleanVerseText(s.t)}`);
    }
});
