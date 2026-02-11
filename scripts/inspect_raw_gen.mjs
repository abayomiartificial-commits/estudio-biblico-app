import fs from 'fs';

const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

// Genesis 1 is around page 8
for (let p = 7; p <= 10; p++) {
    console.log(`\n--- PAGE ${p + 1} ---`);
    console.log(data.pages[p].content);
}
