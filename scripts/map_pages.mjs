import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

console.log('--- Page Map ---');
for (let i = 0; i < 30; i++) {
    const page = data.pages[i];
    if (page) {
        const snippet = page.content.substring(0, 100).replace(/\n/g, ' ');
        console.log(`Page ${page.page}: ${snippet}`);
        if (page.content.includes('GÉNESIS')) {
            console.log(` >> FOUND GÉNESIS on page ${page.page}`);
        }
        if (page.content.includes('ÉXODO')) {
            console.log(` >> FOUND ÉXODO on page ${page.page}`);
        }
    }
}
