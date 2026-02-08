import fs from 'fs';

const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));
const page8 = data.pages[5]; // Index 5 is Page 8
const rawLines = page8.content.split('\n');

console.log('--- Page 8 Line-by-Line CharCodes ---');
rawLines.forEach((line, idx) => {
    if (line.includes('CAPÍTULO')) {
        console.log(`Line ${idx}: "${line}"`);
        let codes = [];
        for (let i = 0; i < line.length; i++) {
            codes.push(line.charCodeAt(i));
        }
        console.log(`Codes: ${codes.join(', ')}`);

        const trimmed = line.trim();
        const match = trimmed.match(/^CAPÍTULO\s+(\d+)/i);
        console.log(`Match result: ${!!match}`);
    }
});
