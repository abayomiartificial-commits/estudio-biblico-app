import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('Total pages:', data.pages.length);
for (let i = 91; i < 101; i++) {
    const page = data.pages[i];
    if (page) {
        console.log(`\n\n=== INDEX ${i} | PAGE ${page.page} ===`);
        console.log(page.content);
        console.log('==============================');
    } else {
        console.log(`\n\n=== INDEX ${i} | MISSING ===`);
    }
}
