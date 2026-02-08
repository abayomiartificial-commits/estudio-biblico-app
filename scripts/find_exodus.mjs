import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('Searching for Exodus start...');
for (const page of data.pages) {
    if (page.content.includes('ÉXODO') && page.content.includes('CAPÍTULO 1')) {
        console.log(`Potential start on page: ${page.page}`);
        console.log('Snippet:', page.content.substring(0, 300));
    }
}
