import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

for (let i = 0; i < 11; i++) {
    const page = data.pages[i];
    if (page) {
        console.log(`\n=== INDEX ${i} | PAGE ${page.page} ===`);
        console.log(page.content.substring(0, 300).replace(/\n/g, ' '));
    }
}
