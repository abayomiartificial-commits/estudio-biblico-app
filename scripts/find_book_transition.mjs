import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('Searching for book transitions...');
for (const page of data.pages) {
    if (page.content.toUpperCase().includes('ÉXODO')) {
        console.log(`--- Page ${page.page} (CONTAINS ÉXODO) ---`);
        console.log(page.content.substring(0, 500));
    }
}
