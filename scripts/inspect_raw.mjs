import fs from 'fs';

const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

// Inspect pages 8, 9, 10
for (let p = 7; p <= 12; p++) {
    console.log(`\n--- PAGE ${p} ---`);
    console.log(data.pages[p].content);
}
