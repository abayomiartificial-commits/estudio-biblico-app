import fs from 'fs';
const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

for (let i = 91; i <= 96; i++) {
    const page = data.pages[i];
    if (page) {
        console.log(`\n--- PAGE INDEX ${i} (Page Number: ${page.page}) ---`);
        console.log(page.content);
    }
}
