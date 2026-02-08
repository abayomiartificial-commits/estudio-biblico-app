import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

for (let i = 0; i < 50; i++) {
    const page = data.pages[i];
    if (page) {
        console.log(`Page ${page.page}: ${page.content.substring(0, 100).replace(/\n/g, ' ')}`);
    } else {
        console.log(`Page ${i}: MISSING`);
    }
}
