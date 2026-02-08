import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('First 5 pages:');
for (let i = 0; i < 10; i++) {
    const page = data.pages[i];
    if (page) {
        console.log(`--- Page ${page.page} ---`);
        console.log(page.content.substring(0, 500));
    }
}
