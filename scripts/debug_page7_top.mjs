import fs from 'fs';

const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));
const page7 = data.pages[7];
const content = page7.content;
const rawLines = content.split('\n');

console.log('--- Page 7 (Top 30 lines) ---');
for (let i = 0; i < 30; i++) {
    if (rawLines[i] !== undefined) {
        console.log(`[${i}] "${rawLines[i]}"`);
    }
}
