import fs from 'fs';

const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));
const page7 = data.pages[7]; // index 7 is page 8? Wait, page.page says 8
const content = page7.content;
const rawLines = content.split('\n');

console.log('--- Page 7 Lines ---');
rawLines.forEach((line, i) => {
    console.log(`[${i}] "${line}"`);
    const capMatch = line.trim().match(/^CAPÍTULO\s+(\d+)/i);
    if (capMatch) console.log(`  >> MATCHED CAPÍTULO ${capMatch[1]}`);
});
